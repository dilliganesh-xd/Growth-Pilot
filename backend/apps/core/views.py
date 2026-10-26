import mimetypes

from django.conf import settings
from django.contrib.admin.views.decorators import staff_member_required
from django.http import FileResponse, Http404
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from .api import AppError
from .metrics import build_metrics
from apps.core.i18n import tr

from .models import Story, track

CLIENT_EVENTS = {"share_score", "results_step", "paywall_dismissed", "install_prompt", "lesson_step", "plan_selected"}


@api_view(["GET"])
@permission_classes([AllowAny])
def health(request):
    return Response({"ok": True})


@api_view(["POST"])
def client_event(request):
    """A small allow-list of UI events the server cannot see itself."""
    name = request.data.get("name")
    if name in CLIENT_EVENTS:
        props = request.data.get("props") or {}
        track(name, request.user, **{k: str(v)[:80] for k, v in list(props.items())[:5]})
    return Response({"ok": True})


@staff_member_required
def metrics(request):
    from django.shortcuts import render
    return render(request, "admin/metrics.html", build_metrics(request.GET.get("days")))


def spa(request):
    dist = settings.FRONTEND_DIST
    candidate = (dist / request.path.lstrip("/")).resolve()
    if request.path != "/" and candidate.is_file() and dist.resolve() in candidate.parents:
        ctype, _ = mimetypes.guess_type(str(candidate))
        return FileResponse(open(candidate, "rb"), content_type=ctype)
    index = dist / "index.html"
    if not index.exists():
        raise Http404
    return FileResponse(open(index, "rb"), content_type="text/html")


def _story_row(s):
    return {
        "name": s.name, "business": s.business, "city": s.city, "photo": s.photo.url if s.photo else "",
        "quote": tr(s, "quote"), "result_label": tr(s, "result_label"), "result_before": s.result_before,
        "result_after": s.result_after, "result_period": tr(s, "result_period"),
    }


@api_view(["GET"])
@permission_classes([AllowAny])
def stories(request):
    """Landing page: real owner stories and the founder note. Only published ones with consent."""
    shown = Story.objects.filter(published=True, consent=True)
    founder = shown.filter(kind="founder").first()
    return Response({
        "founder": _story_row(founder) if founder else None,
        "stories": [_story_row(s) for s in shown.filter(kind="owner")[:6]],
    })


# --- Expert help and Do-it-for-me ---------------------------------------------------

@api_view(["GET", "POST"])
def services(request):
    """Expert help opens after the owner's first success; the Do-it-for-me waitlist is open to every paid owner.
    No payment here: the team calls back to confirm and then takes payment."""
    from apps.billing.views import first_success
    from apps.growth.views import require_plan
    from .models import ServiceRequest
    user = request.user
    require_plan(user)
    expert_open = first_success(user)
    if request.method == "POST":
        kind = request.data.get("kind")
        if kind not in dict(ServiceRequest.KIND_CHOICES):
            raise AppError("bad_kind", "Please pick what you need.")
        if kind != "difm" and not expert_open:
            raise AppError("expert_later", "Expert help opens after your first week of results.", status_code=409)
        req = user.service_requests.filter(kind=kind, status__in=["new", "contacted"]).first()
        if req is None:
            req = ServiceRequest.objects.create(user=user, kind=kind, note=(request.data.get("note") or "").strip()[:500])
            track("service_requested", user, kind=kind)
    return Response({
        "expert_open": expert_open,
        "requests": [{"id": r.pk, "kind": r.kind, "status": r.status, "created_at": r.created_at}
                     for r in user.service_requests.all()[:20]],
    })
