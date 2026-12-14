"""The marketing calendar: Growth Pilot plans the owner's month of posters, carousels, reels and ads.

    GET    /api/calendar/month?month=YYYY-MM-01     the month: items, festivals, how often they post, counts
    POST   /api/calendar/plan                       {month, per_week: 3|4|5|7} plan (or plan again) the month
    PATCH  /api/calendar/items/<id>                 {date?, status?: planned|made|posted|skipped}
    POST   /api/calendar/items/<id>/write           new words with AI (uses one AI creative)
    POST   /api/calendar/items/<id>/ad              make the suggested ad (uses one AI ad) -> the ad to launch

How a month is planned (no AI, so planning is free and instant):
    - Posting days by how often the owner posts: 3 a week Mon/Wed/Fri, 4 Mon/Wed/Fri/Sun, 5 Mon/Tue/Thu/Fri/Sun, or daily.
    - Each day's theme, product and festival come from the daily ready post (apps/learning/ready.py plan_for), so the
      calendar and the morning post agree. The format follows the theme: reels for new things and behind the scenes,
      carousels for tips and customer love, posters for best sellers, weekend offers and thank-yous; festival days
      alternate poster and reel, and the festival day itself gets a greeting poster.
    - Ads (suggestions only; nothing is created or spent until the owner taps "Make this ad", and launching follows
      the Meta Ads Connector's rules): a best-seller ad for 7 days from the first Monday, and an ad for each festival
      in the month, starting a week before it. Budgets fit the owner's monthly ad limit when they set one.
    - Only today onwards. Planning again keeps what the owner already made, posted, skipped or turned into an ad.
The words are the ready post's template words; "Write again" asks the AI.
"""
import datetime

from django.db import transaction
from django.db.models import Count
from django.utils import timezone
from rest_framework.decorators import api_view
from rest_framework.response import Response

from apps.core.api import AppError
from apps.core.i18n import pick, tr
from apps.core.models import track

from .models import CalendarItem, CalendarPlan

PER_WEEK = {3: (0, 2, 4), 4: (0, 2, 4, 6), 5: (0, 1, 3, 4, 6), 7: (0, 1, 2, 3, 4, 5, 6)}
KIND_FOR = {"new": "reel", "behind": "reel", "tip": "carousel", "love": "carousel",
            "best": "poster", "weekend": "poster", "thanks": "poster"}
AD_DAILY, AD_DAYS, AD_MIN_DAILY = 300, 7, 100

