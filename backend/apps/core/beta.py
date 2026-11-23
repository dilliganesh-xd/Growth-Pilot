"""Beta: invite-only sign-up, the waitlist and in-app feedback.

    invite-only   Site settings > beta_invite_only (or BETA_INVITE_ONLY=true). A new phone number needs a code from
                  Billing > Invite codes to get a login code; the code gives its plan free for its days. Owners who
                  already have an account log in as usual.
    waitlist      POST /api/beta/waitlist  {name, phone, business?, city?, note?}   (no login)
    feedback      POST /api/feedback       {text?, rating?, page?}                  (logged in)
"""
import datetime
import re

from django.conf import settings
from django.core.cache import cache
from django.db import transaction
from django.utils import timezone
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from .api import AppError
from .models import BetaRequest, Feedback, SiteConfig, track

CODE_RE = re.compile(r"^[A-Z0-9-]{4,20}$")


def invite_only():
    return bool(getattr(settings, "BETA_INVITE_ONLY", False) or SiteConfig.get().beta_invite_only)


def clean_code(raw):
    return re.sub(r"\s", "", str(raw or "")).upper()


def find_invite(raw):
    """The usable InviteCode for what the owner typed, or AppError."""
    from apps.billing.models import InviteCode
    code = clean_code(raw)
    if not code:
        raise AppError("invite_required", "This beta is invite-only. Enter your invite code.")
    invite = InviteCode.objects.filter(code=code).first() if CODE_RE.match(code) else None
    if invite is None or not invite.usable:
        raise AppError("invite_invalid", "That invite code is not valid or has been used up.")
    return invite


def redeem(user, raw):
    """Gives a new owner the invite's plan for its days. Call inside the sign-up transaction."""
    from apps.billing.models import Entitlement, InviteCode, Plan
    invite = InviteCode.objects.select_for_update().get(pk=find_invite(raw).pk)
    if not invite.usable:  # used up while this owner was typing the OTP
        raise AppError("invite_invalid", "That invite code is not valid or has been used up.")
    plan = Plan.objects.filter(tier=invite.tier, kind="access").order_by("-active", "order").first()
    if plan is None:
        raise AppError("invite_invalid", "That invite code is not set up yet. Please contact support.")
    now = timezone.now()
    Entitlement.objects.create(user=user, plan=plan, tier=invite.tier, invite=invite,
                               starts_at=now, ends_at=now + datetime.timedelta(days=invite.days))
    InviteCode.objects.filter(pk=invite.pk).update(uses=invite.uses + 1)
    BetaRequest.objects.filter(phone=user.phone, invite__isnull=True).update(invite=invite)
    return invite


def _rate_limit(key, limit, seconds):
    n = cache.get(key, 0)
    if n >= limit:
        raise AppError("too_many", "Too many tries. Please try again later.", status_code=429)
    cache.set(key, n + 1, seconds)


@api_view(["POST"])
@permission_classes([AllowAny])
def waitlist(request):
    from apps.accounts.views import _clean_phone
    ip = request.META.get("HTTP_X_FORWARDED_FOR", request.META.get("REMOTE_ADDR", "")).split(",")[0].strip()
    _rate_limit(f"waitlist:{ip}", 10, 3600)
    phone = _clean_phone(request.data.get("phone"))
    name = str(request.data.get("name") or "").strip()[:80]
    if len(name) < 2:
        raise AppError("name_required", "Please tell us your name.")
    fields = {"name": name, "business": str(request.data.get("business") or "").strip()[:120],
              "city": str(request.data.get("city") or "").strip()[:60], "note": str(request.data.get("note") or "").strip()[:300]}
    _, created = BetaRequest.objects.update_or_create(phone=phone, defaults=fields)
    track("beta_waitlist", None, new=created)
    return Response({"ok": True}, status=201 if created else 200)


@api_view(["POST"])
def feedback(request):
    _rate_limit(f"feedback:{request.user.pk}", 20, 86400)
    text = str(request.data.get("text") or "").strip()[:2000]
    rating = request.data.get("rating")
    try:
        rating = int(rating) if rating not in (None, "") else None
    except (TypeError, ValueError):
        rating = None
    if rating is not None and not 1 <= rating <= 5:
        rating = None
    if not text and rating is None:
        raise AppError("feedback_empty", "Tell us what you think, or pick a face.")
    Feedback.objects.create(user=request.user, rating=rating, text=text, page=str(request.data.get("page") or "")[:200],
                            language=getattr(request.user, "language", "")[:5],
                            device=request.META.get("HTTP_USER_AGENT", "")[:200])
    track("feedback_sent", request.user, rating=rating)
    return Response({"ok": True}, status=201)
