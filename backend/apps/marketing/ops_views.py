"""Staff-only: the ops page for the Meta Ads Connector, the emergency stop, and keys for the MCP server.

    GET    /api/ops/ads                  connected owners, approvals waiting, alerts, activity, emergency switch, your keys
    POST   /api/ops/emergency            {on: true|false, reason?}
    POST   /api/ops/keys                 {name?} -> a new MCP key (shown once)
    DELETE /api/ops/keys/<id>            revoke a key
"""
from django.utils import timezone
from rest_framework.decorators import api_view
from rest_framework.response import Response

from apps.core.api import AppError

from . import connector, meta, mcp
from .models import AdAction, ConnectorKey


def _staff(request):
    if not (request.user.is_authenticated and request.user.is_staff):
        raise AppError("staff_only", "This page is for the Growth Pilot team.", status_code=403)
    return request.user


def key_payload(k):
    return {"id": k.id, "name": k.name, "prefix": k.prefix, "created_at": k.created_at, "last_used_at": k.last_used_at}


def _mcp_url(request):
    from .views import site_url
    return site_url(request, "/mcp")


@api_view(["GET"])
def ops_ads(request):
    user = _staff(request)
    alerts = AdAction.objects.filter(action__startswith="alert:").select_related("ad", "staff", "user")[:30]
    return Response({
        "owners": connector.owners_overview(),
        "approvals": [connector.approval_payload(r) for r in connector.pending()],
        "alerts": [connector.action_payload(a) | {"owner": {"id": a.user_id, "name": a.user.first_name}} for a in alerts],
        "activity": [connector.action_payload(a) | {"owner": {"id": a.user_id, "name": a.user.first_name}}
                     for a in AdAction.objects.select_related("ad", "staff", "user")[:40]],
        "emergency": connector.emergency_on(), "test_mode": meta.fake(), "configured": meta.configured(),
        "keys": [key_payload(k) for k in user.connector_keys.filter(revoked_at__isnull=True)],
        "mcp_url": _mcp_url(request),
    })


@api_view(["POST"])
def ops_emergency(request):
    user = _staff(request)
    return Response(connector.emergency(connector.staff(user), request.data.get("on") is True, str(request.data.get("reason") or "")[:200]))


@api_view(["POST"])
def ops_keys(request):
    user = _staff(request)
    if user.connector_keys.filter(revoked_at__isnull=True).count() >= 5:
        raise AppError("too_many_keys", "You have 5 keys. Revoke one first.")
    row, key = mcp.new_key(user, str(request.data.get("name") or "Claude"))
    return Response({"key": key, "row": key_payload(row), "mcp_url": _mcp_url(request)}, status=201)


@api_view(["DELETE"])
def ops_key_detail(request, pk):
    user = _staff(request)
    n = ConnectorKey.objects.filter(pk=pk, user=user, revoked_at__isnull=True).update(revoked_at=timezone.now())
    if not n:
        raise AppError("not_found", "Not found.", status_code=404)
    return Response({"revoked": True})
