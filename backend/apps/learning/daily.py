"""The daily plan: the syllabus in the owner's own order (apps/learning/path.py), one topic a day, 20-40 minutes.

    Learn  a recorded video, 3 key points and a knowledge check
    Tasks  3-4 a day, each with its time. Each task is:
           Do   make a poster, a short video, a WhatsApp message or an AI text (caption, product details,
                quick replies, bio, Google post...), or log the week's numbers
           Run  post, send or save it, then tick it off

The day is done when every task is ticked. Days open one after another: finish one and the next opens
at once (Site settings can switch to one day per calendar day). The free trial covers 7 days; Growth opens the whole path.
Habit: a daily streak with one "streak saver" a week, badges, proof of work and a weekly recap.
"""
import datetime

from django.utils import timezone
from rest_framework.decorators import api_view
from rest_framework.response import Response

from apps.billing.access import has_plan, has_tier, is_member, tier, trial_state
from apps.core.api import AppError
from apps.core.i18n import LANGS, tr, tr_lines
from apps.core.models import SiteConfig, track
from apps.growth.scoring import owner_level

from . import path as paths
from .missions import fill, fill_tr
from .models import DailyGoal, DailyProgress, DailyTaskProgress, Topic, WeekResult


def L(en, ta, hi):
    return {"en": en, "ta": ta, "hi": hi}


# The goals an owner can pick, written around their own shop. Targets are suggestions for the plan length.
GOALS = [
    dict(key="orders", icon="bag",
         title=L("Get more orders", "அதிக orders பெற வேண்டும்", "ज़्यादा orders चाहिए"),
         sub=L("More people message you and buy [best]", "அதிகம் பேர் message செய்து [best] வாங்க வேண்டும்", "ज़्यादा लोग message करें और [best] खरीदें"),
         unit=L("new orders", "புதிய orders", "नए orders"), week=5, month=20),
    dict(key="reach", icon="megaphone",
         title=L("Get my shop known", "என் கடை அதிகம் பேருக்குத் தெரிய வேண்டும்", "मेरी दुकान ज़्यादा लोग जानें"),
         sub=L("More people in [city] see [shop]", "[city]-ல் அதிகம் பேர் [shop]-ஐப் பார்க்க வேண்டும்", "[city] में ज़्यादा लोग [shop] को देखें"),
         unit=L("new followers", "புதிய followers", "नए followers"), week=30, month=150),
    dict(key="repeat", icon="heart",
         title=L("Bring customers back", "வாடிக்கையாளர்கள் மீண்டும் வர வேண்டும்", "ग्राहक दोबारा आएँ"),
         sub=L("People who bought once buy again", "ஒருமுறை வாங்கியவர்கள் மீண்டும் வாங்க வேண்டும்", "एक बार खरीदने वाले फिर से खरीदें"),
         unit=L("repeat customers", "மீண்டும் வாங்கியவர்கள்", "दोबारा खरीदने वाले"), week=3, month=10),
    dict(key="walkins", icon="storefront",
         title=L("More people visit my shop", "கடைக்கு அதிகம் பேர் வர வேண்டும்", "दुकान पर ज़्यादा लोग आएँ"),
         sub=L("More walk-ins at [shop]", "[shop]-க்கு அதிகம் பேர் நேரில் வர வேண்டும்", "[shop] पर ज़्यादा लोग आएँ"),
         unit=L("shop visits", "கடை வருகைகள்", "दुकान पर visits"), week=10, month=40),
]
ONLINE_ONLY = {"home_insta"}  # no shop to walk into


BADGES = [1, 3, 7, 14, 28, 60]  # days done


def plan_days(user, total):
    return total if has_tier(user, "growth") else min(7, total)


def _sized(user):
    """How long the plan is for sizing a goal target: a week (trial) or a month."""
    return 30 if has_tier(user, "growth") else 7


def require_member(user):
    """Profile, plan and progress stay visible after the free trial; new work needs a plan (402)."""
    from apps.growth.views import require_interview
    biz = require_interview(user)
    if not is_member(user):
        raise AppError("plan_required", "Start your free trial or choose a plan.", status_code=402)
    return biz


