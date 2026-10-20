import mimetypes

from django.conf import settings
from django.contrib.admin.views.decorators import staff_member_required
from django.http import FileResponse, Http404
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from .metrics import build_metrics
from .models import track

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
