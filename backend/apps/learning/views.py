import datetime

from django.utils import timezone
from rest_framework.decorators import api_view
from rest_framework.response import Response

from apps.billing.access import challenge_unlocked, has_tier, paywall_due, tier
from apps.core.api import AppError
from apps.core.i18n import tr, tr_lines
from apps.core.models import SiteConfig, track
from apps.growth import scoring
from apps.growth.views import checkin_due, lesson_rows, require_interview, score_payload

from . import activity
from .models import ChallengeDay, ChallengeDayDone, ChallengeRun, ContentItem, Lesson, LessonProgress, Week


@api_view(["GET"])
def learn(request):
    biz = require_interview(request.user)
    seg = biz.segment
    return Response({
        "weeks": [{"number": w.number, "title": tr(w, "title"), "goal": tr(w, "goal")} for w in Week.objects.filter(segment=seg)],
        "lessons": lesson_rows(request.user, seg),
        "tier": tier(request.user),
    })


def _lesson(user, slug):
    biz = require_interview(user)
    les = Lesson.objects.filter(segment=biz.segment, slug=slug, published=True).first()
    if les is None:
        raise AppError("not_found", "Lesson not found.", status_code=404)
    return les


@api_view(["GET"])
def lesson_detail(request, slug):
    les = _lesson(request.user, slug)
    if not has_tier(request.user, les.min_tier):
        raise AppError("plan_required", "This lesson is part of a paid plan.", status_code=402, min_tier=les.min_tier)
    prog = LessonProgress.objects.filter(user=request.user, lesson=les).first()
    siblings = list(Lesson.objects.filter(segment=les.segment, published=True).values_list("slug", flat=True))
    idx = siblings.index(les.slug)
    return Response({
        "slug": les.slug, "order": les.order, "minutes": les.minutes, "title": tr(les, "title"),
        "why": tr(les, "why"), "idea": tr(les, "idea"), "points": tr_lines(les, "points"),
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
    if not has_tier(request.user, les.min_tier):
        raise AppError("plan_required", "This lesson is part of a paid plan.", status_code=402)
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


# --- 7-day challenge ----------------------------------------------------------

def _day_states(user, run, days):
    cfg = SiteConfig.get()
    done = {d.day: d for d in run.days_done.all()} if run else {}
    today = timezone.localdate()
    states = []
    prev_done_date = None
    for d in days:
        item = {"day": d.day, "title": tr(d, "title"), "minutes": d.minutes}
        if d.day in done:
            item["status"] = "done"
            prev_done_date = timezone.localtime(done[d.day].done_at).date()
        elif run is None:
            item["status"] = "locked"
        elif d.day == 1 or (d.day - 1) in done:
            if cfg.challenge_daily_unlock and prev_done_date and prev_done_date >= today:
                item["status"] = "tomorrow"
            else:
                item["status"] = "open"
        else:
            item["status"] = "locked"
        states.append(item)
    return states


def challenge_payload(user):
    biz = require_interview(user)
    days = list(ChallengeDay.objects.filter(segment=biz.segment))
    run = getattr(user, "challenge", None)
    states = _day_states(user, run, days)
    done_count = sum(1 for s in states if s["status"] == "done")
    current = next((s for s in states if s["status"] in ("open", "tomorrow")), None)
    return {
        "unlocked": challenge_unlocked(user),
        "started": run is not None,
        "completed": bool(run and run.completed_at),
        "done_count": done_count,
        "total": len(days),
        "current": current,
        "days": states,
        "paywall_due": paywall_due(user),
        "arm": user.arm,
    }


@api_view(["GET"])
def challenge(request):
    return Response(challenge_payload(request.user))


@api_view(["POST"])
def challenge_start(request):
    if not challenge_unlocked(request.user):
        raise AppError("plan_required", "Unlock the 7-day challenge to start.", status_code=402)
    run, created = ChallengeRun.objects.get_or_create(user=request.user)
    if created:
        track("challenge_started", request.user)
    return Response(challenge_payload(request.user))


@api_view(["GET"])
def challenge_day(request, day):
    biz = require_interview(request.user)
    d = ChallengeDay.objects.filter(segment=biz.segment, day=day).first()
    if d is None:
        raise AppError("not_found", "Day not found.", status_code=404)
    payload = challenge_payload(request.user)
    state = next(s for s in payload["days"] if s["day"] == day)
    run = getattr(request.user, "challenge", None)
    done = run.days_done.filter(day=day).first() if run else None
    return Response({
        "day": d.day, "minutes": d.minutes, "title": tr(d, "title"), "why": tr(d, "why"),
        "steps": tr_lines(d, "steps"), "ai_kind": d.ai_kind, "ai_label": tr(d, "ai_label"), "result": tr(d, "result"),
        "status": state["status"], "note": done.note if done else "", "unlocked": payload["unlocked"],
        "total": payload["total"],
    })


@api_view(["POST"])
def challenge_day_done(request, day):
    if not challenge_unlocked(request.user):
        raise AppError("plan_required", "Unlock the 7-day challenge first.", status_code=402)
    run = getattr(request.user, "challenge", None) or ChallengeRun.objects.create(user=request.user)
    payload = challenge_payload(request.user)
    state = next((s for s in payload["days"] if s["day"] == day), None)
    if state is None or state["status"] not in ("open", "done"):
        raise AppError("day_locked", "Finish the earlier days first.", status_code=409)
    ChallengeDayDone.objects.get_or_create(run=run, day=day, defaults={"note": (request.data.get("note") or "")[:300]})
    track("challenge_day_completed", request.user, day=day)
    if run.days_done.count() >= payload["total"] and not run.completed_at:
        run.completed_at = timezone.now()
        run.save(update_fields=["completed_at"])
        track("challenge_completed", request.user)
    return Response(challenge_payload(request.user))


# --- Content plan -------------------------------------------------------------

def _content_row(c):
    return {"id": c.id, "kind": c.kind, "label": c.label, "text": c.text, "source": c.source,
            "planned_for": c.planned_for, "done": c.done, "created_at": c.created_at}


@api_view(["GET", "POST"])
def content(request):
    if request.method == "POST":
        items = request.data.get("items") or []
        kind = request.data.get("kind") or "posts"
        source = (request.data.get("source") or "studio")[:60]
        kinds = dict(ContentItem.KIND_CHOICES)
        if kind not in kinds:
            raise AppError("bad_kind", "Unknown content type.")
        start = timezone.localdate()
        created = []
        for i, it in enumerate(items[:10]):
            text = str(it.get("text", "")).strip()
            if text:
                created.append(ContentItem.objects.create(
                    user=request.user, kind=kind, label=str(it.get("label", ""))[:60], text=text[:4000], source=source,
                    planned_for=start + datetime.timedelta(days=i * 2) if kind in ("posts", "caption") else None))
        track("content_saved", request.user, kind=kind, count=len(created))
        return Response({"items": [_content_row(c) for c in created]}, status=201)
    return Response({"items": [_content_row(c) for c in request.user.content_items.all()[:100]]})


@api_view(["PATCH", "DELETE"])
def content_item(request, pk):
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
        item.planned_for = request.data["planned_for"] or None
    item.save()
    return Response(_content_row(item))


# --- Home -------------------------------------------------------------------

@api_view(["GET"])
def home(request):
    user = request.user
    biz = require_interview(user)
    ch = challenge_payload(user)
    lessons = lesson_rows(user, biz.segment)
    next_lesson = next((l for l in lessons if not l["completed"] and not l["locked"]), None)
    score = score_payload(biz)
    focus = scoring.focus_items(biz, score["areas"] if score else {}, limit=1)

    if ch["unlocked"] and not ch["started"]:
        today = {"kind": "start_challenge"}
    elif ch["unlocked"] and ch["current"] and ch["current"]["status"] == "open":
        today = {"kind": "challenge_day", "day": ch["current"]["day"], "title": ch["current"]["title"]}
    elif next_lesson:
        today = {"kind": "lesson", "slug": next_lesson["slug"], "title": next_lesson["title"], "minutes": next_lesson["minutes"]}
    else:
        today = {"kind": "focus", "focus": focus[0] if focus else None}

    pending_content = user.content_items.filter(done=False).count()
    return Response({
        "streak": activity.streak(user),
        "weeks_available": activity.weeks_available(user),
        "name": user.first_name,
        "tier": tier(user),
        "arm": user.arm,
        "today": today,
        "challenge": ch,
        "next_lesson": next_lesson,
        "lessons_done": sum(1 for l in lessons if l["completed"]),
        "lessons_total": len(lessons),
        "score": score,
        "checkin_due": checkin_due(biz),
        "focus": focus[0] if focus else None,
        "pending_content": pending_content,
    })


@api_view(["GET"])
def weekly_report(request):
    require_interview(request.user)
    available = activity.weeks_available(request.user)
    try:
        number = int(request.GET.get("week") or available)
    except ValueError:
        number = available
    number = max(1, min(number, available))
    track("weekly_report_viewed", request.user, week=number)
    return Response(activity.weekly_report(request.user, number))
