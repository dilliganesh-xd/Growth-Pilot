import datetime

from django.utils import timezone
from rest_framework.decorators import api_view
from rest_framework.response import Response

from apps.billing.access import challenge_unlocked, has_tier, tier
from apps.core.api import AppError
from apps.core.i18n import tr, tr_lines
from apps.core.models import SiteConfig, track
from apps.growth import scoring
from apps.growth.scoring import owner_level
from apps.growth.views import checkin_due, lesson_rows, require_plan, score_payload

from . import activity, calendar, campaign, missions
from .models import ChallengeDay, ChallengeDayDone, ChallengeRun, ContentItem, Lesson, LessonProgress, Week


@api_view(["GET"])
def learn(request):
    """The lesson library: every lesson, with the day it opens on in the path."""
    biz = require_plan(request.user)
    seg = biz.segment
    return Response({
        "weeks": [{"number": w.number, "title": tr(w, "title"), "goal": tr(w, "goal")} for w in Week.objects.filter(segment=seg)],
        "lessons": lesson_rows(request.user, seg),
        "tier": tier(request.user),
    })


def _lesson(user, slug):
    """A lesson the owner may open: on their plan, and its day in the path has been reached."""
    biz = require_plan(user)
    les = Lesson.objects.filter(segment=biz.segment, slug=slug, published=True).first()
    if les is None:
        raise AppError("not_found", "Lesson not found.", status_code=404)
    state, day = lesson_access(user, les)
    if state == "plan":
        raise AppError("plan_required", "This lesson is part of a paid plan.", status_code=402, min_tier=les.min_tier)
    if state == "day":
        raise AppError("lesson_not_open", f"This lesson opens on Day {day}.", status_code=409, day=day)
    return les


@api_view(["GET"])
def lesson_detail(request, slug):
    les = _lesson(request.user, slug)
    prog = LessonProgress.objects.filter(user=request.user, lesson=les).first()
    siblings = list(Lesson.objects.filter(segment=les.segment, published=True).values_list("slug", flat=True))
    idx = siblings.index(les.slug)
    day = les.days.order_by("day").first()
    return Response({
        "slug": les.slug, "order": les.order, "minutes": les.minutes, "title": tr(les, "title"),
        "day": day.day if day else None,
        "why": tr(les, "why"), "idea": tr(les, "idea"), "points": tr_lines(les, "points"),
        "image": les.image.url if les.image else "", "image_alt": tr(les, "image_alt"), "video_url": les.video_url,
        "examples": [{"tag": tr(e, "tag"), "text": tr(e, "text")} for e in les.examples.all()],
        "try_prompt": tr(les, "try_prompt"),
        "try_choices": {k: [c.strip() for c in v.split(",") if c.strip()] for k, v in tr(les, "try_choices").items()},
        "quiz": [{"text": tr(q, "text"), "correct": q.correct, "explanation": tr(q, "explanation")} for q in les.quiz.all()],
        "ai_kind": les.ai_kind, "use_prompt": tr(les, "use_prompt"), "use_input_label": tr(les, "use_input_label"),
        "use_input_placeholder": tr(les, "use_input_placeholder"), "save_text": tr(les, "save_text"),
        "progress": {"step": prog.step if prog else 0, "completed": bool(prog and prog.completed_at)},
        "next_slug": siblings[idx + 1] if idx + 1 < len(siblings) else None,
    })


@api_view(["POST"])
def lesson_progress(request, slug):
    les = _lesson(request.user, slug)
    prog, _ = LessonProgress.objects.get_or_create(user=request.user, lesson=les)
    step = int(request.data.get("step", prog.step))
    prog.step = max(prog.step, min(step, 4))
    if "quiz_correct" in request.data:
        prog.quiz_correct = int(request.data["quiz_correct"])
    if request.data.get("complete") and not prog.completed_at:
        prog.completed_at = timezone.now()
        track("lesson_completed", request.user, lesson=les.slug)
    prog.save()
    return Response({"step": prog.step, "completed": bool(prog.completed_at)})


