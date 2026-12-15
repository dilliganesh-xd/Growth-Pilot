"""Phone notifications (Web Push). Works when the owner allows notifications in the app (best after
"Add to home screen"). Keys come from the environment: WEBPUSH_PUBLIC_KEY, WEBPUSH_PRIVATE_KEY,
WEBPUSH_SUBJECT (mailto: or https: contact). Without keys, push is off and reminders only log."""
import json
import logging

from django.conf import settings
from rest_framework.decorators import api_view
from rest_framework.response import Response

from apps.core.api import AppError

from .models import PushSubscription

log = logging.getLogger("growthpilot.reminders")


def enabled():
    return bool(settings.WEBPUSH_PUBLIC_KEY and settings.WEBPUSH_PRIVATE_KEY)


def send(user, title, body, url="/app"):
    """Sends to every device of the owner; drops devices that are gone. Returns how many got it."""
    if not enabled():
        return 0
    from pywebpush import WebPushException, webpush  # local: optional at import time
    n = 0
    for sub in PushSubscription.objects.filter(user=user):
        try:
            webpush(
                subscription_info={"endpoint": sub.endpoint, "keys": {"p256dh": sub.p256dh, "auth": sub.auth}},
                data=json.dumps({"title": title, "body": body, "url": url}),
                vapid_private_key=settings.WEBPUSH_PRIVATE_KEY,
                vapid_claims={"sub": settings.WEBPUSH_SUBJECT},
                ttl=60 * 60 * 12,
            )
            n += 1
        except WebPushException as e:
            status = getattr(getattr(e, "response", None), "status_code", None)
            if status in (404, 410):
                sub.delete()
            else:
                log.warning("push to %s failed: %s", user.pk, e)
        except Exception as e:  # never let one phone stop the others
            log.warning("push to %s failed: %s", user.pk, e)
    return n


@api_view(["GET"])
def push_key(request):
    return Response({"key": settings.WEBPUSH_PUBLIC_KEY if enabled() else None,
                     "subscribed": PushSubscription.objects.filter(user=request.user).exists()})


@api_view(["POST", "DELETE"])
def push_subscribe(request):
    data = request.data or {}
    endpoint = str(data.get("endpoint") or "")
    if request.method == "DELETE":
        PushSubscription.objects.filter(user=request.user, endpoint=endpoint).delete()
        return Response({"subscribed": PushSubscription.objects.filter(user=request.user).exists()})
    keys = data.get("keys") or {}
    if not endpoint.startswith("https://") or not keys.get("p256dh") or not keys.get("auth"):
        raise AppError("bad_subscription", "This phone could not turn on notifications.")
    PushSubscription.objects.update_or_create(endpoint=endpoint, defaults={
        "user": request.user, "p256dh": str(keys["p256dh"])[:200], "auth": str(keys["auth"])[:100]})
    return Response({"subscribed": True})