def set_goal_from_answer(user, biz, key):
    """The assessment's goal answer becomes the plan goal, with a target that fits the plan length."""
    g = next((x for x in GOALS if x["key"] == key), None)
    if g is None:
        return
    current = DailyGoal.objects.filter(user=user).first()
    if current and current.key == key:
        return
    target = g["week"] if _sized(user) <= 7 else g["month"]
    DailyGoal.objects.update_or_create(user=user, defaults={"key": key, "target": target})


def goal_options(user, biz):
    days = _sized(user)
    seg = biz.segment.slug if biz.segment_id else ""
    out = []
    for g in GOALS:
        if g["key"] == "walkins" and seg in ONLINE_ONLY:
            continue
        out.append({"key": g["key"], "icon": g["icon"], "title": g["title"], "sub": fill_tr(g["sub"], biz),
                    "unit": g["unit"], "target": g["week"] if days <= 7 else g["month"]})
    return out


def goal_payload(user, biz):
    goal = DailyGoal.objects.filter(user=user).first()
    if goal is None:
        return None
    g = next((x for x in GOALS if x["key"] == goal.key), None)
    if g is None:
        return None
    return {"key": goal.key, "target": goal.target, "icon": g["icon"], "title": g["title"], "unit": g["unit"]}


def _task_stage(tp):
    if tp is None or not tp.made_at:
        return "do"
    if not tp.posted_at:
        return "run"
    return "done"


def path_topics(user, biz):
    """[(day, topic)] in the owner's order, and their level."""
    p = paths.get(user, biz)
    topics = {t.key: t for t in Topic.objects.filter(key__in=set(p.topics)).select_related("module").prefetch_related("tasks")}
    return [(i + 1, topics[k]) for i, k in enumerate(k for k in p.topics if k in topics)], owner_level(biz)


def _module(t):
    return {"number": t.module.number, "icon": t.module.icon, "title": tr(t.module, "title")}


def day_rows(user, biz=None):
    """Every day in order with its status (done, open, tomorrow, locked) and how far its tasks are."""
    biz = biz or getattr(user, "business", None)
    cfg = SiteConfig.get()
    days, level = path_topics(user, biz)
    prog = {p.day: p for p in DailyProgress.objects.filter(user=user)}
    tprog = {(t.day, t.task): t for t in DailyTaskProgress.objects.filter(user=user)}
    paid = has_plan(user)
    limit = plan_days(user, len(days))
    today = timezone.localdate()
    out = []
    prev_posted = None
    for day, topic in days:
        p = prog.get(day)
        tasks = []
        for t in paths.tasks_for(topic, level):
            stage = _task_stage(tprog.get((day, t.order)))
            tasks.append({"n": t.order, "make": t.make, "channel": t.channel, "ai_kind": t.ai_kind, "minutes": t.minutes,
                          "stage": stage, "done": stage == "done"})
        row = {"day": day, "week": (day - 1) // 7 + 1, "key": topic.key, "review": topic.review, "module": _module(topic),
               "title": fill_tr(tr(topic, "title"), biz), "minutes": topic.learn_minutes + sum(t["minutes"] for t in tasks),
               "tasks": tasks, "tasks_done": sum(1 for t in tasks if t["done"]), "tasks_total": len(tasks), "plan_locked": False}
        row["stage"] = "done" if p and p.posted_at else "tasks" if p and p.learned_at else "learn"
        prev_done = day == 1 or (out and out[-1]["status"] == "done")
        if p and p.posted_at:
            row["status"] = "done"
            prev_posted = timezone.localtime(p.posted_at).date()
        elif prev_done:
            wait = cfg.challenge_daily_unlock and prev_posted is not None and prev_posted >= today
            row["status"] = "tomorrow" if wait else "open"
        else:
            row["status"] = "locked"
        if row["status"] != "done" and (not paid or day > limit):
            row["status"] = "locked"
            row["plan_locked"] = True
        out.append(row)
    # Each module's place in this owner's own order ("Module 2" is their second module, whatever its number).
    places = {}
    for r in out:
        if not r["review"]:
            places.setdefault(r["module"]["number"], len(places) + 1)
    for r in out:
        r["module"]["place"] = places.get(r["module"]["number"], r["module"]["number"])
    return out


