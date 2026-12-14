"""Daily reminders: the habit's outside trigger.

    morning   at the owner's chosen time: "today's post is ready" (apps/learning/ready.py), every day
    evening   at 8 pm, when nothing from today's ready post was shared yet (keeps the run of days alive)
    monday    "your plan for this week is ready" (Grow mode); otherwise last week's results (apps/marketing/results.py)
    sunday    at 6 pm, "add this week's enquiries and orders" when they are not in yet
    festival  7 days before a festival, "your festival posters are ready"
    checkin   about once a month, "3-minute check-in: see your new Growth Score"
    post      at the owner's time on a day they scheduled a post in the content calendar: "today you planned to post ..."
    trial     the day before the free trial ends: what they made, and that their leads and page stay

Owners whose trial or plan has ended keep only the messages about their own data (Monday results); the
morning / evening ready post, festival and post messages need a plan, because making them does.

`send_due(now)` is run by `manage.py send_daily_reminders` every 15 minutes (cron or a scheduler).
Delivery: phone notifications (Web Push, apps/learning/push.py) to every device the owner turned them on,
plus the log and an event. WhatsApp / SMS plug into `notify()` once a provider is chosen.
"""
import datetime
import logging

from django.utils import timezone

from apps.billing.access import has_plan, is_member, trial_entitlement, trial_state
from apps.core.models import track

from .models import DailyReminder

log = logging.getLogger("growthpilot.reminders")

EVENING = datetime.time(20, 0)

SUNDAY = datetime.time(18, 0)
FESTIVAL_AHEAD = 7

TEXT = {
    "monday": {
        "en": "{name}, your plan for this week is ready: {n} short tasks. Open Growth Pilot to see today's one.",
        "ta": "{name}, இந்த வாரத் திட்டம் தயார்: {n} சிறிய tasks. இன்றையதைப் பார்க்க Growth Pilot திறங்கள்.",
        "hi": "{name}, इस हफ्ते का plan तैयार है: {n} छोटे tasks. आज का देखने के लिए Growth Pilot खोलें.",
    },
    "results": {
        "en": "{name}, last week: {summary}. See what to do this week.",
        "ta": "{name}, கடந்த வாரம்: {summary}. இந்த வாரம் என்ன செய்வது என்று பாருங்கள்.",
        "hi": "{name}, पिछला हफ्ता: {summary}. देखें इस हफ्ते क्या करना है.",
    },
    "trial": {
        "en": "{name}, your free trial ends tomorrow. {made}Your leads, results and page stay. Choose a plan to keep making ads and posts.",
        "ta": "{name}, உங்கள் இலவச trial நாளை முடிகிறது. {made}உங்கள் leads, முடிவுகள், page அப்படியே இருக்கும். ads, posts தொடர்ந்து உருவாக்க ஒரு plan தேர்ந்தெடுங்கள்.",
        "hi": "{name}, आपका free trial कल खत्म हो रहा है. {made}आपके leads, नतीजे और page बने रहेंगे. Ads और posts बनाते रहने के लिए plan चुनें.",
    },
    "trial_made": {
        "en": "You made {ads} ads and {creatives} creatives. ",
        "ta": "நீங்கள் {ads} ads, {creatives} creatives உருவாக்கினீர்கள். ",
        "hi": "आपने {ads} ads और {creatives} creatives बनाए. ",
    },
    "sunday": {
        "en": "{name}, how many people asked this week, and how many bought? Add your numbers in 30 seconds.",
        "ta": "{name}, இந்த வாரம் எத்தனை பேர் கேட்டார்கள், எத்தனை பேர் வாங்கினார்கள்? 30 வினாடியில் உங்கள் எண்களைச் சேருங்கள்.",
        "hi": "{name}, इस हफ्ते कितने लोगों ने पूछा और कितनों ने खरीदा? 30 सेकंड में अपने आँकड़े लिखें.",
    },
    "festival": {
        "en": "{fest} is in {d} days. Your festival posters and offer are ready in Growth Pilot.",
        "ta": "{fest} இன்னும் {d} நாளில். உங்கள் விழா posters, offer Growth Pilot-ல் தயார்.",
        "hi": "{fest} {d} दिन में है. आपके त्योहार के posters और offer Growth Pilot में तैयार हैं.",
    },
    "checkin": {
        "en": "{name}, it's been a month. Take the 3-minute check-in and see your new Growth Score.",
        "ta": "{name}, ஒரு மாதம் ஆகிவிட்டது. 3 நிமிட check-in செய்து உங்கள் புதிய Growth Score-ஐப் பாருங்கள்.",
        "hi": "{name}, एक महीना हो गया. 3 मिनट का check-in करें और अपना नया Growth Score देखें.",
    },
    "post": {
        "en": "{name}, today you planned to post: {what}. It is ready in your content calendar. Open it and share.",
        "ta": "{name}, இன்று நீங்கள் post செய்யத் திட்டமிட்டது: {what}. உங்கள் content calendar-ல் தயாராக உள்ளது. திறந்து பகிருங்கள்.",
        "hi": "{name}, आज आपने यह post करने का plan किया था: {what}. यह आपके content calendar में तैयार है. खोलें और share करें.",
    },
    "morning": {
        "en": "Hi {name}, today's post is ready: {theme}, {product}. Check it and tap share. About 2 minutes.",
        "ta": "வணக்கம் {name}, இன்றைய post தயார்: {theme}, {product}. பார்த்துவிட்டு share செய்யுங்கள். சுமார் 2 நிமிடம்.",
        "hi": "नमस्ते {name}, आज की post तैयार है: {theme}, {product}. देखें और share करें. लगभग 2 मिनट.",
    },
    "evening": {
        "en": "{name}, today's post is still waiting for you. Sharing it takes 1 minute. {streak}",
        "ta": "{name}, இன்றைய post இன்னும் காத்திருக்கிறது. share செய்ய 1 நிமிடம் போதும். {streak}",
        "hi": "{name}, आज की post अभी भी इंतज़ार कर रही है. Share करने में 1 मिनट लगेगा. {streak}",
    },
    "streak": {
        "en": ("You have shared {c} days in a row. Keep it going.", "Start your run of days today."),
        "ta": ("தொடர்ந்து {c} நாள் share செய்துள்ளீர்கள். தொடருங்கள்.", "இன்றே தொடங்குங்கள்."),
        "hi": ("आप लगातार {c} दिन share कर चुके हैं. जारी रखें.", "आज ही शुरू करें."),
    },
}


