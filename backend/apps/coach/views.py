import json
import logging

from django.http import JsonResponse, StreamingHttpResponse
from django.middleware.csrf import CsrfViewMiddleware
from django.views.decorators.http import require_POST
from rest_framework.decorators import api_view
from rest_framework.response import Response

from apps.billing import allowance
from apps.core.api import AppError
from apps.core.models import track
from apps.growth.views import require_plan

from . import limits, llm
from .models import Message
from .tasks import refresh_memory

log = logging.getLogger("growthpilot")
MEMORY_EVERY = 4


@api_view(["GET", "DELETE"])
def coach(request):
    require_plan(request.user)
    if request.method == "DELETE":
        request.user.coach_messages.all().delete()
        return Response({"cleared": True})
    msgs = list(request.user.coach_messages.order_by("-created_at")[:60])[::-1]
    return Response({
        "messages": [{"id": m.id, "role": m.role, "content": m.content, "created_at": m.created_at} for m in msgs],
        "quota": limits.quota(request.user, "coach"),
    })


def _sse(event, data):
    return f"event: {event}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"


def _csrf_ok(request):
    check = CsrfViewMiddleware(lambda r: None)
    check.process_request(request)
    return check.process_view(request, None, (), {}) is None


@require_POST
def send(request):
    """Streams the coach reply as server-sent events: delta*, then done (or error)."""
    user = request.user
    if not user.is_authenticated:
        return JsonResponse({"error": {"code": "not_authenticated", "message": "Please sign in."}}, status=403)
    if not _csrf_ok(request):
        return JsonResponse({"error": {"code": "csrf", "message": "Please refresh the page."}}, status=403)
    try:
        require_plan(user)
        text = (json.loads(request.body or "{}").get("message") or "").strip()[:2000]
    except AppError as exc:
        return JsonResponse({"error": {"code": exc.code, "message": str(exc.detail)}}, status=exc.status_code)
    except json.JSONDecodeError:
        text = ""
    if not text:
        return JsonResponse({"error": {"code": "empty", "message": "Type a question first."}}, status=400)
    q = limits.quota(user, "coach")
    if q["left"] <= 0:
        return JsonResponse({"error": {"code": "limit_reached", "message": "You have used today's coach messages.", "quota": q}}, status=429)

    Message.objects.create(user=user, role="user", content=text)
    history = [{"role": m.role, "content": m.content}
               for m in user.coach_messages.order_by("-created_at")[: llm.HISTORY_TURNS]][::-1]
    track("coach_message", user)

    def stream():
        parts = []
        try:
            for chunk in llm.coach_stream(user, history, user.language):
                parts.append(chunk)
                yield _sse("delta", {"text": chunk})
        except Exception:  # noqa: BLE001 - show a friendly error, keep the owner's message
            log.exception("coach stream failed")
            yield _sse("error", {"code": "coach_unavailable", "message": "The coach is busy. Please try again in a minute."})
            return
        reply = "".join(parts).strip()
        msg = Message.objects.create(user=user, role="assistant", content=reply)
        if user.coach_messages.count() % MEMORY_EVERY == 0:
            refresh_memory.delay(user.id)
        yield _sse("done", {"id": msg.id, "quota": limits.quota(user, "coach")})

    resp = StreamingHttpResponse(stream(), content_type="text/event-stream")
    resp["Cache-Control"] = "no-cache"
    resp["X-Accel-Buffering"] = "no"
    return resp


@api_view(["POST"])
def generate(request):
    user = request.user
    require_plan(user)
    kind = request.data.get("kind")
    topic = (request.data.get("topic") or "").strip()[:200]
    from .prompts import GENERATE_TASKS
    if kind not in GENERATE_TASKS:
        raise AppError("bad_kind", "Unknown tool.")
    q = limits.quota(user, "generate")
    if q["left"] <= 0:
        raise AppError("limit_reached", "You have used today's AI drafts. They reset at midnight.", status_code=429, quota=q)
    allowance.check(user, "creative")
    try:
        items = llm.generate(user, kind, topic, request.data.get("language") or user.language)
    except Exception as exc:  # noqa: BLE001
        log.exception("generate failed")
        raise AppError("ai_unavailable", "The AI helper is busy. Please try again.", status_code=503) from exc
    allowance.spend(user, "creative", kind)
    track("ai_generate", user, kind=kind)
    return Response({"items": items, "quota": limits.quota(user, "generate"), "usage": allowance.usage_json(user)})