def streak(user):
    """Days in a row with the day done. Today not done yet keeps yesterday's streak alive, and one missed
    day a week is covered by the streak saver."""
    dates = {timezone.localtime(t).date() for t in
             DailyProgress.objects.filter(user=user, posted_at__isnull=False).values_list("posted_at", flat=True)}
    today = timezone.localdate()
    day = today if today in dates else today - datetime.timedelta(days=1)
    count = 0
    saved_weeks = set()
    while True:
        if day in dates:
            count += 1
        else:
            week = day.isocalendar()[:2]
            if count and week not in saved_weeks and (day - datetime.timedelta(days=1)) in dates:
                saved_weeks.add(week)  # the streak saver covers this one missed day
            else:
                break
        day -= datetime.timedelta(days=1)
    return {"count": count, "today": today in dates, "saver_used": today.isocalendar()[:2] in saved_weeks}


def habit(user, rows):
    """Badges, proof of work and the last 7 days, to make the daily habit visible."""
    done_days = sum(1 for r in rows if r["status"] == "done")
    posted = DailyTaskProgress.objects.filter(user=user, posted_at__isnull=False)
    by_day = {r["day"]: r for r in rows}
    kinds = {"posts": 0, "messages": 0, "texts": 0}
    for tp in posted:
        task = next((t for t in by_day.get(tp.day, {}).get("tasks", []) if t["n"] == tp.task), None)
        if not task:
            continue
        if task["make"] in ("poster", "video"):
            kinds["posts"] += 1
        elif task["make"] == "message" or task["channel"] == "whatsapp":
            kinds["messages"] += 1
        elif task["make"] == "text":
            kinds["texts"] += 1
    since = timezone.now() - datetime.timedelta(days=7)
    week_days = list(DailyProgress.objects.filter(user=user, posted_at__gte=since).values_list("day", flat=True))
    results = list(WeekResult.objects.filter(user=user).order_by("-week_start")[:5])
    return {
        "badges": [{"days": b, "reached": done_days >= b} for b in BADGES],
        "proof": {**kinds, "enquiries": sum(r.enquiries or 0 for r in results), "orders": sum(r.sales or 0 for r in results)},
        "week": {"days": len(week_days), "tasks": posted.filter(posted_at__gte=since).count(),
                 "minutes": sum(by_day[d]["minutes"] for d in week_days if d in by_day)},
    }


def syllabus(rows):
    """The owner's syllabus: modules in their order, each with its topics and how far they are."""
    mods = []
    for r in rows:
        if r["review"]:
            continue
        m = next((x for x in mods if x["number"] == r["module"]["number"]), None)
        if m is None:
            m = {**r["module"], "topics": []}
            mods.append(m)
        m["topics"].append({"day": r["day"], "title": r["title"], "status": r["status"]})
    for m in mods:
        m["done"] = sum(1 for t in m["topics"] if t["status"] == "done")
        m["total"] = len(m["topics"])
    return mods


def payload(user):
    biz = require_member(user)
    rows = day_rows(user, biz)
    current = next((r for r in rows if r["status"] in ("open", "tomorrow")), None)
    growth = has_tier(user, "growth")
    limit = plan_days(user, len(rows))
    first = rows[:limit]
    return {
        "goal": goal_payload(user, biz),
        "tier": tier(user),
        "growth": growth,
        "level": owner_level(biz),
        "plan_days": limit,
        "total": len(rows),
        "done_count": sum(1 for r in rows if r["status"] == "done"),
        "current": current,
        "upgrade": bool(first) and all(r["status"] == "done" for r in first) and not growth and limit < len(rows),
        "trial": trial_state(user),
        "paid": has_plan(user),
        "all_done": bool(rows) and all(r["status"] == "done" for r in rows),
        "streak": streak(user),
        "habit": habit(user, rows),
        "syllabus": syllabus(rows),
        "days": rows,
    }


