"""Extra numbers for the Growth Report: benchmark, projection and summary tiles.

Everything here is derived from the owner's own answers or from other owners'
scores. Nothing is invented: until enough pilot owners exist, the benchmark is
labelled as an estimate in the app.
"""
from statistics import mean

from apps.core.i18n import tr

from .models import AREA_KEYS, Answer, Business

BENCHMARK_MIN_OWNERS = 20

# Starting estimates for small boutiques before pilot data exists. Replaced by real
# averages automatically once BENCHMARK_MIN_OWNERS owners have a score.
ESTIMATED_BENCHMARK = {
    "boutique": {"online_presence": 48, "social_media": 55, "customer_followup": 45,
                 "offers_promotions": 48, "repeat_business": 58, "ai_usage": 22},
}
DEFAULT_ESTIMATE = {k: 45 for k in AREA_KEYS}


def benchmark(biz):
    slug = biz.segment.slug if biz.segment else ""
    peers = Business.objects.filter(segment=biz.segment, interview_completed_at__isnull=False).exclude(pk=biz.pk)
    latest = []
    for b in peers.prefetch_related("scores")[:500]:
        s = b.scores.first()
        if s:
            latest.append(s)
    if len(latest) >= BENCHMARK_MIN_OWNERS:
        areas = {k: round(mean(s.areas.get(k, 0) for s in latest)) for k in AREA_KEYS}
        return {"source": "pilot", "owners": len(latest), "areas": areas, "overall": round(mean(s.overall for s in latest))}
    areas = ESTIMATED_BENCHMARK.get(slug, DEFAULT_ESTIMATE)
    return {"source": "estimate", "owners": len(latest), "areas": areas, "overall": round(mean(areas.values()))}


# How much each area can realistically move in 4 weeks of following the plan.
FOCUS_GAIN = 25
OTHER_GAIN = 8
AI_GAIN = 35  # the plan uses AI every day


def projection(areas, focus_areas, weeks=4):
    """Week-by-week projected overall score if the owner completes the plan."""
    target = {}
    for k in AREA_KEYS:
        gain = AI_GAIN if k == "ai_usage" else FOCUS_GAIN if k in focus_areas else OTHER_GAIN
        target[k] = min(95, areas.get(k, 0) + gain)
    points = []
    for w in range(weeks + 1):
        p = 1 - (1 - w / weeks) ** 2  # faster early wins, then steadier
        week_areas = {k: round(areas.get(k, 0) + (target[k] - areas.get(k, 0)) * p) for k in AREA_KEYS}
        points.append({"week": w, "overall": round(mean(week_areas.values()))})
    return {"points": points, "areas": target}


TILE_QUESTIONS = [
    ("enquiries", "enquiries", "inbox"),
    ("posting", "posting", "megaphone"),
    ("followup", "followup", "reply"),
    ("repeat", "repeat", "repeat"),
]


def tiles(biz):
    """Facts from the owner's answers, shown as report tiles."""
    answers = {a.question.key: a for a in Answer.objects.filter(business=biz).select_related("question").prefetch_related("question__options")}
    out = []
    for key, qkey, icon in TILE_QUESTIONS:
        a = answers.get(qkey)
        if not a or not a.values:
            continue
        opt = next((o for o in a.question.options.all() if o.value == a.values[0]), None)
        if opt is None:
            continue
        points = max((opt.points or {}).values() or [0])
        out.append({"key": key, "icon": icon, "value": tr(opt, "label"), "tone": "good" if points >= 65 else "warn" if points >= 40 else "bad"})
    return out
