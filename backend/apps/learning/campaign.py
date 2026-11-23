"""Campaign Studio: one campaign every 4 weeks, built around the owner's goal.

Week 1 plan and create, week 2 create, week 3 run, week 4 improve (numbers, what worked, review).
Tasks come from the template library (WeekAction) in a fixed order per goal. A festival that falls
inside the campaign adds its pack about a week before the day. Beginners get 3 tasks a week,
intermediate owners 4. The next campaign starts where this one ends and leans on its numbers.
"""
import datetime
from collections import Counter

from django.utils import timezone

from apps.billing.access import has_tier
from apps.core.i18n import LANGS, tr
from apps.growth.scoring import owner_level

from .models import Campaign, Festival, WeekAction, WeekResult
from .weekly import monday, numbers_row, short_date

GOALS = ("orders", "walkins", "slow_stock")
REVIEW_WEEK = ["numbers", "mark-worked", "month-review"]
LAYOUTS = {
    "orders": [
        ["posters", "posts-3", "reply-fast", "reel-1"],
        ["weekend-offer", "followup-5", "old-buyers", "happy-customer"],
        ["posts-3", "followup-5", "reviews-3", "numbers"],
    ],
    "walkins": [
        ["posters", "walkin-post", "reviews-3", "google-photos"],
        ["shop-visit-offer", "reel-1", "old-buyers", "posts-3"],
        ["walkin-post", "happy-customer", "come-back", "numbers"],
    ],
    "slow_stock": [
        ["posters", "slow-stock", "posts-3", "reel-1"],
        ["followup-5", "old-buyers", "reply-fast", "happy-customer"],
        ["slow-stock", "posts-3", "followup-5", "numbers"],
    ],
}
SIZE = {"beginner": 3, "intermediate": 4}
KEEP = {"numbers", "pack"}  # never trimmed for beginners


def same(text):
    return {lang: text for lang in LANGS}


def product_topic(biz, goal):
    first = lambda s: (s or "").split(",")[0].strip()  # noqa: E731
    if goal == "slow_stock":
        return first(biz.slow_movers) or first(biz.products)
    return first(biz.best_sellers) or first(biz.products)


def _task(a, week, biz, goal):
    topic = tr(a, "topic") if a.topic_en else None
    if a.tool == "posters" or a.key == "slow-stock":
        p = product_topic(biz, goal)
        topic = same(p) if p else topic
    return {"key": f"w{week}-{a.key}", "action": a.key, "tool": a.tool, "ai_kind": a.ai_kind,
            "title": tr(a, "title"), "why": tr(a, "why"), "topic": topic,
            "message": tr(a, "message") if a.message_en else None, "done": False}


def _festival_task(f, week):
    name = tr(f, "name")
    date = short_date(f.date)
    return {
        "key": f"w{week}-festival-{f.pk}", "action": "festival", "tool": "pack", "ai_kind": "offer", "festival": f.pk,
        "title": {"en": f"Make your {name['en']} campaign pack", "ta": f"உங்கள் {name['ta']} campaign pack தயார் செய்யுங்கள்",
                  "hi": f"अपना {name['hi']} campaign pack बनाएँ"},
        "why": {"en": f"{name['en']} is on {date['en']}. Posts, a poster, a WhatsApp broadcast and a greeting, ready a week early.",
                "ta": f"{name['ta']} {date['ta']} அன்று. Posts, poster, WhatsApp broadcast, வாழ்த்து: ஒரு வாரம் முன்பே தயார்.",
                "hi": f"{name['hi']} {date['hi']} को है। Posts, poster, WhatsApp broadcast और बधाई, एक हफ्ता पहले तैयार।"},
        "topic": tr(f, "offer_topic"), "message": None, "done": False,
    }


def festival_for(start, end):
    """A festival from 3 days after the start to 10 days after the end: there is time to plan for it."""
    return Festival.objects.filter(date__gte=start + datetime.timedelta(days=3),
                                   date__lte=end + datetime.timedelta(days=10)).first()


def wanted_from_numbers(user):
    """What last week's numbers call for: few people asking -> be seen; many asking, few buying -> follow up."""
    res = user.week_results.first()
    if not res:
        return None
    if res.enquiries is not None and res.enquiries < 5:
        return "reel-1"
    if res.enquiries and res.sales is not None and res.sales / res.enquiries < 0.3:
        return "followup-5"
    if res.repeat_customers == 0:
        return "old-buyers"
    return None


