import hashlib
import hmac
import json
import logging

from django.conf import settings
from django.db import transaction
from django.http import HttpResponse
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST
from rest_framework.decorators import api_view
from rest_framework.response import Response

from apps.core.api import AppError
from apps.core.i18n import tr, tr_lines
from apps.core.models import SiteConfig, track

from .access import active_entitlement, has_tier, tier
from .models import Entitlement, Order, Plan, RefundRequest, Subscription

log = logging.getLogger("ingage")


def mock_mode():
    return not (settings.RAZORPAY_KEY_ID and settings.RAZORPAY_KEY_SECRET)


def _rzp():
    import razorpay
    return razorpay.Client(auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET))


def live_subscription(user):
    """The owner's monthly/yearly plan that is still running (it may be set to end at the period end)."""
    return user.subscriptions.filter(status__in=["active", "halted"]).select_related("plan").first()


def plans_for(user):
    """The challenge is a one-time first step: once bought, owners are offered Growth only.
    Owners already on a running Growth subscription are not offered another one."""
    if live_subscription(user):
        return []
    qs = Plan.objects.filter(active=True)
    if user.entitlements.filter(plan__billing="once", tier="sprint").exists() or has_tier(user, "growth"):
        qs = qs.exclude(billing="once", tier="sprint")
    return list(qs)


def plan_row(p):
    return {
        "code": p.code, "tier": p.tier, "name": tr(p, "name"), "tagline": tr(p, "tagline"),
        "features": tr_lines(p, "features"), "badge": tr(p, "badge") if p.badge_en else None,
        "price_inr": p.price_inr, "compare_at_inr": p.compare_at_inr, "duration_days": p.duration_days,
        "per_day_inr": p.per_day_inr, "per_month_inr": p.per_month_inr, "billing": p.billing, "is_default": p.is_default,
    }


def tier_facts(user, segment):
    """What each tier gets, from the same rules the API enforces, so the comparison table never drifts."""
    from apps.coach.limits import DAILY_LIMITS
    from apps.learning.models import TIER_RANK, ChallengeDay, Lesson

    lessons = list(Lesson.objects.filter(segment=segment, published=True).values_list("min_tier", flat=True))
    weekly_tasks = ChallengeDay.objects.filter(segment=segment, week__gte=2).count()
    return {
        t: {
            "lessons": sum(1 for m in lessons if TIER_RANK[m] <= TIER_RANK[t]),
            "lessons_total": len(lessons),
            "challenge": True,
            "weekly_tasks": weekly_tasks if t == "growth" else 0,
            "coach_per_day": DAILY_LIMITS["coach"][t],
            "helpers_per_day": DAILY_LIMITS["generate"][t],
        }
        for t in ("sprint", "growth")
    }


@api_view(["GET"])
def plans(request):
    user = request.user
    biz = getattr(user, "business", None)
    score = biz.scores.first() if biz else None
    track("paywall_viewed", user)
    return Response({
        "plans": [plan_row(p) for p in plans_for(user)],
        "name": user.first_name,
        "score": score.overall if score else None,
        "tier": tier(user),
        "mode": "mock" if mock_mode() else "razorpay",
        "refund_days": SiteConfig.get().refund_window_days,
        "tiers": tier_facts(user, biz.segment if biz else None),
    })


