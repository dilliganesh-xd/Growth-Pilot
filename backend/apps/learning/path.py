"""Each owner's own syllabus order, built from the assessment.

    goal               -> the order of modules (module 1, set up, always first)
    level              -> intermediate owners skip topics for things they already have, and get extra tasks
    learning interests -> those topics come first inside their module
    weakest area       -> one "fix first" topic moves to day 2
    every 7th day      -> the weekly review

Day n of the plan is topics[n-1]. Days already started never move: a new goal only reorders the days ahead.
"""
from apps.core.seed.syllabus import GOAL_MODULES
from apps.growth.scoring import owner_level

from .models import DailyGoal, DailyProgress, Topic, UserPath

REVIEW_EVERY = 7
MAX_TASKS = 4


def _answers(biz):
    return {a.question.key: a.values for a in biz.answers.select_related("question")}


def _have(answers):
    """What the owner already has, from the assessment: those set-up topics can be skipped."""
    channels = set(answers.get("channels", []))
    have = {c for c in ("instagram", "google", "whatsapp") if c in channels}
    if (answers.get("ai") or [""])[0] in ("weekly", "daily"):
        have.add("ai")
    return have


def _weakest(biz):
    snap = biz.scores.first()
    if not snap or not snap.areas:
        return ""
    return min(snap.areas, key=lambda a: snap.areas[a])


def topic_order(biz, goal, level):
    """Topic keys (no review days) in the order this owner should learn them."""
    answers = _answers(biz)
    have = _have(answers) if level != "beginner" else set()
    interests = set(answers.get("interests", []))
    topics = list(Topic.objects.filter(published=True, review=False).select_related("module"))
    by_module = {}
    for t in topics:
        if t.skip_if and t.skip_if in have:
            continue
        by_module.setdefault(t.module.number, []).append(t)
    order = GOAL_MODULES.get(goal, GOAL_MODULES["orders"])
    order = order + [m for m in sorted(by_module) if m not in order]
    keys = []
    for m in order:
        rows = sorted(by_module.get(m, []), key=lambda t: (0 if t.interest and t.interest in interests else 1, t.order))
        keys += [t.key for t in rows]
    # The weakest Growth Score area: its topic comes on day 2 (day 1 stays the first set-up step).
    weak = _weakest(biz)
    fix = next((t.key for t in topics if weak and t.area == weak and t.key in keys), None)
    if fix and keys.index(fix) > 1:
        keys.remove(fix)
        keys.insert(1, fix)
    return keys


def with_reviews(start, keys):
    """Adds `keys` after `start`, with the weekly review on every 7th day."""
    review = Topic.objects.filter(published=True, review=True).values_list("key", flat=True).first()
    out = list(start)
    for k in keys:
        if review and len(out) % REVIEW_EVERY == REVIEW_EVERY - 1:
            out.append(review)
        out.append(k)
    if review and len(out) % REVIEW_EVERY == REVIEW_EVERY - 1:
        out.append(review)
    return out


def _goal(user):
    return getattr(DailyGoal.objects.filter(user=user).first(), "key", "") or "orders"


def get(user, biz):
    """The owner's path, built once and kept. Rebuilt when the goal or level changes; started days stay put."""
    path = UserPath.objects.filter(user=user).first()
    goal, level = _goal(user), owner_level(biz)
    if path and path.goal == goal and path.level == level and path.topics:
        return path
    order = topic_order(biz, goal, level)
    if path is None:
        return UserPath.objects.create(user=user, topics=with_reviews([], order), goal=goal, level=level)
    started = max(DailyProgress.objects.filter(user=user, learned_at__isnull=False).values_list("day", flat=True), default=0)
    keep = path.topics[:started]
    path.topics = with_reviews(keep, [k for k in order if k not in keep])
    path.goal, path.level = goal, level
    path.save()
    return path


def tasks_for(topic, level):
    """The topic's tasks for this owner: extra tasks only for intermediate owners, at most 4."""
    rows = [t for t in topic.tasks.all() if not t.level or level != "beginner"]
    return rows[:MAX_TASKS]
