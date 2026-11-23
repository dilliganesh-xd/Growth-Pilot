"""Grow mode: the Weekly Plan every owner gets after the learning path (and can preview while learning).

Every Monday a plan is made for the week from:
    the plan level      growth (and the trial): 5 tasks, Mon Tue Thu Fri Sun
                        pro: 7 tasks a day, plus a 4-week campaign in the first week of the month
    last week's numbers few enquiries -> more posting; many enquiries, few orders -> more follow-up
    the weakest area    engagement -> ask for reviews; reactivation -> old customers first
    festivals           a festival pack 7-10 days before (growth: once a month; pro: every festival)
    the monthly check-in when the score is a month old, a 3-minute check-in on Sunday

The weekly routine is the same one the learning weeks teach:
    Mon plan the offer | Tue make and post | Wed reel | Thu follow up | Fri bring customers back
    Sat reviews | Sun numbers
Each task opens the AI studio that does it; the owner ticks it when done. Text for each task is in the
app (wplan.items.<kind>); reminders use REMINDER below.
"""
import datetime

from django.utils import timezone
from rest_framework.decorators import api_view
from rest_framework.response import Response

from apps.billing.access import is_member, tier
from apps.core.api import AppError
from apps.core.i18n import tr
from apps.core.models import track

from .models import Festival, WeekPlan, WeekResult

KINDS = {
    "offer": {"tool": "write", "link": "/app/marketing?kind=offer", "minutes": 10, "area": "conversion"},
    "poster": {"tool": "posters", "link": "/app/studio/posters?from=plan", "minutes": 10, "area": "discovery"},
    "reel": {"tool": "video", "link": "/app/studio/video?from=plan", "minutes": 15, "area": "discovery"},
    "posts": {"tool": "write", "link": "/app/studio?kind=posts", "minutes": 10, "area": "consistency"},
    "followup": {"tool": "write", "link": "/app/marketing?kind=followup", "minutes": 10, "area": "conversion"},
    "replies": {"tool": "write", "link": "/app/marketing?kind=replies", "minutes": 10, "area": "conversion"},
    "oldcust": {"tool": "write", "link": "/app/marketing?kind=offer", "minutes": 10, "area": "reactivation"},
    "reviews": {"tool": "write", "link": "/app/marketing?kind=complaint", "minutes": 10, "area": "engagement"},
    "numbers": {"tool": "numbers", "link": "/app/marketing#numbers", "minutes": 2, "area": ""},
    "festival": {"tool": "pack", "link": "/app/studio/pack?festival={id}", "minutes": 15, "area": "consistency"},
    "campaign": {"tool": "campaign", "link": "/app/campaign", "minutes": 15, "area": "consistency"},
    "checkin": {"tool": "checkin", "link": "/app/checkin", "minutes": 3, "area": ""},
}
WEEK = {
    "growth": [(0, "offer"), (1, "poster"), (3, "followup"), (4, "oldcust"), (6, "numbers")],
    "pro": [(0, "offer"), (1, "poster"), (2, "reel"), (3, "followup"), (4, "oldcust"), (5, "reviews"), (6, "numbers")],
}
FEW_ENQUIRIES = 10       # a week; below this, more posting
LOW_CONVERSION = 0.25    # orders / enquiries; below this, more follow-up
FESTIVAL_DAYS = 10       # a festival this close gets its pack this week
CHECKIN_DAYS = 28        # the Growth Score is checked again about once a month

REMINDER = {
    "offer": {"en": "plan this week's offer", "ta": "இந்த வார offer-ஐத் திட்டமிடுங்கள்", "hi": "इस हफ्ते का offer plan करें"},
    "poster": {"en": "post a poster of your best product", "ta": "உங்கள் சிறந்த product-ன் poster-ஐ post செய்யுங்கள்", "hi": "अपने सबसे अच्छे product का poster post करें"},
    "reel": {"en": "post a short video", "ta": "ஒரு சிறிய video post செய்யுங்கள்", "hi": "एक छोटा video post करें"},
    "posts": {"en": "post something new", "ta": "புதிதாக ஒன்றை post செய்யுங்கள்", "hi": "कुछ नया post करें"},
    "followup": {"en": "follow up with people who asked", "ta": "விசாரித்தவர்களுக்கு follow-up செய்யுங்கள்", "hi": "पूछने वालों को follow-up करें"},
    "replies": {"en": "save quick replies for common questions", "ta": "பொதுவான கேள்விகளுக்கு quick replies சேமியுங்கள்", "hi": "आम सवालों के quick replies save करें"},
    "oldcust": {"en": "send an offer to old customers", "ta": "பழைய வாடிக்கையாளர்களுக்கு offer அனுப்புங்கள்", "hi": "पुराने ग्राहकों को offer भेजें"},
    "reviews": {"en": "ask happy customers for a review", "ta": "மகிழ்ந்த வாடிக்கையாளர்களிடம் review கேளுங்கள்", "hi": "खुश ग्राहकों से review माँगें"},
    "numbers": {"en": "add this week's enquiries and orders", "ta": "இந்த வார விசாரணைகள், orders-ஐச் சேருங்கள்", "hi": "इस हफ्ते की enquiries और orders लिखें"},
    "festival": {"en": "make your festival posters", "ta": "உங்கள் விழா posters-ஐ உருவாக்குங்கள்", "hi": "अपने त्योहार के posters बनाएँ"},
    "campaign": {"en": "plan this month's 4-week campaign", "ta": "இந்த மாத 4 வார campaign-ஐத் திட்டமிடுங்கள்", "hi": "इस महीने का 4 हफ्ते का campaign plan करें"},
    "checkin": {"en": "do your 3-minute monthly check-in", "ta": "உங்கள் 3 நிமிட மாத check-in செய்யுங்கள்", "hi": "अपना 3 मिनट का मासिक check-in करें"},
}