@api_view(["POST"])
def checkout(request):
    user = request.user
    plan = next((p for p in plans_for(user) if p.code == request.data.get("plan")), None)
    if plan is None:
        raise AppError("plan_unavailable", "This plan is not available.")
    provider = "mock" if mock_mode() else "razorpay"
    if plan.recurring:
        return _start_subscription(user, plan, provider)
    order = Order.objects.create(user=user, plan=plan, amount_inr=plan.price_inr, arm=user.arm, provider=provider)
    track("checkout_started", user, plan=plan.code, amount=plan.price_inr)
    if mock_mode():
        order.provider_order_id = f"mock_{order.pk}"
        order.save(update_fields=["provider_order_id"])
        return Response({"order_id": order.pk, "mode": "mock", "amount_inr": plan.price_inr, "recurring": False})
    try:
        rzp_order = _rzp().order.create({
            "amount": plan.price_inr * 100, "currency": "INR", "receipt": f"ingage-{order.pk}",
            "notes": {"order_id": str(order.pk), "plan": plan.code},
        })
    except Exception as exc:  # noqa: BLE001
        log.exception("razorpay order create failed")
        order.status = "failed"
        order.save(update_fields=["status"])
        raise AppError("payment_unavailable", "Payments are not working right now. Please try again.", status_code=502) from exc
    order.provider_order_id = rzp_order["id"]
    order.save(update_fields=["provider_order_id"])
    return Response({
        "order_id": order.pk, "mode": "razorpay", "amount_inr": plan.price_inr,
        "key_id": settings.RAZORPAY_KEY_ID, "razorpay_order_id": rzp_order["id"], "recurring": False,
        "prefill": {"name": user.name, "contact": f"+91{user.phone}"},
    })


def _start_subscription(user, plan, provider):
    """Monthly/yearly: a Razorpay subscription (UPI autopay or card mandate). The first charge is the first order."""
    sub = Subscription.objects.create(user=user, plan=plan, provider=provider)
    order = Order.objects.create(user=user, plan=plan, subscription=sub, amount_inr=plan.price_inr, arm=user.arm, provider=provider)
    track("checkout_started", user, plan=plan.code, amount=plan.price_inr)
    if provider == "mock":
        sub.provider_subscription_id = f"mock_sub_{sub.pk}"
        sub.save(update_fields=["provider_subscription_id"])
        return Response({"order_id": order.pk, "mode": "mock", "amount_inr": plan.price_inr, "recurring": True})
    if not plan.razorpay_plan_id:
        raise AppError("plan_not_ready", "This plan is not ready for payment yet. Please try again later.", status_code=503)
    try:
        rzp_sub = _rzp().subscription.create({
            "plan_id": plan.razorpay_plan_id, "customer_notify": 1,
            "total_count": 120 if plan.billing == "monthly" else 10,
            "notes": {"subscription": str(sub.pk), "plan": plan.code},
        })
    except Exception as exc:  # noqa: BLE001
        log.exception("razorpay subscription create failed")
        order.status = "failed"
        order.save(update_fields=["status"])
        raise AppError("payment_unavailable", "Payments are not working right now. Please try again.", status_code=502) from exc
    sub.provider_subscription_id = rzp_sub["id"]
    sub.save(update_fields=["provider_subscription_id"])
    return Response({
        "order_id": order.pk, "mode": "razorpay", "amount_inr": plan.price_inr, "recurring": True,
        "key_id": settings.RAZORPAY_KEY_ID, "razorpay_subscription_id": rzp_sub["id"],
        "prefill": {"name": user.name, "contact": f"+91{user.phone}"},
    })


def fulfil(order, payment_id=""):
    """Marks an order paid and grants access. Safe to call twice (verify + webhook)."""
    with transaction.atomic():
        order = Order.objects.select_for_update().get(pk=order.pk)
        if order.status == "paid":
            return order
        order.status = "paid"
        order.paid_at = timezone.now()
        order.provider_payment_id = payment_id or order.provider_payment_id
        order.save()
        if order.user_id:
            # A renewal continues straight on from the period already paid for.
            start = timezone.now()
            sub = order.subscription
            if sub and sub.current_end and sub.current_end > start:
                start = sub.current_end
            ends = start + timezone.timedelta(days=order.plan.duration_days)
            Entitlement.objects.create(user_id=order.user_id, plan=order.plan, order=order, tier=order.plan.tier,
                                       starts_at=start, ends_at=ends)
            if sub:
                sub.current_end = ends
                if sub.status in ("created", "halted"):
                    sub.status = "active"
                sub.save(update_fields=["current_end", "status"])
    if order.user:
        track("payment_success", order.user, plan=order.plan.code, amount=order.amount_inr)
    return order