# --- The path: one step a day for 4 weeks. A day = its short lesson (if any), then its task. ---
# Week 1 (days 1-7) comes with every plan; weeks 2-4 need the Growth plan.

def day_unlocked(user, week):
    return challenge_unlocked(user) if week == 1 else has_tier(user, "growth")


def lesson_minutes(les):
    """In the path a lesson is Learn, See and Try only (the day's task is the "use it" part)."""
    return max(2, les.minutes - 3)


def path_days(user, segment):
    """Every day in order with its status and lesson. Days open one after another, across weeks."""
    cfg = SiteConfig.get()
    run = getattr(user, "challenge", None)
    done = {d.day: d for d in run.days_done.all()} if run else {}
    lessons_done = set(LessonProgress.objects.filter(user=user, completed_at__isnull=False).values_list("lesson_id", flat=True))
    biz = getattr(user, "business", None)
    optional = bool(biz) and owner_level(biz) == "intermediate"
    today = timezone.localdate()
    out = []
    prev_done_date = None
    for d in ChallengeDay.objects.filter(segment=segment).select_related("lesson"):
        item = {"day": d.day, "week": d.week, "title": tr(d, "title"), "minutes": d.minutes, "lesson": None}
        if d.lesson_id:
            les = d.lesson
            item["lesson"] = {"slug": les.slug, "title": tr(les, "title"), "minutes": lesson_minutes(les),
                              "completed": les.id in lessons_done, "optional": optional}
            item["minutes"] = d.minutes + lesson_minutes(les)
        if d.day in done:
            item["status"] = "done"
            prev_done_date = timezone.localtime(done[d.day].done_at).date()
        elif d.day == 1 or (d.day - 1) in done:
            tomorrow = cfg.challenge_daily_unlock and prev_done_date and prev_done_date >= today
            item["status"] = "tomorrow" if tomorrow else "open"
        else:
            item["status"] = "locked"
        if item["status"] != "done" and not day_unlocked(user, d.week):
            item["status"] = "locked"
            item["plan_locked"] = True
        out.append(item)
    return out


def lesson_access(user, les, days=None):
    """("open" | "plan" | "day", day number). A lesson opens with its day in the path."""
    first = les.days.order_by("day").first()
    if tier(user) == "trial":
        # The 7-day free trial opens the full skilling content (infographic, step 03).
        return "open", first.day if first else None
    if not has_tier(user, les.min_tier):
        return "plan", first.day if first else None
    if first is None:
        return "open", None
    days = days if days is not None else path_days(user, les.segment)
    status = next((d["status"] for d in days if d["day"] == first.day), "locked")
    return ("open" if status in ("open", "done") else "day"), first.day


def path_payload(user):
    biz = require_plan(user)
    run = getattr(user, "challenge", None)
    days = path_days(user, biz.segment)
    weeks = [{"number": w.number, "title": tr(w, "title"), "goal": tr(w, "goal"),
              "unlocked": day_unlocked(user, w.number), "days": [d for d in days if d["week"] == w.number]}
             for w in Week.objects.filter(segment=biz.segment)]
    week1 = [d for d in days if d["week"] == 1]
    return {
        "started": run is not None,
        "done_count": sum(1 for d in days if d["status"] == "done"),
        "total": len(days),
        "current": next((d for d in days if d["status"] in ("open", "tomorrow")), None),
        "week1_done": bool(week1) and all(d["status"] == "done" for d in week1),
        "all_done": bool(days) and all(d["status"] == "done" for d in days),
        "growth": has_tier(user, "growth"),
        "weeks": weeks,
    }


@api_view(["GET"])
def learning_path(request):
    return Response(path_payload(request.user))