@api_view(["POST"])
def photo(request):
    """One product photo -> a week of marketing. The photo is read by the AI and not stored."""
    user = request.user
    require_plan(user)
    data_url = str(request.data.get("image") or "")
    head, _, b64 = data_url.partition(",")
    media_type = head.removeprefix("data:").removesuffix(";base64")
    if media_type not in llm.PHOTO_TYPES or not b64:
        raise AppError("bad_photo", "Please choose a JPG, PNG or WEBP photo.")
    if len(b64) * 3 // 4 > 3_000_000:
        raise AppError("photo_too_big", "This photo is too big. Please choose a smaller one.")
    q = limits.quota(user, "generate")
    if q["left"] <= 0:
        raise AppError("limit_reached", "You have used today's AI drafts. They reset at midnight.", status_code=429, quota=q)
    allowance.check(user, "creative")
    note = (request.data.get("note") or "").strip()[:120]
    try:
        items = llm.photo_week(user, b64, media_type, note, request.data.get("language") or user.language)
    except Exception as exc:  # noqa: BLE001
        log.exception("photo_week failed")
        raise AppError("ai_unavailable", "The AI helper is busy. Please try again.", status_code=503) from exc
    allowance.spend(user, "creative", "photo")
    track("ai_generate", user, kind="photo")
    return Response({"items": items, "quota": limits.quota(user, "generate"), "usage": allowance.usage_json(user)})


def _generate_quota(user):
    q = limits.quota(user, "generate")
    if q["left"] <= 0:
        raise AppError("limit_reached", "You have used today's AI drafts. They reset at midnight.", status_code=429, quota=q)


@api_view(["POST"])
def posters(request):
    """Words for 3 posters. The phone draws them, so text in Tamil and Hindi is always correct."""
    user = request.user
    require_plan(user)
    _generate_quota(user)
    allowance.check(user, "creative")
    product = (request.data.get("product") or "").strip()[:80]
    offer = (request.data.get("offer") or "").strip()[:60]
    try:
        items = llm.posters(user, product, offer, request.data.get("language") or user.language)
    except Exception as exc:  # noqa: BLE001
        log.exception("posters failed")
        raise AppError("ai_unavailable", "The AI helper is busy. Please try again.", status_code=503) from exc
    allowance.spend(user, "creative", "posters")
    track("ai_generate", user, kind="posters")
    return Response({"posters": items, "quota": limits.quota(user, "generate"), "usage": allowance.usage_json(user)})


@api_view(["POST"])
def pack(request):
    """A festival campaign pack for a festival from the calendar."""
    from apps.core.i18n import pick, tr
    from apps.learning.models import Festival
    from apps.learning.weekly import short_date
    user = request.user
    require_plan(user)
    fest = Festival.objects.filter(pk=request.data.get("festival")).first()
    if fest is None:
        raise AppError("not_found", "Festival not found.", status_code=404)
    _generate_quota(user)
    allowance.check(user, "creative")
    lang = request.data.get("language") or user.language
    product = (request.data.get("product") or "").strip()[:80]
    offer = (request.data.get("offer") or "").strip()[:60]
    goal = (request.data.get("goal") or "more orders").strip()[:40]
    try:
        items = llm.festival_pack(user, pick(tr(fest, "name"), lang), pick(short_date(fest.date), lang), goal, product, offer, lang)
    except Exception as exc:  # noqa: BLE001
        log.exception("pack failed")
        raise AppError("ai_unavailable", "The AI helper is busy. Please try again.", status_code=503) from exc
    allowance.spend(user, "creative", "pack")
    track("ai_generate", user, kind="pack")
    return Response({"items": items, "quota": limits.quota(user, "generate"), "usage": allowance.usage_json(user)})


@api_view(["GET"])
def quotas(request):
    require_plan(request.user)
    return Response({"coach": limits.quota(request.user, "coach"), "generate": limits.quota(request.user, "generate")})


# --- AI poster backgrounds ---------------------------------------------------------

@api_view(["GET", "POST"])
def backgrounds(request):
    """GET: the styles and what is left this month. POST {style}: start one background (it counts at once;
    a failed one is given back). The phone polls GET ai/backgrounds/<id> until it is done."""
    from apps.billing.access import has_tier
    from . import images
    from .tasks import make_background
    user = request.user
    require_plan(user)
    if request.method == "GET":
        return Response({"styles": list(images.STYLES), "quota": images.quota(user)})
    if not has_tier(user, "growth"):
        raise AppError("plan_required", "AI backgrounds are part of the Growth plan.", status_code=402, min_tier="growth")
    style = request.data.get("style")
    if style not in images.STYLES:
        raise AppError("bad_style", "Please pick a background style.")
    q = images.quota(user)
    if q["left"] <= 0:
        raise AppError("images_used", "You have used this month's AI backgrounds. Colour layouts are always free.",
                       status_code=429, quota=q)
    job = images.start(user, style)
    track("ai_background", user, style=style)
    make_background.delay(job.pk)
    job.refresh_from_db()
    return Response(images.job_row(job) | {"quota": images.quota(user)}, status=201)


@api_view(["GET"])
def background(request, pk):
    from . import images
    from .models import ImageJob
    job = ImageJob.objects.filter(pk=pk, user=request.user).first()
    if job is None:
        raise AppError("not_found", "Not found.", status_code=404)
    return Response(images.job_row(job) | {"quota": images.quota(request.user)})
