import re

from django.conf import settings
from django.contrib.auth import login, logout
from django.core.cache import cache
from django.db import transaction
from django.utils import timezone
from django.views.decorators.csrf import ensure_csrf_cookie
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from apps.core import beta
from apps.core.api import AppError
from apps.core.models import track

from .models import CONSENT_VERSION, LANGUAGE_CHOICES, OTPCode, User
from .otp import send_otp
from .serializers import me_payload

PHONE_RE = re.compile(r"^[6-9]\d{9}$")
LANGS = {c for c, _ in LANGUAGE_CHOICES}
RESEND_COOLDOWN = 30
HOURLY_LIMIT = 5


def _clean_phone(raw):
    digits = re.sub(r"\D", "", raw or "")
    if len(digits) == 12 and digits.startswith("91"):
        digits = digits[2:]
    if not PHONE_RE.match(digits):
        raise AppError("invalid_phone", "Enter a valid 10-digit mobile number.")
    return digits


def _assign_arm():
    """No A/B test any more: every owner pays after the report."""
    return "paywall"


@api_view(["GET"])
@permission_classes([AllowAny])
@ensure_csrf_cookie
def csrf(request):
    """Sets the CSRF cookie the SPA sends back on every write."""
    return Response({"ok": True})


@api_view(["POST"])
@permission_classes([AllowAny])
def request_otp(request):
    phone = _clean_phone(request.data.get("phone"))
    is_new = not User.objects.filter(phone=phone).exists()
    if is_new and beta.invite_only():
        beta.find_invite(request.data.get("invite"))  # no SMS for numbers without a valid invite
    if cache.get(f"otp-cooldown:{phone}"):
        raise AppError("otp_cooldown", "Please wait a few seconds before asking for a new code.", status_code=429, retry_after=RESEND_COOLDOWN)
    hourly_key = f"otp-hour:{phone}"
    sent = cache.get(hourly_key, 0)
    if sent >= HOURLY_LIMIT:
        raise AppError("otp_limit", "Too many codes requested. Try again in an hour.", status_code=429)

    otp, code = OTPCode.issue(phone)
    try:
        send_otp(phone, code)
    except Exception as exc:  # noqa: BLE001 - provider errors must not leak
        raise AppError("otp_send_failed", "We could not send the code. Please try again.", status_code=502) from exc
    cache.set(f"otp-cooldown:{phone}", 1, RESEND_COOLDOWN)
    cache.set(hourly_key, sent + 1, 3600)

    payload = {
        "sent": True,
        "is_new": is_new,
        "resend_after": RESEND_COOLDOWN,
        "expires_in": OTPCode.TTL_SECONDS,
    }
    if settings.DEBUG and settings.OTP_PROVIDER == "console":
        payload["dev_code"] = code
    return Response(payload)


@api_view(["POST"])
@permission_classes([AllowAny])
def verify_otp(request):
    phone = _clean_phone(request.data.get("phone"))
    code = re.sub(r"\D", "", str(request.data.get("code", "")))
    name = (request.data.get("name") or "").strip()[:80]
    language = request.data.get("language") if request.data.get("language") in LANGS else "en"

    otp = OTPCode.objects.filter(phone=phone, used_at__isnull=True).first()
    if otp is None or not otp.is_usable:
        raise AppError("otp_expired", "This code has expired. Ask for a new one.")
    user = User.objects.filter(phone=phone).first()
    if user is None:
        if len(name) < 2:
            raise AppError("name_required", "Please tell us your name.")
        if not request.data.get("consent"):
            raise AppError("consent_required", "Please accept the terms to continue.")
        if beta.invite_only():
            beta.find_invite(request.data.get("invite"))
    if not otp.verify(code):
        left = max(0, OTPCode.MAX_ATTEMPTS - otp.attempts)
        raise AppError("otp_wrong", "That code is not right. Please check and try again.", attempts_left=left)

    with transaction.atomic():
        created = user is None
        if created:
            user = User.objects.create_user(
                phone=phone, name=name, language=language, arm=_assign_arm(),
                consent_at=timezone.now(), consent_version=CONSENT_VERSION)
            if beta.invite_only():
                invite = beta.redeem(user, request.data.get("invite"))
                track("invite_redeemed", user, code=invite.code)
            elif request.data.get("invite"):
                try:  # open sign-up: a good code still gives its free plan; a stale one is ignored
                    with transaction.atomic():
                        invite = beta.redeem(user, request.data.get("invite"))
                    track("invite_redeemed", user, code=invite.code)
                except AppError:
                    pass
        user.last_seen_at = timezone.now()
        user.save(update_fields=["last_seen_at"])
    login(request, user)
    track("signup" if created else "login", user)
    return Response({"created": created, "me": me_payload(user)})


@api_view(["GET", "PATCH"])
def me(request):
    user = request.user
    if request.method == "PATCH":
        if "language" in request.data and request.data["language"] in LANGS:
            user.language = request.data["language"]
        if "name" in request.data:
            name = (request.data.get("name") or "").strip()[:80]
            if len(name) < 2:
                raise AppError("name_required", "Please tell us your name.")
            user.name = name
        user.save()
    return Response(me_payload(user))


@api_view(["POST"])
@permission_classes([AllowAny])
def logout_view(request):
    logout(request)
    return Response({"ok": True})


@api_view(["POST"])
def delete_account(request):
    """Erases the owner's data (DPDP right to erasure). Payment rows are kept, unlinked."""
    if request.data.get("confirm") != "DELETE":
        raise AppError("confirm_required", "Type DELETE to confirm.")
    user = request.user
    from apps.billing.models import Order  # local import avoids a cycle
    from apps.marketing import connector
    from apps.marketing.models import MetaConnection
    # Ads launched through Growth Pilot would keep spending with no way left to stop them here: pause them first.
    if MetaConnection.objects.filter(user=user).exclude(token_enc="").exists():
        try:
            failed = connector.stop_all(user, connector.OWNER, "Account deleted")["failed"]
        except AppError:
            failed = []  # the Meta connection no longer works, so there is nothing we can pause
        if failed:
            raise AppError("ads_still_running", "We could not pause all your Facebook and Instagram ads. "
                           "Please try again, or stop them in Meta first.", status_code=409)
    Order.objects.filter(user=user).update(user=None, phone_last4=user.phone[-4:])
    logout(request)
    user.delete()
    return Response({"deleted": True})