def _verify_signature(order_id, payment_id, signature):
    msg = f"{order_id}|{payment_id}".encode()
    expected = hmac.new(settings.RAZORPAY_KEY_SECRET.encode(), msg, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature or "")


@api_view(["POST"])
def verify(request):
    order = Order.objects.filter(pk=request.data.get("order_id"), user=request.user).first()
    if order is None:
        raise AppError("not_found", "Order not found.", status_code=404)
    if order.provider == "mock":
        if not mock_mode():
            raise AppError("bad_payment", "Payment could not be verified.")
    elif order.subscription_id:
        # Razorpay signs subscription payments as payment_id|subscription_id.
        sub_id = order.subscription.provider_subscription_id
        if request.data.get("razorpay_subscription_id") != sub_id or not _verify_signature(
                request.data.get("razorpay_payment_id"), sub_id, request.data.get("razorpay_signature")):
            track("payment_failed", request.user, reason="signature")
            raise AppError("bad_payment", "Payment could not be verified. If money was taken, it will be refunded.")
    else:
        if request.data.get("razorpay_order_id") != order.provider_order_id or not _verify_signature(
                order.provider_order_id, request.data.get("razorpay_payment_id"), request.data.get("razorpay_signature")):
            track("payment_failed", request.user, reason="signature")
            raise AppError("bad_payment", "Payment could not be verified. If money was taken, it will be refunded.")
    fulfil(order, request.data.get("razorpay_payment_id", ""))
    return Response({"paid": True, "tier": tier(request.user), "plan": order.plan.code})


@api_view(["POST"])
def payment_failed(request):
    track("payment_failed", request.user, reason=str(request.data.get("reason", ""))[:120])
    return Response({"ok": True})


@csrf_exempt
@require_POST
def webhook(request):
    """Razorpay webhook: backup path that grants access even if the browser closed mid-payment."""
    if not settings.RAZORPAY_WEBHOOK_SECRET:
        return HttpResponse(status=404)
    sig = request.headers.get("X-Razorpay-Signature", "")
    expected = hmac.new(settings.RAZORPAY_WEBHOOK_SECRET.encode(), request.body, hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected, sig):
        return HttpResponse(status=400)
    event = json.loads(request.body)
    name = event.get("event", "")
    payload = event.get("payload", {})
    if name in ("payment.captured", "order.paid"):
        pay = payload["payment"]["entity"]
        order = Order.objects.filter(provider_order_id=pay.get("order_id")).first() if pay.get("order_id") else None
        if order:
            fulfil(order, pay.get("id", ""))
    elif name.startswith("subscription."):
        rzp_sub = payload.get("subscription", {}).get("entity", {})
        sub = Subscription.objects.filter(provider_subscription_id=rzp_sub.get("id")).select_related("plan").first()
        if sub:
            _subscription_event(sub, name, payload.get("payment", {}).get("entity", {}))
    return HttpResponse(status=200)


def _subscription_event(sub, name, pay):
    if name == "subscription.charged" and pay.get("id"):
        if Order.objects.filter(provider_payment_id=pay["id"]).exists():
            return  # already recorded (first payment, verified in the browser)
        # The first charge's order may still be waiting; otherwise this is a renewal.
        order = sub.orders.filter(status="created").first() or Order.objects.create(
            user=sub.user, plan=sub.plan, subscription=sub, amount_inr=sub.plan.price_inr,
            arm=sub.user.arm if sub.user else "", provider=sub.provider)
        fulfil(order, pay["id"])
    elif name in ("subscription.halted", "subscription.pending"):
        sub.status = "halted"
        sub.save(update_fields=["status"])
    elif name in ("subscription.cancelled", "subscription.completed"):
        sub.status = "cancelled" if name.endswith("cancelled") else "completed"
        sub.save(update_fields=["status"])


def renew_mock(sub):
    """Test mode only: what UPI autopay does at the end of each period."""
    order = Order.objects.create(user=sub.user, plan=sub.plan, subscription=sub, amount_inr=sub.plan.price_inr,
                                 arm=sub.user.arm if sub.user else "", provider="mock")
    return fulfil(order, f"mock_renewal_{order.pk}")


