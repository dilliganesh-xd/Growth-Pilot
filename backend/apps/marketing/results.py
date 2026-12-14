"""The weekly results: what the owner's money and time brought this week, and what to do next.

    GET /api/results/week?start=YYYY-MM-DD     one week, Monday to Sunday (default: this week so far)

Every number comes from the owner's own data: Meta's spend and chats (or what the owner typed for a guided ad),
the leads they added or that came from the enquiry page, the clicks on their WhatsApp links and the days they
shared the ready post. Sales are only what the owner marked as Bought. Nothing is estimated or made up.

Ad totals are kept per day (AdDay): a week's spend is the total at the end of Sunday minus the total at the end
of the Sunday before. `record(ad)` is called whenever an ad's totals change.
"""
import datetime

from django.db.models import Count, Sum
from django.utils import timezone

from .models import AdDay, LinkClick

OPEN = ("new", "contacted", "followup")
REVIEW_PROBLEM = ("DISAPPROVED", "WITH_ISSUES")
MAX_STEPS = 3


def monday(day):
    return day - datetime.timedelta(days=day.weekday())


def record(ad, day=None):
    """Keeps today's totals for the ad (called after a Meta sync or when the owner types the numbers)."""
    day = day or timezone.localdate()
    AdDay.objects.update_or_create(ad=ad, date=day, defaults={
        "spent": ad.spent or 0, "messages": ad.messages or 0, "reach": ad.reach or 0})


def _per(a, b):
    return round(a / b) if a and b else None


def _ad_weeks(user, start, end):
    """{ad_id: (spent, chats, reach)} for the week, from the daily totals."""
    before, out = start - datetime.timedelta(days=1), {}
    last = {}
    for row in AdDay.objects.filter(ad__user=user, date__lte=end).order_by("date").values("ad_id", "date", "spent", "messages", "reach"):
        a = last.setdefault(row["ad_id"], {"before": (0, 0, 0), "end": (0, 0, 0)})
        totals = (row["spent"], row["messages"], row["reach"])
        if row["date"] <= before:
            a["before"] = totals
        a["end"] = totals
    for ad_id, a in last.items():
        out[ad_id] = tuple(max(0, e - b) for e, b in zip(a["end"], a["before"]))
    return out


def numbers(user, start):
    """The week's totals (also used for the week before, to compare)."""
    end = start + datetime.timedelta(days=6)
    ads = _ad_weeks(user, start, end)
    spent = sum(v[0] for v in ads.values())
    chats = sum(v[1] for v in ads.values())
    leads = user.leads.filter(created_at__date__range=(start, end))
    bought = user.leads.filter(status="converted", converted_at__date__range=(start, end))
    agg = bought.aggregate(n=Count("id"), v=Sum("value"))
    sales = agg["v"] or 0
    from apps.learning.models import ReadyPack
    return {
        "spent": spent, "chats": chats, "cost_per_chat": _per(spent, chats),
        "reach": sum(v[2] for v in ads.values()),
        "enquiries": leads.count(), "bought": agg["n"], "sales": sales,
        "value_missing": bought.filter(value__isnull=True).count(),
        "cost_per_customer": _per(spent, agg["n"]),
        "return_per_rupee": round(sales / spent, 1) if sales and spent else None,
        "clicks": LinkClick.objects.filter(link__user=user, at__date__range=(start, end)).count(),
        "posts_days": ReadyPack.objects.filter(user=user, date__range=(start, end)).exclude(shared=[]).count(),
        "_ads": ads,
    }


def _ad_rows(user, start, end, ads_week):
    rows = []
    leads = {r["ad"]: r for r in user.leads.filter(ad__isnull=False, created_at__date__range=(start, end))
             .values("ad").order_by().annotate(n=Count("id"))}
    bought = {r["ad"]: r for r in user.leads.filter(ad__isnull=False, status="converted", converted_at__date__range=(start, end))
              .values("ad").order_by().annotate(n=Count("id"), v=Sum("value"))}
    for ad in user.ad_campaigns.exclude(status="draft"):
        spent, chats, _reach = ads_week.get(ad.id, (0, 0, 0))
        ran = ad.launched_at and timezone.localtime(ad.launched_at).date() <= end and (ad.status in ("launched", "paused") or spent or chats)
        if not (spent or chats or ad.id in leads or ad.id in bought or ran):
            continue
        rows.append({
            "id": ad.id, "headline": ad.headline, "status": ad.status, "meta_status": ad.meta_status,
            "launch_mode": ad.launch_mode, "needs_numbers": ad.launch_mode != "meta" and ad.spent is None,
            "spent": spent, "chats": chats, "cost_per_chat": _per(spent, chats),
            "enquiries": leads.get(ad.id, {}).get("n", 0), "bought": bought.get(ad.id, {}).get("n", 0),
            "sales": bought.get(ad.id, {}).get("v") or 0,
        })
    rows.sort(key=lambda r: (-r["chats"], -r["spent"]))
    return rows