LINK = {"ads": "/app/meta", "trial": "/plans", "results": "/app/results?week=last", "sunday": "/app/marketing#numbers", "checkin": "/app/checkin", "festival": "/app/studio", "post": "/app/content"}


def _post_title(item):
    """A short name for a scheduled post: its label, or the start of its text."""
    if item.label:
        return item.label
    first = item.text.strip().splitlines()[0] if item.text.strip() else ""
    return first if len(first) <= 60 else first[:57].rstrip() + "..."



def notify(user, kind, text):
    """Delivers one reminder: phone notification (if turned on), the log and an event. Later: WhatsApp / SMS."""
    from .push import send
    pushed = send(user, "Growth Pilot", text, LINK.get(kind, "/app"))
    log.info("reminder %s to %s (%s pushed): %s", kind, user.phone, pushed, text)
    track("reminder_sent", user, kind=kind, pushed=pushed)


def _lang(user):
    return user.language if user.language in ("en", "ta", "hi") else "en"


def message(user, kind, today=None):
    """The reminder text in the owner's language, or None when there is nothing to remind about."""
    from apps.core.i18n import pick
    from . import ready
    from .models import ReadyPack
    lang = _lang(user)
    today = today or timezone.localdate()
    name = user.first_name or ""
    if kind == "evening":
        if ReadyPack.objects.filter(user=user, date=today).exclude(shared=[]).exists():
            return None
        c = ready.streak(user, today)
        with_streak, start = TEXT["streak"][lang]
        return TEXT["evening"][lang].format(name=name, streak=with_streak.format(c=c) if c else start).strip()
    theme, product, fest = ready.plan_for(user, today)
    return TEXT["morning"][lang].format(name=name, theme=pick(ready.theme_name(theme, fest), lang), product=product).strip()