def _open_day(user, n):
    rows = day_rows(user)
    row = next((r for r in rows if r["day"] == n), None)
    if row is None:
        raise AppError("not_found", "Day not found.", status_code=404)
    if row["plan_locked"]:
        raise AppError("plan_required", "This day is part of the Growth plan.", status_code=402, min_tier="growth")
    if row["status"] not in ("open", "done"):
        raise AppError("day_locked", "Finish the earlier days first.", status_code=409)
    return row


def _topic(user, biz, n):
    days, level = path_topics(user, biz)
    topic = next((t for d, t in days if d == n), None)
    if topic is None:
        raise AppError("not_found", "Day not found.", status_code=404)
    return topic, level


def _open_task(user, n, t):
    _open_day(user, n)
    topic, level = _topic(user, user.business, n)
    task = next((x for x in paths.tasks_for(topic, level) if x.order == t), None)
    if task is None:
        raise AppError("not_found", "Task not found.", status_code=404)
    p = DailyProgress.objects.filter(user=user, day=n).first()
    if p is None or not p.learned_at:
        raise AppError("learn_first", "Watch today's lesson first.", status_code=409)
    return task, topic, level


def _templates(task, biz, product=""):
    """The task's words with the owner's details filled in. A product they typed replaces [best]."""
    out = {}
    for field in ("headline", "cta", "caption"):
        values = tr(task, field)
        if product:
            values = {lang: values[lang].replace("[best]", product) for lang in LANGS}
        out[field] = fill_tr(values, biz)
    return out


def detail(user, n):
    biz = require_member(user)
    rows = day_rows(user, biz)
    idx = next((i for i, r in enumerate(rows) if r["day"] == n), None)
    if idx is None:
        raise AppError("not_found", "Day not found.", status_code=404)
    topic, level = _topic(user, biz, n)
    p = DailyProgress.objects.filter(user=user, day=n).first()
    tprog = {t.task: t for t in DailyTaskProgress.objects.filter(user=user, day=n)}
    nxt = rows[idx + 1] if idx + 1 < len(rows) else None
    tasks = []
    for t in paths.tasks_for(topic, level):
        tp = tprog.get(t.order)
        tasks.append({"n": t.order, "make": t.make, "layout": t.layout, "channel": t.channel, "ai_kind": t.ai_kind,
                      "minutes": t.minutes, "words": _templates(t, biz), "stage": _task_stage(tp),
                      "made": (tp.made or None) if tp and tp.made_at else None})
    return {
        **rows[idx],
        "idea": fill_tr(tr(topic, "idea"), biz),
        "points": {lang: [fill(x, biz, lang) for x in items] for lang, items in tr_lines(topic, "points").items()},
        "video_url": tr(topic, "video_url"),
        "learn_minutes": topic.learn_minutes,
        "check": {"question": tr(topic, "check_question"), "options": tr_lines(topic, "check_options"), "answer": topic.check_answer}
                 if topic.check_question_en else None,
        "learned": bool(p and p.learned_at),
        "check_correct": p.check_correct if p else None,
        "task_list": tasks,
        "next": {k: nxt[k] for k in ("day", "title", "status", "plan_locked")} if nxt else None,
        "plan_days": plan_days(user, len(rows)),
        "total": len(rows),
        "streak": streak(user),
        "shop": (biz.shop_name or "").strip(),
    }


@api_view(["GET"])
def daily(request):
    return Response(payload(request.user))


@api_view(["POST"])
def daily_goal(request):
    biz = require_member(request.user)
    key = str(request.data.get("key") or "")
    options = {g["key"]: g for g in goal_options(request.user, biz)}
    if key not in options:
        raise AppError("bad_goal", "Pick one of the goals.")
    try:
        target = int(request.data.get("target") or options[key]["target"])
    except (TypeError, ValueError):
        target = options[key]["target"]
    DailyGoal.objects.update_or_create(user=request.user, defaults={"key": key, "target": max(1, min(target, 100000))})
    track("goal_set", request.user, goal=key)
    from .models import DailyReminder
    DailyReminder.objects.get_or_create(user=request.user)  # on at 9 am by default; the owner can change it
    return Response(payload(request.user))