def monday(day=None):
    day = day or timezone.localdate()
    return day - datetime.timedelta(days=day.weekday())


def level_of(user):
    """growth or pro: the trial and the 1-week sprint get the Growth week."""
    return "pro" if tier(user) == "pro" else "growth"


def _weakest(user):
    biz = getattr(user, "business", None)
    snap = biz.scores.first() if biz else None
    if not snap or not snap.areas:
        return None
    return min(snap.areas, key=lambda k: snap.areas[k])


def _checkin_due(user):
    biz = getattr(user, "business", None)
    snap = biz.scores.first() if biz else None
    return bool(snap) and (timezone.now() - snap.created_at).days >= CHECKIN_DAYS


def build(user, week_start):
    """The items for one week, in order of the day."""
    lvl = level_of(user)
    rows = {wd: kind for wd, kind in WEEK[lvl]}
    reasons = {}
    # Last week's numbers steer this week.
    last = WeekResult.objects.filter(user=user, week_start=week_start - datetime.timedelta(days=7)).first()
    if last and last.enquiries is not None:
        if last.enquiries < FEW_ENQUIRIES:
            rows[4] = "posts" if lvl == "growth" else rows[4]
            reasons[4 if lvl == "growth" else 2] = "few_enquiries"
            if lvl == "pro":
                rows[5] = "posts"
                reasons[5] = "few_enquiries"
        elif (last.sales or 0) / max(1, last.enquiries) < LOW_CONVERSION:
            reasons[3] = "low_conversion"
            if lvl == "pro":
                rows[5] = "replies"
                reasons[5] = "low_conversion"
    # The weakest area gets its own task (last week's real numbers come first).
    weak = _weakest(user)
    if weak == "engagement" and "reviews" not in rows.values() and 4 not in reasons:
        rows[4] = "reviews"
        reasons[4] = "weakest"
    elif weak == "reactivation" and 4 not in reasons:
        rows[4] = "oldcust"
        reasons[4] = "weakest"
    elif weak in ("conversion", "discovery"):
        day = 3 if weak == "conversion" else 1
        reasons.setdefault(day, "weakest")
    items = [{"weekday": wd, "kind": kind, "reason": reasons.get(wd)} for wd, kind in sorted(rows.items())]
    # A festival close by: its pack replaces Tuesday's poster (growth: one festival a month).
    fest = Festival.objects.filter(date__gte=week_start, date__lte=week_start + datetime.timedelta(days=FESTIVAL_DAYS)).first()
    if fest:
        month_start = week_start.replace(day=1)
        used = any(i["kind"] == "festival" for p in WeekPlan.objects.filter(user=user, week_start__gte=month_start, week_start__lt=week_start)
                   for i in p.items)
        if lvl == "pro" or not used:
            for it in items:
                if it["weekday"] == 1:
                    it.update(kind="festival", reason="festival", festival={"id": fest.pk, "date": str(fest.date), "name": tr(fest, "name")})
    # Pro: a 4-week campaign in the first week of the month.
    if lvl == "pro" and week_start.day <= 7:
        items.insert(0, {"weekday": 0, "kind": "campaign", "reason": "month"})
    # The monthly check-in on Sunday.
    if _checkin_due(user):
        items.append({"weekday": 6, "kind": "checkin", "reason": "month"})
    for n, it in enumerate(items):
        k = KINDS[it["kind"]]
        link = k["link"]
        if it["kind"] == "festival":
            link = link.format(id=it["festival"]["id"])
        it.update(key=f"{n}-{it['kind']}", tool=k["tool"], link=link, minutes=k["minutes"], area=k["area"], done_at=None)
    return lvl, items


def current(user, day=None):
    """This week's plan, made on first look."""
    week = monday(day)
    plan = WeekPlan.objects.filter(user=user, week_start=week).first()
    if plan is None:
        lvl, items = build(user, week)
        plan = WeekPlan.objects.create(user=user, week_start=week, tier=lvl, items=items)
        track("week_plan_made", user, tier=lvl, items=len(items))
    return plan


def in_grow_mode(user):
    """After the learning path, Today runs on the weekly plan."""
    from .daily import day_rows  # local: daily imports this module's neighbours
    rows = day_rows(user)
    return bool(rows) and all(r["status"] == "done" for r in rows)


def today_item(user, day=None):
    day = day or timezone.localdate()
    plan = current(user, day)
    return next((i for i in plan.items if i["weekday"] == day.weekday() and not i["done_at"]), None)


def payload(user, plan):
    today = timezone.localdate().weekday()
    done = sum(1 for i in plan.items if i["done_at"])
    return {
        "mode": "grow" if in_grow_mode(user) else "learning", "week_start": plan.week_start, "tier": plan.tier,
        "today": today, "items": plan.items, "done": done, "total": len(plan.items),
        "today_items": [i for i in plan.items if i["weekday"] == today],
    }


def _require(user):
    if not is_member(user):
        raise AppError("plan_required", "Start your free week first.", status_code=402)


@api_view(["GET"])
def week_plan(request):
    _require(request.user)
    return Response(payload(request.user, current(request.user)))


@api_view(["POST"])
def week_plan_done(request, key):
    _require(request.user)
    plan = current(request.user)
    item = next((i for i in plan.items if i["key"] == key), None)
    if item is None:
        raise AppError("not_found", "That task is not in this week's plan.", status_code=404)
    item["done_at"] = None if item["done_at"] else timezone.now().isoformat()
    plan.save(update_fields=["items"])
    if item["done_at"]:
        track("week_task_done", request.user, kind=item["kind"])
    return Response(payload(request.user, plan))