def send_due(now=None, dry_run=False):
    """Sends every reminder that is due now. Returns [(phone, kind, text)]."""
    now = timezone.localtime(now or timezone.now())
    today, clock = now.date(), now.time()
    sent = []
    for r in DailyReminder.objects.filter(enabled=True).select_related("user"):
        user = r.user
        if not user.is_active or not getattr(user, "business", None) or not is_member(user):
            continue
        sent += _weekly(r, user, now, dry_run)
        if not has_plan(user):
            continue  # trial or plan ended: no "today's post is ready" (making it needs a plan)
        for kind, at, field in (("morning", r.time, "last_sent"), ("evening", EVENING, "last_evening")):
            if kind == "evening" and not r.evening:
                continue
            if clock < at or getattr(r, field) == today:
                continue
            text = message(user, kind, today)
            if text and not dry_run:
                notify(user, kind, text)
            if not dry_run:
                setattr(r, field, today)  # checked today, sent or not: never twice a day
                r.save(update_fields=[field])
            if text:
                sent.append((user.phone, kind, text))
    return sent


def _weekly(r, user, now, dry_run):
    """Monday plan, Sunday numbers, festival and monthly check-in messages: each at most once in its window."""
    from . import weekly_plan
    from .models import ContentItem, Festival, WeekResult
    today, clock, lang = now.date(), now.time(), _lang(user)
    name = user.first_name or ""
    out = []

    def due(kind, text, field, value):
        if not dry_run:
            notify(user, kind, text)
            setattr(r, field, value)
            r.save(update_fields=[field])
        out.append((user.phone, kind, text))

    trial = trial_state(user)
    ends = timezone.localtime(trial["ends_at"]).date() if trial["active"] else None
    if ends == today + datetime.timedelta(days=1) and clock >= r.time and r.last_trial != today:
        from apps.billing.models import CreativeUse
        uses = CreativeUse.objects.filter(user=user, created_at__gte=trial_entitlement(user).starts_at)
        ads, creatives = uses.filter(kind="ad").count(), uses.filter(kind="creative").count()
        made = TEXT["trial_made"][lang].format(ads=ads, creatives=creatives) if ads or creatives else ""
        due("trial", TEXT["trial"][lang].format(name=name, made=made).strip(", "), "last_trial", today)
    if today.weekday() == 0 and clock >= r.time and r.last_monday != today:
        if weekly_plan.in_grow_mode(user):
            plan = weekly_plan.current(user, today)
            due("monday", TEXT["monday"][lang].format(name=name, n=len(plan.items)), "last_monday", today)
        else:
            from apps.marketing.results import short_text
            summary = short_text(user, today - datetime.timedelta(days=7), lang)
            if summary:
                due("results", TEXT["results"][lang].format(name=name, summary=summary).strip(", "), "last_monday", today)
    if today.weekday() == 6 and clock >= SUNDAY and r.last_sunday != today:
        week = weekly_plan.monday(today)
        has = WeekResult.objects.filter(user=user, week_start=week, enquiries__isnull=False).exists()
        if not has:
            due("sunday", TEXT["sunday"][lang].format(name=name), "last_sunday", today)
    if not has_plan(user):
        return out  # the rest is about making things, which needs a plan
    fest = Festival.objects.filter(date=today + datetime.timedelta(days=FESTIVAL_AHEAD)).first()
    if fest and clock >= r.time and r.last_festival != fest.pk:
        title = (getattr(fest, f"name_{lang}", None) or fest.name)
        due("festival", TEXT["festival"][lang].format(fest=title, d=FESTIVAL_AHEAD), "last_festival", fest.pk)
    if clock >= r.time and r.last_post != today:
        posts = list(ContentItem.objects.filter(user=user, planned_for=today, done=False).order_by("created_at")[:3])
        if posts:
            what = "; ".join(_post_title(p) for p in posts)
            due("post", TEXT["post"][lang].format(name=name, what=what).strip(), "last_post", today)
    if clock >= r.time and weekly_plan._checkin_due(user) and (r.last_checkin is None or (today - r.last_checkin).days >= 7):
        due("checkin", TEXT["checkin"][lang].format(name=name), "last_checkin", today)
    return out