def subscription_row(sub):
    if sub is None:
        return None
    return {
        "plan": tr(sub.plan, "name"), "code": sub.plan.code, "billing": sub.plan.billing, "price_inr": sub.plan.price_inr,
        "status": sub.status, "current_end": sub.current_end, "cancel_at_period_end": sub.cancel_at_period_end,
    }


@api_view(["POST"])
def cancel_subscription(request):
    """Stops renewal. The owner keeps access until the end of the period they paid for."""
    sub = live_subscription(request.user)
    if sub is None:
        raise AppError("no_subscription", "You don't have a plan that renews.", status_code=404)
    if not sub.cancel_at_period_end:
        if sub.provider == "razorpay" and sub.provider_subscription_id:
            try:
                _rzp().subscription.cancel(sub.provider_subscription_id, {"cancel_at_cycle_end": 1})
            except Exception as exc:  # noqa: BLE001
                log.exception("razorpay subscription cancel failed")
                raise AppError("cancel_failed", "We could not cancel right now. Please try again.", status_code=502) from exc
        sub.cancel_at_period_end = True
        sub.save(update_fields=["cancel_at_period_end"])
        track("subscription_cancelled", request.user, plan=sub.plan.code)
    return Response({"subscription": subscription_row(sub)})


@api_view(["GET"])
def billing(request):
    user = request.user
    ent = active_entitlement(user)
    window = SiteConfig.get().refund_window_days
    orders = []
    for o in user.orders.select_related("plan").exclude(status="created"):
        rr = getattr(o, "refund_request", None)
        eligible = o.status == "paid" and o.paid_at and (timezone.now() - o.paid_at).days < window and rr is None
        orders.append({
            "id": o.pk, "plan": tr(o.plan, "name"), "amount_inr": o.amount_inr, "status": o.status,
            "paid_at": o.paid_at, "refund_status": rr.status if rr else None, "refund_eligible": bool(eligible),
        })
    return Response({
        "tier": tier(user),
        "current": {"plan": tr(ent.plan, "name"), "tier": ent.tier, "ends_at": ent.ends_at} if ent else None,
        "orders": orders,
        "refund_days": window,
        "subscription": subscription_row(live_subscription(user)),
    })


@api_view(["POST"])
def request_refund(request):
    order = Order.objects.filter(pk=request.data.get("order_id"), user=request.user, status="paid").first()
    window = SiteConfig.get().refund_window_days
    if order is None or not order.paid_at or (timezone.now() - order.paid_at).days >= window:
        raise AppError("refund_not_eligible", f"Refunds are available within {window} days of payment.")
    rr, created = RefundRequest.objects.get_or_create(
        order=order, defaults={"user": request.user, "reason": (request.data.get("reason") or "")[:300]})
    if created:
        track("refund_requested", request.user, order=order.pk)
    return Response({"status": rr.status})


def approve_refund(rr, staff_user):
    """Called from the admin. Refunds through Razorpay (or mock) and ends access."""
    order = rr.order
    if order.provider == "razorpay" and order.provider_payment_id:
        refund = _rzp().payment.refund(order.provider_payment_id, {"amount": order.amount_inr * 100})
        order.provider_refund_id = refund.get("id", "")
    order.status = "refunded"
    order.save()
    Entitlement.objects.filter(order=order).update(revoked=True)
    sub = order.subscription
    if sub and sub.status in ("active", "halted", "created"):
        # Refunding a subscription payment also stops it renewing.
        if sub.provider == "razorpay" and sub.provider_subscription_id:
            _rzp().subscription.cancel(sub.provider_subscription_id, {"cancel_at_cycle_end": 0})
        sub.status = "cancelled"
        sub.save(update_fields=["status"])
    rr.status = "approved"
    rr.decided_at = timezone.now()
    rr.decided_by = staff_user
    rr.save()
    if order.user:
        track("refund_approved", order.user, order=order.pk)