@api_view(["GET"])
def challenge_day(request, day):
    biz = require_plan(request.user)
    days = path_days(request.user, biz.segment)
    idx = next((i for i, d in enumerate(days) if d["day"] == day), None)
    if idx is None:
        raise AppError("not_found", "Day not found.", status_code=404)
    d = ChallengeDay.objects.get(segment=biz.segment, day=day)
    state = days[idx]
    same_week = [x["day"] for x in days if x["week"] == d.week]
    run = getattr(request.user, "challenge", None)
    done = run.days_done.filter(day=day).first() if run else None
    return Response({
        "day": d.day, "week": d.week, "minutes": state["minutes"], "title": tr(d, "title"), "why": tr(d, "why"),
        "steps": tr_lines(d, "steps"), "ai_kind": d.ai_kind, "ai_label": tr(d, "ai_label"), "result": tr(d, "result"),
        "lesson": state["lesson"],
        "status": state["status"], "note": done.note if done else "", "unlocked": day_unlocked(request.user, d.week),
        "total": len(same_week), "position": same_week.index(d.day) + 1, "total_days": len(days),
        "next_day": days[idx + 1]["day"] if idx + 1 < len(days) else None,
    })


@api_view(["POST"])
def challenge_day_done(request, day):
    biz = require_plan(request.user)
    days = path_days(request.user, biz.segment)
    state = next((d for d in days if d["day"] == day), None)
    if state is None:
        raise AppError("not_found", "Day not found.", status_code=404)
    if not day_unlocked(request.user, state["week"]):
        raise AppError("plan_required", "This task is part of a paid plan.", status_code=402)
    if state["status"] not in ("open", "done"):
        raise AppError("day_locked", "Finish the earlier days first.", status_code=409)
    if state["lesson"] and not state["lesson"]["completed"] and not state["lesson"]["optional"]:
        raise AppError("lesson_first", "Do today's short lesson first.", status_code=409, slug=state["lesson"]["slug"])
    run = getattr(request.user, "challenge", None) or ChallengeRun.objects.create(user=request.user)
    ChallengeDayDone.objects.get_or_create(run=run, day=day, defaults={"note": (request.data.get("note") or "")[:300]})
    track("challenge_day_completed" if state["week"] == 1 else "plan_task_completed", request.user, day=day)
    week1 = {d["day"] for d in days if d["week"] == 1}
    if not run.completed_at and week1 <= set(run.days_done.values_list("day", flat=True)):
        run.completed_at = timezone.now()
        run.save(update_fields=["completed_at"])
        track("challenge_completed", request.user)
    return Response(path_payload(request.user))


# --- Content plan -------------------------------------------------------------

def _content_row(c):
    return {"id": c.id, "kind": c.kind, "label": c.label, "text": c.text, "source": c.source,
            "planned_for": c.planned_for, "done": c.done, "created_at": c.created_at}


@api_view(["GET", "POST"])
def content(request):
    require_plan(request.user)
    if request.method == "POST":
        items = request.data.get("items") or []
        kind = request.data.get("kind") or "posts"
        source = (request.data.get("source") or "studio")[:60]
        kinds = dict(ContentItem.KIND_CHOICES)
        if kind not in kinds:
            raise AppError("bad_kind", "Unknown content type.")
        start = timezone.localdate()
        day = calendar.parse_day(request.data["planned_for"]) if request.data.get("planned_for") else None
        created = []
        for i, it in enumerate(items[:10]):
            text = str(it.get("text", "")).strip()
            if text:
                created.append(ContentItem.objects.create(
                    user=request.user, kind=kind, label=str(it.get("label", ""))[:60], text=text[:4000], source=source,
                    planned_for=day or (start + datetime.timedelta(days=i * 2) if kind in ("posts", "caption") else None)))
        track("content_saved", request.user, kind=kind, count=len(created))
        return Response({"items": [_content_row(c) for c in created]}, status=201)
    return Response({"items": [_content_row(c) for c in request.user.content_items.all()[:100]]})


