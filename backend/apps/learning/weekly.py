"""Run and Improve: after the 4-week path, a fresh plan every week, shaped by the owner's own numbers.

Each week has up to 4 actions, picked in this order:
1. "Get ready" for a festival 4-21 days away.
2. What last week's numbers call for: few people asking -> be seen; many asking, few buying -> follow up;
   nobody coming back -> message old customers.
3. One action for each of the owner's weakest areas (from their latest Growth Score).
Actions done in the last 2 weeks are skipped while there are others to choose from.
"""
import datetime

from django.utils import timezone

from apps.billing.access import has_tier
from apps.core.i18n import tr
from apps.growth.models import AREA_KEYS

from .models import Festival, WeekAction, WeekPlan, WeekResult

PLAN_SIZE = 4
FESTIVAL_WINDOW = (4, 21)  # days ahead
MONTHS = {
    "en": ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    "ta": ["ஜன", "பிப்", "மார்", "ஏப்", "மே", "ஜூன்", "ஜூலை", "ஆக", "செப்", "அக்", "நவ", "டிச"],
    "hi": ["जन", "फ़र", "मार्च", "अप्रै", "मई", "जून", "जुला", "अग", "सित", "अक्टू", "नव", "दिस"],
}


def monday(day=None):
    day = day or timezone.localdate()
    return day - datetime.timedelta(days=day.weekday())


def availability(user, biz):
    """None when weekly plans are on; otherwise why not: "plan" (Growth only) or "path" (finish the 4 weeks first)."""
    from .views import path_days

    if not has_tier(user, "growth"):
        return "plan"
    days = path_days(user, biz.segment)
    if days and not all(d["status"] == "done" for d in days):
        return "path"
    return None


def _action_item(a):
    return {"key": a.key, "area": a.area, "ai_kind": a.ai_kind, "title": tr(a, "title"), "why": tr(a, "why"),
            "topic": None, "done": False}


def _festival_item(f):
    name = tr(f, "name")
    date = {lang: f"{f.date.day} {MONTHS[lang][f.date.month - 1]}" for lang in MONTHS}
    return {
        "key": f"festival-{f.pk}", "area": "offers_promotions", "ai_kind": "offer", "done": False,
        "title": {"en": f"Get ready for {name['en']}", "ta": f"{name['ta']}-க்கு தயாராகுங்கள்", "hi": f"{name['hi']} की तैयारी करें"},
        "why": {"en": f"{name['en']} is on {date['en']}. Plan your offer and posts this week.",
                "ta": f"{name['ta']} {date['ta']} அன்று. இந்த வாரமே offer-ம் posts-ம் திட்டமிடுங்கள்.",
                "hi": f"{name['hi']} {date['hi']} को है। इस हफ्ते offer और posts तैयार करें।"},
        "topic": tr(f, "offer_topic"),
    }


def build_items(user, biz, week_start):
    today = timezone.localdate()
    recent = {i["key"] for p in user.week_plans.filter(week_start__lt=week_start)[:2] for i in p.items}
    actions = list(WeekAction.objects.filter(active=True))
    by_key = {a.key: a for a in actions}
    items, used = [], set()

    def add(a, allow_recent=False):
        if a.key in used or len(items) >= PLAN_SIZE or (a.key in recent and not allow_recent):
            return False
        items.append(_action_item(a))
        used.add(a.key)
        return True

    fest = Festival.objects.filter(date__gte=today + datetime.timedelta(days=FESTIVAL_WINDOW[0]),
                                   date__lte=today + datetime.timedelta(days=FESTIVAL_WINDOW[1])).first()
    if fest:
        items.append(_festival_item(fest))

    wanted = []
    res = user.week_results.first()
    if res:
        if res.enquiries is not None and res.enquiries < 5:
            wanted += ["reel-1", "posts-3"]
        elif res.enquiries and res.sales is not None and res.sales / res.enquiries < 0.3:
            wanted += ["followup-5", "reply-fast"]
        if res.repeat_customers == 0:
            wanted.append("old-buyers")
    for k in wanted:
        if k in by_key:
            add(by_key[k])

    score = biz.scores.first()
    areas = score.areas if score else {}
    for area in sorted(AREA_KEYS, key=lambda a: areas.get(a, 0)):
        next((a for a in actions if a.area == area and add(a)), None)

    if not any(i["area"] == "social_media" for i in items) and "posts-3" in by_key:
        if len(items) >= PLAN_SIZE:
            removed = items.pop()
            used.discard(removed["key"])
        add(by_key["posts-3"], allow_recent=True)
    for a in actions:  # few actions left after skipping recent ones: allow repeats
        add(a, allow_recent=True)
    return items


def current_plan(user, biz):
    start = monday()
    plan = user.week_plans.filter(week_start=start).first()
    if plan is None:
        plan = WeekPlan.objects.create(user=user, week_start=start, items=build_items(user, biz, start))
    return plan


def numbers_row(res):
    return {"enquiries": res.enquiries, "sales": res.sales, "repeat_customers": res.repeat_customers} if res else None


def week_payload(user, biz):
    reason = availability(user, biz)
    this_week = user.week_results.filter(week_start=monday()).first()
    last = user.week_results.exclude(pk=this_week.pk if this_week else None).first()
    base = {"available": reason is None, "reason": reason, "numbers": numbers_row(this_week), "last_numbers": numbers_row(last)}
    if reason:
        return base | {"week_start": monday(), "items": [], "done_count": 0, "total": 0}
    plan = current_plan(user, biz)
    return base | {
        "week_start": plan.week_start, "week_end": plan.week_start + datetime.timedelta(days=6),
        "items": plan.items, "done_count": sum(1 for i in plan.items if i["done"]), "total": len(plan.items),
    }


def save_numbers(user, data):
    """The weekly check-in's 3 numbers for the last 7 days. Blank answers stay blank."""
    def num(k):
        v = data.get(k)
        if v in (None, ""):
            return None
        try:
            return max(0, min(int(v), 100000))
        except (TypeError, ValueError):
            return None

    res, _ = WeekResult.objects.update_or_create(user=user, week_start=monday(), defaults={
        "enquiries": num("enquiries"), "sales": num("sales"), "repeat_customers": num("repeat_customers")})
    return res