@api_view(["GET"])
def daily_goals(request):
    biz = require_member(request.user)
    return Response({"goals": goal_options(request.user, biz), "goal": goal_payload(request.user, biz),
                     "plan_days": plan_days(request.user, len(paths.get(request.user, biz).topics))})


@api_view(["GET"])
def daily_day(request, n):
    return Response(detail(request.user, n))


@api_view(["POST"])
def daily_learned(request, n):
    """Learn is done: the video and points watched, and the knowledge check answered (right or wrong, it teaches)."""
    _open_day(request.user, n)
    p, _ = DailyProgress.objects.get_or_create(user=request.user, day=n)
    if not p.learned_at:
        topic, _ = _topic(request.user, request.user.business, n)
        answer = request.data.get("answer")
        if isinstance(answer, int) and topic.check_question_en:
            p.check_correct = answer == topic.check_answer
        p.learned_at = timezone.now()
        p.save(update_fields=["learned_at", "check_correct"])
        track("daily_learned", request.user, day=n)
    return Response(detail(request.user, n))


@api_view(["POST"])
def task_words(request, n, t):
    """Options for the task's words. Posters and videos: the phone draws them. Text tasks: AI writes the text."""
    from apps.coach import limits, llm
    user = request.user
    task, topic, _ = _open_task(user, n, t)
    biz = user.business
    q = limits.quota(user, "daily")
    if q["left"] <= 0:
        raise AppError("limit_reached", "You have used today's AI drafts. They reset at midnight.", status_code=429, quota=q)
    product = (request.data.get("product") or "").strip()[:80]
    offer = (request.data.get("offer") or "").strip()[:60]
    lang = request.data.get("language") if request.data.get("language") in LANGS else user.language
    if task.make == "numbers":
        raise AppError("no_words", "This task has no words to write.")
    if task.make == "text":
        about = " ".join(x for x in (product, offer) if x)
        try:
            items = llm.generate(user, task.ai_kind, about, lang, feature="daily")
        except Exception:  # noqa: BLE001
            items = []
        options = [{"headline": str(i.get("label", ""))[:60], "cta": "", "caption": str(i.get("text", ""))[:2000]} for i in items][:3]
        if not options:
            raise AppError("ai_unavailable", "The AI helper is busy. Please try again.", status_code=503)
    else:
        base = _templates(task, biz, product)
        fallback = {k: v[lang] for k, v in base.items()}
        if offer and task.layout == "offer":
            fallback["caption"] = f"{fallback['caption']} {offer}"
        try:
            options = llm.daily_words(user, tr(topic, "title")["en"], task.make, product or fill("[best]", biz, "en"), offer, lang, fallback)
        except Exception:  # noqa: BLE001
            options = [fallback] * 3
    track("ai_generate", user, kind="daily")
    return Response({"options": options, "quota": limits.quota(user, "daily")})


def _monday():
    today = timezone.localdate()
    return today - datetime.timedelta(days=today.weekday())


def _number(v):
    try:
        return max(0, min(int(v), 100000))
    except (TypeError, ValueError):
        return None


@api_view(["POST"])
def task_made(request, n, t):
    task, _, _ = _open_task(request.user, n, t)
    data = request.data or {}
    tp, _ = DailyTaskProgress.objects.get_or_create(user=request.user, day=n, task=t)
    if task.make == "numbers":
        enquiries, orders = _number(data.get("enquiries")), _number(data.get("orders"))
        if enquiries is None or orders is None:
            raise AppError("numbers_required", "Type both numbers (0 is fine).")
        # Optional, for the results tracker: repeat buyers, old customers back, sales in rupees.
        extra = {k: _number(data.get(k)) for k in ("repeat_customers", "reactivated")}
        rev = data.get("revenue")
        try:
            extra["revenue"] = max(0, min(int(rev), 100_000_000)) if rev not in (None, "") else None
        except (TypeError, ValueError):
            extra["revenue"] = None
        WeekResult.objects.update_or_create(user=request.user, week_start=_monday(),
                                            defaults={"enquiries": enquiries, "sales": orders, **extra})
        tp.made = {"kind": "numbers", "headline": "", "cta": "", "caption": "", "enquiries": enquiries, "orders": orders,
                   **{k: v for k, v in extra.items() if v is not None}}
    else:
        tp.made = {"kind": task.make, **{k: str(data.get(k) or "")[:2000 if k == "caption" else 60] for k in ("headline", "cta", "caption")}}
    tp.made_at = tp.made_at or timezone.now()
    tp.save(update_fields=["made", "made_at"])
    track("content_saved", request.user, source=f"daily:{n}:{t}")
    return Response(detail(request.user, n))