@api_view(["PATCH", "DELETE"])
def content_item(request, pk):
    require_plan(request.user)
    item = ContentItem.objects.filter(user=request.user, pk=pk).first()
    if item is None:
        raise AppError("not_found", "Not found.", status_code=404)
    if request.method == "DELETE":
        item.delete()
        return Response({"deleted": True})
    if "done" in request.data:
        item.done = bool(request.data["done"])
    if "text" in request.data:
        item.text = str(request.data["text"])[:4000]
    if "planned_for" in request.data:
        item.planned_for = calendar.parse_day(request.data["planned_for"]) if request.data["planned_for"] else None
    item.save()
    return Response(_content_row(item))


# --- Home -------------------------------------------------------------------

@api_view(["GET"])
def home(request):
    user = request.user
    biz = require_plan(user)
    p = path_payload(user)
    lessons = lesson_rows(user, biz.segment)
    score = score_payload(biz)
    focus = scoring.focus_items(biz, score["areas"] if score else {}, limit=1)

    cur = p["current"]
    if cur and cur["status"] == "open":
        today = {"kind": "day", "day": cur["day"], "week": cur["week"], "title": cur["title"],
                 "minutes": cur["minutes"], "lesson": cur["lesson"]}
    elif cur and cur["status"] == "tomorrow":
        today = {"kind": "tomorrow", "day": cur["day"], "title": cur["title"]}
    elif p["week1_done"] and not p["growth"]:
        today = {"kind": "upgrade"}
    elif p["all_done"] and p["growth"]:
        today = {"kind": "campaign"}
    else:
        today = {"kind": "focus", "focus": focus[0] if focus else None}

    return Response({
        "streak": activity.streak(user),
        "weeks_available": activity.weeks_available(user),
        "name": user.first_name,
        "tier": tier(user),
        "level": owner_level(biz),
        "today": today,
        "campaign": home_campaign(user),
        "mission": missions.home_card(user, biz),
        "upsell": home_upsell(user),
        "images": images_left(user),
        "path": {k: p[k] for k in ("done_count", "total", "current", "week1_done", "growth")}
                | {"weeks": [{"number": w["number"], "unlocked": w["unlocked"],
                              "days": [{"day": d["day"], "status": d["status"]} for d in w["days"]]} for w in p["weeks"]]},
        "lessons_done": sum(1 for l in lessons if l["completed"]),
        "lessons_total": len(lessons),
        "score": score,
        "checkin_due": checkin_due(biz),
        "focus": focus[0] if focus else None,
        "pending_content": user.content_items.filter(done=False).count(),
    })


def home_upsell(user):
    """After the first success, monthly owners see the yearly plan once it is on offer to them."""
    from apps.billing.views import first_success, live_subscription, plans_for, scheduled_subscription
    live = live_subscription(user)
    if not live or live.plan.billing != "monthly" or scheduled_subscription(user) or not first_success(user):
        return None
    yearly = next((p for p in plans_for(user) if p.billing == "yearly" and p.tier == live.plan.tier), None)
    if yearly is None:
        return None
    return {"code": yearly.code, "price_inr": yearly.price_inr, "per_month_inr": yearly.per_month_inr,
            "save_inr": max(0, live.plan.price_inr * 12 - yearly.price_inr)}


def images_left(user):
    from apps.coach.images import quota
    return quota(user) if has_tier(user, "growth") else None


def home_campaign(user):
    """The Home card: this campaign's progress and next task, or an invitation to plan one."""
    if not campaign.available(user):
        return None
    cur = campaign.current(user)
    if cur is None:
        return {"planned": False, "festival": campaign.next_festival()}
    r = campaign.row(user, cur)
    flat = [i for w in r["weeks"] for i in w["items"]]
    nxt = next((i for w in r["weeks"] if w["number"] >= r["week_now"] for i in w["items"] if not i["done"]), None)
    nxt = nxt or next((i for i in flat if not i["done"]), None)
    return {"planned": True, "goal": r["goal"], "week_now": r["week_now"], "done": r["done_count"], "total": r["total"],
            "next": nxt, "festival": r["festival"], "end": r["end"]}