# Carousel middle slides: three short points per theme. {p} product, {f} festival.
SLIDES = {
    "en": {
        "new": ("Fresh {p} just arrived", "Only a few pieces of each", "Message us for photos and prices"),
        "tip": ("Tell us what you need {p} for", "We show you the ones that suit you", "Ask before you buy: it's free"),
        "love": ("Customers love our {p}", "Real people, real reviews", "Your photo could be next"),
        "behind": ("We choose every {p} by hand", "Checked and packed with care", "A small shop that knows you"),
        "best": ("{p}: our customers' favourite", "Asked for again and again", "Ask us which one suits you"),
        "weekend": ("This weekend: {p}", "Only a few pieces for the weekend", "We keep yours ready to pick up"),
        "thanks": ("Thank you for this week", "Every order means a lot to us", "Tell us what you'd like to see next"),
        "festival": ("{f} is coming", "{p} for the festival", "Fresh stock for the festival"),
    },
    "ta": {
        "new": ("புதிய {p} வந்துவிட்டது", "ஒவ்வொன்றிலும் சில மட்டுமே", "Photos, விலைக்கு message செய்யுங்கள்"),
        "tip": ("{p} எதற்கு வேண்டும் என்று சொல்லுங்கள்", "உங்களுக்குப் பொருத்தமானதைக் காட்டுவோம்", "வாங்கும் முன் கேளுங்கள்: இலவசம்"),
        "love": ("வாடிக்கையாளர்களுக்கு எங்கள் {p} பிடிக்கும்", "உண்மையான மனிதர்கள், உண்மையான reviews", "அடுத்தது உங்கள் photo-வாக இருக்கலாம்"),
        "behind": ("ஒவ்வொரு {p}-ஐயும் கையால் தேர்ந்தெடுக்கிறோம்", "அக்கறையுடன் சரிபார்த்து pack செய்கிறோம்", "உங்களைத் தெரிந்த சிறிய கடை"),
        "best": ("{p}: வாடிக்கையாளர்களின் விருப்பம்", "மீண்டும் மீண்டும் கேட்கப்படுவது", "உங்களுக்கு எது பொருத்தம் என்று கேளுங்கள்"),
        "weekend": ("இந்த வார இறுதி: {p}", "வார இறுதிக்குச் சில மட்டுமே", "உங்களுக்காகத் தயாராக வைக்கிறோம்"),
        "thanks": ("இந்த வாரத்துக்கு நன்றி", "ஒவ்வொரு ஆர்டரும் எங்களுக்கு முக்கியம்", "அடுத்து என்ன பார்க்க விரும்புகிறீர்கள் என்று சொல்லுங்கள்"),
        "festival": ("{f} வருகிறது", "விழாவுக்கு {p}", "விழாவுக்குப் புதிய stock"),
    },
    "hi": {
        "new": ("नए {p} आ गए हैं", "हर एक के बस कुछ ही पीस", "Photos और दाम के लिए message करें"),
        "tip": ("बताइए {p} किसलिए चाहिए", "हम आपके लिए सही वाले दिखाएँगे", "खरीदने से पहले पूछें: मुफ़्त है"),
        "love": ("ग्राहकों को हमारे {p} पसंद हैं", "असली लोग, असली reviews", "अगली photo आपकी हो सकती है"),
        "behind": ("हर {p} हम हाथ से चुनते हैं", "ध्यान से जाँचकर pack करते हैं", "एक छोटी दुकान जो आपको जानती है"),
        "best": ("{p}: ग्राहकों का पसंदीदा", "बार-बार माँगा जाता है", "पूछिए आपके लिए कौन सा सही है"),
        "weekend": ("इस weekend: {p}", "Weekend के लिए कुछ ही पीस", "आपका तैयार रखेंगे"),
        "thanks": ("इस हफ्ते के लिए शुक्रिया", "हर ऑर्डर हमारे लिए खास है", "बताइए आगे क्या देखना चाहेंगे"),
        "festival": ("{f} आ रहा है", "त्योहार के लिए {p}", "त्योहार के लिए नया stock"),
    },
}


def month_start(day):
    return day.replace(day=1)


def next_month(day):
    return (day.replace(day=1) + datetime.timedelta(days=32)).replace(day=1)


def _words(user, kind, theme, product, fest, lang):
    from apps.learning import ready
    w = ready.template_words(theme, product, fest, lang)
    out = {"headline": w["headline"], "cta": w["cta"], "caption": w["caption"], "tip": w["tip"]}
    if kind == "carousel":
        p = ready.in_sentence(product, lang)
        f = pick(tr(fest, "name"), lang) if fest else ""
        points = [s.replace("{p}", p).replace("{f}", f) for s in SLIDES[lang][theme]]
        out["slides"] = [w["headline"], *points, w["cta"]]
    return out