@api_view(["POST"])
def task_posted(request, n, t):
    _, topic, level = _open_task(request.user, n, t)
    tp = DailyTaskProgress.objects.filter(user=request.user, day=n, task=t).first()
    if tp is None or not tp.made_at:
        raise AppError("make_first", "Make this task's post first.", status_code=409)
    if not tp.posted_at:
        tp.posted_at = timezone.now()
        tp.save(update_fields=["posted_at"])
        track("daily_task_posted", request.user, day=n, task=t)
    # The day is done when every task is ticked.
    orders = {x.order for x in paths.tasks_for(topic, level)}
    posted = set(DailyTaskProgress.objects.filter(user=request.user, day=n, posted_at__isnull=False).values_list("task", flat=True))
    p = DailyProgress.objects.get(user=request.user, day=n)
    just = orders <= posted and not p.posted_at
    if just:
        p.posted_at = timezone.now()
        p.save(update_fields=["posted_at"])
        track("daily_posted", request.user, day=n)
    return Response({**detail(request.user, n), "just_done": just})


def reminder_payload(user):
    from .models import DailyReminder
    r = DailyReminder.objects.filter(user=user).first()
    return {"enabled": bool(r and r.enabled), "time": (r.time if r else datetime.time(9, 0)).strftime("%H:%M"),
            "evening": r.evening if r else True, "set": r is not None}


@api_view(["GET", "PATCH"])
def daily_reminder(request):
    """The owner's daily reminder: on or off, the time (HH:MM, local) and the evening nudge."""
    from .models import DailyReminder
    require_member(request.user)
    if request.method == "PATCH":
        r, _ = DailyReminder.objects.get_or_create(user=request.user)
        data = request.data or {}
        if "enabled" in data:
            r.enabled = bool(data["enabled"])
        if "evening" in data:
            r.evening = bool(data["evening"])
        if "time" in data:
            try:
                r.time = datetime.datetime.strptime(str(data["time"])[:5], "%H:%M").time()
            except ValueError:
                raise AppError("bad_time", "Pick a time.") from None
        r.save()
        track("reminder_set", request.user, enabled=r.enabled, time=r.time.strftime("%H:%M"))
    return Response(reminder_payload(request.user))


@api_view(["GET", "POST"])
def week_numbers(request):
    """This week's numbers from the Today card: enquiries and orders (repeat customers, old customers back
    and sales in rupees optional). The same week result the Day 7 numbers task fills."""
    week = _monday()
    if request.method == "POST":
        data = request.data or {}
        enquiries, orders = _number(data.get("enquiries")), _number(data.get("orders"))
        if enquiries is None or orders is None:
            raise AppError("numbers_required", "Type both numbers (0 is fine).")
        extra = {k: _number(data.get(k)) for k in ("repeat_customers", "reactivated")}
        rev = data.get("revenue")
        try:
            extra["revenue"] = max(0, min(int(rev), 100_000_000)) if rev not in (None, "") else None
        except (TypeError, ValueError):
            extra["revenue"] = None
        WeekResult.objects.update_or_create(user=request.user, week_start=week,
                                            defaults={"enquiries": enquiries, "sales": orders, **extra})
        track("week_numbers_saved", request.user, source="today")
    r = WeekResult.objects.filter(user=request.user, week_start=week).first()
    return Response({"week_start": week, "numbers": {"enquiries": r.enquiries, "orders": r.sales} if r and r.enquiries is not None else None})