def _require_campaigns(user):
    biz = require_plan(user)
    if not campaign.available(user):
        raise AppError("plan_required", "Monthly campaigns are part of the Growth plan.", status_code=402, min_tier="growth")
    return biz


@api_view(["GET", "POST"])
def campaign_view(request):
    """GET: this campaign (Run). POST {goal}: plan one now, or change the goal before the first task is done."""
    user = request.user
    if request.method == "GET":
        return Response(campaign.payload(user, require_plan(user)))
    biz = _require_campaigns(user)
    goal = request.data.get("goal")
    if goal not in campaign.GOALS:
        raise AppError("bad_goal", "Please pick a goal.")
    cur = campaign.current(user)
    if cur is None:
        campaign.create(user, biz, goal)
        track("campaign_planned", user, goal=goal)
    elif campaign.done_count(user, cur) == 0:
        campaign.change_goal(user, biz, cur, goal)
    else:
        raise AppError("campaign_started", "This campaign has started. Choose a new goal for next month.", status_code=409)
    return Response(campaign.payload(user, biz))


@api_view(["POST"])
def campaign_done(request):
    user = request.user
    biz = _require_campaigns(user)
    cur = campaign.current(user)
    if cur is None:
        raise AppError("no_campaign", "Plan this month's campaign first.", status_code=409)
    key, done = request.data.get("key"), bool(request.data.get("done", True))
    item = campaign.toggle(user, cur, key, done)
    if item is None:
        raise AppError("not_found", "This task is not in this campaign.", status_code=404)
    if done:
        track("campaign_task_done", user, task=item["action"])
    return Response(campaign.payload(user, biz))


def _review_campaign(user):
    camp = campaign.current(user) or user.campaigns.filter(start__lte=timezone.localdate()).first()
    if camp is None:
        raise AppError("no_campaign", "Plan this month's campaign first.", status_code=409)
    return camp


@api_view(["GET", "POST"])
def campaign_review(request):
    """Improve: the numbers for these 4 weeks next to the last 4, what worked, and one tip.
    POST {orders_inr, worked: {content_id: bool}, reviewed: true} saves the owner's part."""
    user = request.user
    biz = _require_campaigns(user)
    camp = _review_campaign(user)
    if request.method == "POST":
        if "orders_inr" in request.data:
            v = request.data.get("orders_inr")
            try:
                camp.orders_inr = None if v in (None, "") else max(0, min(int(v), 100_000_000))
            except (TypeError, ValueError):
                raise AppError("bad_number", "Please type a number.") from None
        for pk, worked in (request.data.get("worked") or {}).items():
            user.content_items.filter(pk=pk).update(worked=bool(worked))
        if request.data.get("reviewed") and not camp.reviewed_at:
            camp.reviewed_at = timezone.now()
            track("campaign_reviewed", user, goal=camp.goal)
        camp.save(update_fields=["orders_inr", "reviewed_at"])
    return Response(campaign.review(user, biz, camp))


@api_view(["POST"])
def campaign_next(request):
    """Plan the next 4 weeks: same steps, shaped by this campaign's numbers. Starts when this one ends."""
    user = request.user
    biz = _require_campaigns(user)
    goal = request.data.get("goal")
    if goal not in campaign.GOALS:
        raise AppError("bad_goal", "Please pick a goal.")
    camp = campaign.plan_next(user, biz, goal)
    track("campaign_next_planned", user, goal=goal)
    return Response(campaign.payload(user, biz) | {"planned": campaign.row(user, camp)})


@api_view(["GET"])
def weekly_report(request):
    require_plan(request.user)
    available = activity.weeks_available(request.user)
    try:
        number = int(request.GET.get("week") or available)
    except ValueError:
        number = available
    number = max(1, min(number, available))
    track("weekly_report_viewed", request.user, week=number)
    return Response(activity.weekly_report(request.user, number))