def next_steps(user, now_week, prev, ads, is_current):
    """Up to three things to do next, most useful first. Each is a code the app words, plus where it opens."""
    steps = []
    today = timezone.localdate()

    def add(code, to, **params):
        if len(steps) < MAX_STEPS and all(s["code"] != code for s in steps):
            steps.append({"code": code, "to": to, "params": params})

    all_ads = list(user.ad_campaigns.all())
    for ad in all_ads:
        if ad.meta_status in REVIEW_PROBLEM and ad.status != "ended":
            add("fix_ad", f"/app/ads/{ad.id}", ad=ad.headline)
    due = user.leads.filter(status__in=OPEN, follow_up_on__lte=today).count()
    if due:
        add("follow_up", "/app/leads?status=due", n=due)
    for ad in all_ads:
        if ad.status in ("launched", "ended") and ad.launch_mode != "meta" and ad.spent is None:
            add("add_numbers", f"/app/ads/{ad.id}", ad=ad.headline)
    if (now_week["chats"] or now_week["enquiries"]) and not now_week["bought"]:
        add("mark_bought", "/app/leads")
    if now_week["value_missing"]:
        add("add_value", "/app/leads?status=converted", n=now_week["value_missing"])
    running = [a for a in all_ads if a.status == "launched"]
    for row in ads:
        if row["status"] != "launched":
            continue
        if row["spent"] >= 500 and not row["chats"]:
            add("new_picture", f"/app/ads/{row['id']}", ad=row["headline"], spent=row["spent"])
        elif row["cost_per_chat"] and prev["cost_per_chat"] and row["cost_per_chat"] >= prev["cost_per_chat"] * 1.4:
            add("cost_rising", f"/app/ads/{row['id']}", ad=row["headline"], now=row["cost_per_chat"], before=prev["cost_per_chat"])
        elif row["chats"]:
            add("keep_running", f"/app/ads/{row['id']}", ad=row["headline"], chats=row["chats"])
    if not all_ads:
        add("first_ad", "/app/ads/new")
    elif not running:
        best = max(ads, key=lambda r: r["chats"], default=None)
        if best and best["chats"]:
            add("run_again", "/app/ads/new", ad=best["headline"], chats=best["chats"])
        else:
            add("new_ad", "/app/ads/new")
    days = (today - now_week["_start"]).days + 1 if is_current else 7
    if now_week["posts_days"] < min(4, days):
        add("share_posts", "/app", n=now_week["posts_days"], days=min(7, days))
    if not now_week["enquiries"] and not now_week["clicks"]:
        add("share_page", "/app/page")
    return steps


def week(user, start=None):
    today = timezone.localdate()
    this_monday = monday(today)
    first = monday(timezone.localdate(user.date_joined))
    start = monday(start) if start else this_monday
    start = max(first, min(start, this_monday))
    end = start + datetime.timedelta(days=6)
    is_current = start == this_monday
    now_week = numbers(user, start)
    now_week["_start"] = start
    prev = numbers(user, start - datetime.timedelta(days=7))
    ads = _ad_rows(user, start, end, now_week["_ads"])
    sources = {r["source"]: r["n"] for r in user.leads.filter(created_at__date__range=(start, end))
               .values("source").order_by().annotate(n=Count("id"))}
    steps = next_steps(user, now_week, prev, ads, is_current)
    clean = lambda d: {k: v for k, v in d.items() if not k.startswith("_")}  # noqa: E731
    return {
        "week_start": start, "week_end": end, "is_current": is_current, "today": today,
        "has_prev": start > first, "has_next": not is_current,
        "numbers": clean(now_week), "previous": clean(prev),
        "sources": dict(sorted(sources.items(), key=lambda kv: -kv[1])),
        "ads": ads,
        "open_leads": {"new": user.leads.filter(status="new").count(),
                       "due": user.leads.filter(status__in=OPEN, follow_up_on__lte=today).count()},
        "next_steps": steps,
        "empty": not any(now_week[k] for k in ("spent", "chats", "enquiries", "bought", "clicks", "posts_days")),
    }


def short_text(user, start, lang="en"):
    """One line for the Monday message: "₹2,100 on ads, 64 chats, 9 bought (₹13,500)". None when nothing happened."""
    n = numbers(user, start)
    words = {
        "en": ("₹{v} on ads", "{v} WhatsApp chats", "{v} enquiries", "{v} bought", "₹{v} in sales"),
        "ta": ("ads-க்கு ₹{v}", "{v} WhatsApp chats", "{v} விசாரணைகள்", "{v} பேர் வாங்கினர்", "₹{v} விற்பனை"),
        "hi": ("ads पर ₹{v}", "{v} WhatsApp chats", "{v} पूछताछ", "{v} ने खरीदा", "₹{v} की बिक्री"),
    }[lang]
    parts = []
    for i, key in enumerate(("spent", "chats", "enquiries", "bought", "sales")):
        if n[key]:
            parts.append(words[i].format(v=f"{n[key]:,}"))
    return ", ".join(parts) or None