def _ad_budget(user, n_ads):
    """A daily budget that fits the owner's monthly limit (when they set one) across this month's ads."""
    from .models import MetaConnection
    conn = MetaConnection.objects.filter(user=user).first()
    limit = conn.monthly_limit if conn and conn.monthly_limit else None
    if not limit or not n_ads:
        return AD_DAILY
    daily = (limit // (n_ads * AD_DAYS)) // 10 * 10
    return max(AD_MIN_DAILY, min(AD_DAILY, daily))


def plan_month(user, month, per_week=4):
    """(Re)plans the month from today. Keeps items the owner already made, posted, skipped or turned into an ad."""
    from apps.learning import ready
    from apps.learning.models import Festival
    if per_week not in PER_WEEK:
        raise AppError("bad_per_week", "Pick how often you want to post.")
    lang = ready._lang(user)
    today = timezone.localdate()
    first, end = month_start(month), next_month(month)
    if end <= today:
        raise AppError("past_month", "That month is over. Plan this month or the next.")
    start = max(first, today)
    with transaction.atomic():
        CalendarPlan.objects.update_or_create(user=user, month=first, defaults={"per_week": per_week})
        CalendarItem.objects.filter(user=user, date__gte=start, date__lt=end, status="planned", ad__isnull=True).delete()
        taken = set(CalendarItem.objects.filter(user=user, date__gte=start, date__lt=end).values_list("date", "kind"))
        items = []

        def add(day, kind, theme, product, fest, **kw):
            if (day, kind) in taken:
                return
            taken.add((day, kind))
            items.append(CalendarItem(user=user, date=day, kind=kind, theme=theme, product=product, festival=fest,
                                      language=lang, words=_words(user, kind, theme, product, fest, lang), **kw))

        # Posts on the owner's posting days.
        days = PER_WEEK[per_week]
        festival_turn = 0
        day = start
        while day < end:
            if day.weekday() in days:
                theme, product, fest = ready.plan_for(user, day)
                if theme == "festival":
                    kind = ("poster", "reel")[festival_turn % 2]
                    festival_turn += 1
                else:
                    kind = KIND_FOR[theme]
                add(day, kind, theme, product, fest)
            day += datetime.timedelta(days=1)

        # Festival days themselves: a greeting poster.
        festivals = list(Festival.objects.filter(date__gte=start, date__lt=end).order_by("date"))
        best = (ready.products(user)[0] or ready.products(user)[1] or [ready.fallback_product(user, lang)])[0]
        for f in festivals:
            add(f.date, "poster", "festival", best, f)

        # Suggested ads: a best seller in the first week, and one ahead of each festival.
        ads = []
        monday = start + datetime.timedelta(days=(7 - start.weekday()) % 7)
        if monday < end:
            ads.append((monday, "best", best, None, AD_DAYS))
        for f in festivals:
            begin = max(start, f.date - datetime.timedelta(days=7))
            length = (f.date - begin).days
            if length >= 3:
                ads.append((begin, "festival", best, f, length))
        daily = _ad_budget(user, len(ads))
        for when, theme, product, fest, length in ads:
            if not CalendarItem.objects.filter(user=user, kind="ad", date=when).exists():
                add(when, "ad", theme, product, fest, daily_budget=daily, days=length)
        CalendarItem.objects.bulk_create(items)
    track("calendar_planned", user, per_week=per_week, items=len(items))
    return len(items)


def item_payload(c):
    from apps.learning import ready
    lang = c.language if c.language in ready.LANGS else "en"
    return {
        "id": c.id, "date": c.date, "kind": c.kind, "theme": c.theme, "product": c.product, "status": c.status,
        "title": pick(ready.theme_name(c.theme, c.festival), lang),
        "festival": pick(tr(c.festival, "name"), lang) if c.festival_id else "",
        "words": c.words, "daily_budget": c.daily_budget, "days": c.days,
        "total_budget": (c.daily_budget or 0) * (c.days or 0) or None,
        "ad": {"id": c.ad_id, "status": c.ad.status} if c.ad_id else None,
    }


def _require(user):
    from apps.growth.views import require_member
    return require_member(user)


def _plan_user(user):
    from apps.growth.views import require_plan
    return require_plan(user)


@api_view(["GET"])
def month_view(request):
    from apps.learning.models import Festival
    from .views import _date
    user = request.user
    _require(user)
    today = timezone.localdate()
    first = month_start(_date(request.GET.get("month")) or today)
    end = next_month(first)
    items = CalendarItem.objects.filter(user=user, date__gte=first, date__lt=end).select_related("festival", "ad")
    plan = CalendarPlan.objects.filter(user=user, month=first).first()
    counts = {k: 0 for k, _ in CalendarItem.KINDS}
    for row in items.exclude(status="skipped").values("kind").order_by().annotate(n=Count("id")):
        counts[row["kind"]] = row["n"]
    lang = user.language if user.language in ("en", "ta", "hi") else "en"
    return Response({
        "month": first, "today": today, "planned": plan is not None, "per_week": plan.per_week if plan else 4,
        "can_plan": end > today, "has_prev": first > month_start(user.date_joined.date()), "counts": counts,
        "items": [item_payload(c) for c in items],
        "festivals": [{"date": f.date, "name": pick(tr(f, "name"), lang)} for f in Festival.objects.filter(date__gte=first, date__lt=end)],
    })


@api_view(["POST"])
def plan_view(request):
    from .views import _date
    user = request.user
    _plan_user(user)
    try:
        per_week = int(request.data.get("per_week") or 4)
    except (TypeError, ValueError):
        raise AppError("bad_per_week", "Pick how often you want to post.") from None
    month = _date(request.data.get("month")) or timezone.localdate()
    n = plan_month(user, month, per_week)
    return Response({"added": n})


def _item(user, pk):
    c = CalendarItem.objects.select_related("festival", "ad").filter(pk=pk, user=user).first()
    if c is None:
        raise AppError("not_found", "Not found.", status_code=404)
    return c


@api_view(["PATCH", "DELETE"])
def item_view(request, pk):
    from .views import _date
    user = request.user
    _require(user)
    c = _item(user, pk)
    if request.method == "DELETE":
        c.delete()
        return Response({"deleted": True})
    if "date" in request.data:
        day = _date(request.data.get("date"))
        if day is None or day < timezone.localdate():
            raise AppError("bad_date", "Pick today or a later day.")
        c.date = day
    if "status" in request.data:
        if request.data["status"] not in dict(CalendarItem.STATUS):
            raise AppError("bad_status", "Unknown status.")
        c.status = request.data["status"]
        if c.status == "posted":
            track("calendar_posted", user, kind=c.kind)
    c.save()
    return Response(item_payload(c))


REWRITES = 3


@api_view(["POST"])
def item_write(request, pk):
    """New words from the AI for this item. Uses one of the plan's AI creatives."""
    from apps.billing import allowance
    from apps.coach import llm
    from apps.learning import ready
    user = request.user
    _plan_user(user)
    c = _item(user, pk)
    if c.kind == "ad":
        raise AppError("bad_kind", "Ads are written when you make them.")
    if c.rewrites >= REWRITES:
        raise AppError("too_many", "You have rewritten this one 3 times. Edit the words yourself.", status_code=429)
    allowance.check(user, "creative")
    lang = c.language if c.language in ready.LANGS else "en"
    fallback = _words(user, c.kind, c.theme, c.product, c.festival, lang)
    fest_name = pick(tr(c.festival, "name"), "en") if c.festival_id else ""
    words = llm.ready_words(user, c.theme, ready.THEME_NAME[c.theme]["en"], c.product, fest_name, lang,
                            {k: fallback[k] for k in ("headline", "cta", "caption") if k in fallback}, again=True)
    c.words = {**fallback, **{k: v for k, v in words.items() if k in ("headline", "cta", "caption")}}
    if c.kind == "carousel":
        c.words["slides"] = [c.words["headline"], *fallback["slides"][1:-1], c.words["cta"]]
    c.rewrites += 1
    c.save(update_fields=["words", "rewrites"])
    allowance.spend(user, "creative", f"calendar_{c.kind}")
    return Response(item_payload(c))


@api_view(["POST"])
def item_ad(request, pk):
    """Makes the suggested ad (AI words, audience, the suggested budget) and links it to the calendar."""
    from apps.billing import allowance
    from .views import ad_payload, create_ad
    user = request.user
    biz = _plan_user(user)
    c = _item(user, pk)
    if c.kind != "ad":
        raise AppError("bad_kind", "This is not an ad.")
    if c.ad_id:
        return Response({"item": item_payload(c), "ad": ad_payload(c.ad)})
    allowance.check(user, "ad")
    title = item_payload(c)["title"]
    ad = create_ad(user, biz, f"{title}: {c.product}"[:300], c.product[:120], "", "messages", c.language)
    ad.daily_budget, ad.days = c.daily_budget or ad.daily_budget, c.days or ad.days
    ad.start_date = max(c.date, timezone.localdate() + datetime.timedelta(days=1))
    ad.save(update_fields=["daily_budget", "days", "start_date"])
    c.ad, c.status = ad, "made"
    c.save(update_fields=["ad", "status"])
    return Response({"item": item_payload(c), "ad": ad_payload(ad)}, status=201)
