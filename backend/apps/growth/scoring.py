"""Growth Score and recommendations. Pure rules, no LLM: free per user and explainable.

Each scored option carries points per dimension (0-100). For one question the best
selected option counts; a dimension's score is the mean over the questions that
touch it. The overall score is the weighted sum of the six dimensions (AREA_WEIGHTS).
The score is diagnostic only: rupee estimates come from business inputs (report.opportunities).
"""
from collections import defaultdict

from apps.core.i18n import tr

from .models import AREA_KEYS, AREA_WEIGHTS, Answer, FocusItem, Option, ScoreSnapshot, Tool

DEFAULT_AREA_SCORE = 30


def compute_areas(answer_map):
    """answer_map: {question_id: [option values]} for scored questions."""
    per_area = defaultdict(list)
    options = Option.objects.filter(question_id__in=answer_map.keys(), question__is_scored=True)
    by_q = defaultdict(dict)
    for opt in options:
        by_q[opt.question_id][opt.value] = opt.points or {}
    for qid, values in answer_map.items():
        best = defaultdict(int)
        touched = set()
        for v in values:
            for area, pts in by_q.get(qid, {}).get(v, {}).items():
                touched.add(area)
                best[area] = max(best[area], int(pts))
        for area in touched:
            per_area[area].append(best[area])
    areas = {a: round(sum(per_area[a]) / len(per_area[a])) if per_area[a] else DEFAULT_AREA_SCORE for a in AREA_KEYS}
    return weighted(areas), areas


def weighted(areas):
    return round(sum(areas.get(k, DEFAULT_AREA_SCORE) * w for k, w in AREA_WEIGHTS.items()))


def answers_for(business):
    return {a.question_id: a.values for a in Answer.objects.filter(business=business, question__is_scored=True)}


def snapshot(business, source="interview"):
    from . import report  # local: report imports this module
    overall, areas = compute_areas(answers_for(business))
    opp = report.opportunity(business, areas, business.user)
    return ScoreSnapshot.objects.create(business=business, overall=overall, areas=areas, opportunity=opp, source=source)


def rescore_old(stdout=None):
    """Snapshots saved before the six-dimension score (old area keys) are scored again from the answers."""
    from . import report
    n = 0
    for snap in ScoreSnapshot.objects.select_related("business", "business__user", "business__segment"):
        if set(snap.areas) == set(AREA_KEYS) and snap.opportunity:
            continue
        overall, areas = compute_areas(answers_for(snap.business))
        snap.overall, snap.areas = overall, areas
        snap.opportunity = report.opportunity(snap.business, areas, snap.business.user)
        snap.save(update_fields=["overall", "areas", "opportunity"])
        n += 1
    return n


def score_label(overall):
    if overall < 35:
        return "just_starting"
    if overall < 55:
        return "getting_traction"
    if overall < 75:
        return "growing_well"
    return "strong"


INTERMEDIATE_FROM = 55  # "Growing well" and up


def owner_level(business):
    """The owner's own choice, else from the Growth Score: below 55 learns first, 55 and up can go straight to campaigns."""
    if business.level:
        return business.level
    snap = business.scores.first()
    return "intermediate" if snap and snap.overall >= INTERMEDIATE_FROM else "beginner"


def challenge_value(business):
    ans = Answer.objects.filter(business=business, question__key="challenge").first()
    return (ans.values or [""])[0] if ans else ""


def focus_items(business, areas, limit=3):
    challenge = challenge_value(business)
    ranked = []
    for item in FocusItem.objects.filter(active=True):
        score = areas.get(item.area, DEFAULT_AREA_SCORE)
        matches = challenge and challenge in [c.strip() for c in item.challenges.split(",") if c.strip()]
        if score >= item.threshold and not matches:
            continue
        weight = (item.threshold - score) + (40 if matches else 0) + item.priority
        ranked.append((weight, item))
    ranked.sort(key=lambda x: -x[0])
    return [
        {"key": it.key, "area": it.area, "title": tr(it, "title"), "body": tr(it, "body")}
        for _, it in ranked[:limit]
    ]


def basics_ready(areas):
    return areas.get("consistency", 0) >= 60 and areas.get("conversion", 0) >= 60


def avoid_ads(business, areas):
    return not basics_ready(areas)


def tools_for(business, areas):
    if not business.segment_id:
        return []
    ready = basics_ready(areas)
    return [
        {
            "name": t.name, "icon": t.icon, "url": t.url,
            "best_for": tr(t, "best_for"), "description": tr(t, "description"),
            "status": "later" if (t.is_later and not ready) else "start",
        }
        for t in Tool.objects.filter(segment=business.segment)
    ]