def build_weeks(user, biz, goal, start):
    actions = {a.key: a for a in WeekAction.objects.filter(active=True)}
    size = SIZE[owner_level(biz)]
    layout = [list(w) for w in LAYOUTS[goal]]
    wanted = wanted_from_numbers(user)
    if wanted and wanted not in layout[0] + layout[1]:
        layout[1][-1] = wanted
    weeks = []
    for n, keys in enumerate(layout + [REVIEW_WEEK], start=1):
        weeks.append([_task(actions[k], n, biz, goal) for k in keys if k in actions])

    fest = festival_for(start, start + datetime.timedelta(days=27))
    if fest:
        week = min(3, max(1, ((fest.date - datetime.timedelta(days=7)) - start).days // 7 + 1))
        weeks[week - 1].insert(0, _festival_task(fest, week))
    for items in weeks[:3]:
        while len(items) > size:
            drop = next(i for i in reversed(range(len(items))) if items[i]["tool"] not in KEEP)
            items.pop(drop)
    return weeks, fest


def available(user):
    return has_tier(user, "growth")


def current(user):
    today = timezone.localdate()
    c = user.campaigns.filter(start__lte=today).first()
    return c if c and c.end >= today else None


def upcoming(user):
    return user.campaigns.filter(start__gt=timezone.localdate()).order_by("start").first()


def create(user, biz, goal, start=None):
    start = start or monday()
    weeks, fest = build_weeks(user, biz, goal, start)
    return Campaign.objects.create(user=user, start=start, goal=goal, festival=fest, weeks=weeks)


def change_goal(user, biz, camp, goal):
    """Allowed until the first task is done: the plan is rebuilt for the new goal."""
    camp.weeks, camp.festival = build_weeks(user, biz, goal, camp.start)
    camp.goal = goal
    camp.save(update_fields=["weeks", "festival", "goal"])
    return camp


def plan_next(user, biz, goal):
    """The next campaign starts the Monday after this one ends (or this week, if none is running)."""
    cur = current(user)
    start = cur.end + datetime.timedelta(days=1) if cur else monday()
    nxt = user.campaigns.filter(start=start).first()
    if nxt:
        return change_goal(user, biz, nxt, goal) if not done_count(user, nxt) else nxt
    return create(user, biz, goal, start)


def _results(user, camp):
    return list(WeekResult.objects.filter(user=user, week_start__gte=camp.start, week_start__lte=camp.end).order_by("week_start"))


def _derived_done(user, camp, item, week_start):
    """Some tasks tick themselves: numbers when they were added that week, the review when it was read."""
    if item["tool"] == "numbers":
        return WeekResult.objects.filter(user=user, week_start=week_start).exists()
    if item["action"] == "mark-worked":
        return user.content_items.filter(worked=True, created_at__date__gte=camp.start).exists()
    if item["action"] == "month-review":
        return bool(camp.reviewed_at)
    return False


def items_with_state(user, camp):
    out = []
    for n, items in enumerate(camp.weeks, start=1):
        ws = camp.start + datetime.timedelta(days=7 * (n - 1))
        out.append((n, ws, [i | {"done": i["done"] or _derived_done(user, camp, i, ws)} for i in items]))
    return out


def done_count(user, camp):
    return sum(1 for _, _, items in items_with_state(user, camp) for i in items if i["done"])


def row(user, camp):
    today = timezone.localdate()
    weeks = items_with_state(user, camp)
    flat = [i for _, _, items in weeks for i in items]
    week_now = (today - camp.start).days // 7 + 1 if camp.start <= today <= camp.end else 0
    fest = camp.festival
    return {
        "id": camp.pk, "goal": camp.goal, "start": camp.start, "end": camp.end, "week_now": week_now,
        "festival": {"id": fest.pk, "name": tr(fest, "name"), "date": fest.date, "days": (fest.date - today).days} if fest else None,
        "weeks": [{"number": n, "start": ws, "end": ws + datetime.timedelta(days=6), "items": items} for n, ws, items in weeks],
        "done_count": sum(1 for i in flat if i["done"]), "total": len(flat), "reviewed": bool(camp.reviewed_at),
    }


def next_festival():
    today = timezone.localdate()
    f = Festival.objects.filter(date__gte=today + datetime.timedelta(days=4), date__lte=today + datetime.timedelta(days=30)).first()
    return {"id": f.pk, "name": tr(f, "name"), "date": f.date, "days": (f.date - today).days, "topic": tr(f, "offer_topic")} if f else None


def upcoming_festivals(days=120):
    """Festivals a pack can be made for now (a mission or pack task may point at one further out than next_festival)."""
    today = timezone.localdate()
    return [{"id": f.pk, "name": tr(f, "name"), "date": f.date, "days": (f.date - today).days, "topic": tr(f, "offer_topic")}
            for f in Festival.objects.filter(date__gte=today, date__lte=today + datetime.timedelta(days=days))]


def payload(user, biz):
    base = {"available": available(user), "level": owner_level(biz), "festival": next_festival(), "festivals": upcoming_festivals()}
    if not base["available"]:
        return base | {"current": None, "next": None, "last": None}
    cur, nxt = current(user), upcoming(user)
    last = None if cur else user.campaigns.filter(start__lte=timezone.localdate()).first()
    return base | {
        "current": row(user, cur) if cur else None,
        "next": row(user, nxt) if nxt else None,
        "last": {"id": last.pk, "goal": last.goal, "start": last.start, "end": last.end, "reviewed": bool(last.reviewed_at)} if last else None,
    }


def toggle(user, camp, key, done):
    for items in camp.weeks:
        for item in items:
            if item["key"] == key:
                item["done"] = done
                camp.save(update_fields=["weeks"])
                return item
    return None


# --- Improve: the monthly review -------------------------------------------------

def totals(results):
    if not results:
        return None
    return {k: sum(getattr(r, k) or 0 for r in results) for k in ("enquiries", "sales", "repeat_customers")}


def insight(posts, now, before, weeks_reported):
    """One plain tip from the numbers. The numbers are counted, never guessed."""
    worked = [p for p in posts if p.worked]
    if worked:
        kind = Counter(p.kind for p in worked).most_common(1)[0][0]
        first = worked[0]
        label = first.label or first.text.splitlines()[0][:40]
        return {"key": "worked", "kind": kind, "label": label, "n": len(worked)}
    if not now:
        return {"key": "add_numbers"}
    if now["enquiries"] and now["sales"] / now["enquiries"] < 0.3:
        return {"key": "follow_up", "asked": now["enquiries"], "bought": now["sales"]}
    if before and now["enquiries"] > before["enquiries"]:
        return {"key": "enquiries_up", "from": before["enquiries"], "to": now["enquiries"]}
    if now["enquiries"] < 5 * max(1, weeks_reported):
        return {"key": "be_seen"}
    return {"key": "keep_going"}


def review(user, biz, camp):
    prev = user.campaigns.filter(start__lt=camp.start).first()
    results = _results(user, camp)
    now = totals(results)
    before = totals(_results(user, prev)) if prev else None
    score_now = biz.scores.first()
    score_then = biz.scores.filter(created_at__date__lt=camp.start).first() or biz.scores.last()
    posts = list(user.content_items.filter(created_at__date__gte=camp.start, created_at__date__lte=camp.end).order_by("-created_at")[:30])
    r = row(user, camp)
    return {
        "campaign": {k: r[k] for k in ("id", "goal", "start", "end", "week_now", "done_count", "total", "reviewed", "festival")},
        "weeks": [{"number": n + 1, "start": camp.start + datetime.timedelta(days=7 * n),
                   "numbers": numbers_row(next((x for x in results if x.week_start == camp.start + datetime.timedelta(days=7 * n)), None))}
                  for n in range(4)],
        "totals": now, "prev_totals": before,
        "orders_inr": camp.orders_inr, "prev_orders_inr": prev.orders_inr if prev else None,
        "score": {"now": score_now.overall, "before": score_then.overall} if score_now and score_then else None,
        "posts": [{"id": p.id, "kind": p.kind, "label": p.label, "text": p.text, "worked": p.worked, "done": p.done} for p in posts],
        "insight": insight(posts, now, before, len(results)),
        "next": row(user, n) if (n := upcoming(user)) else None,
    }
