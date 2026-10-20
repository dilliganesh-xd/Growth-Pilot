"""Pilot numbers for the go / no-go decision, split by experiment arm."""
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.db.models import Count, Sum
from django.utils import timezone

from .models import Event

FUNNEL = [
    ("signup", "Signed up"),
    ("interview_completed", "Finished interview"),
    ("paywall_viewed", "Saw plans"),
    ("checkout_started", "Started checkout"),
    ("payment_success", "Paid"),
    ("challenge_day_completed", "Did at least 1 challenge day"),
    ("challenge_completed", "Finished 7-day challenge"),
    ("refund_requested", "Asked for refund"),
]
ARMS = [("paywall", "Paywall after score"), ("free_first", "Free first")]


def _distinct_users(name, arm, since):
    qs = Event.objects.filter(name=name, arm=arm, user__isnull=False)
    if since:
        qs = qs.filter(created_at__gte=since)
    return qs.values("user").distinct().count()


def build_metrics(days=None):
    from apps.billing.models import Order, RefundRequest
    from apps.coach.models import LLMUsage

    days = int(days) if days and str(days).isdigit() else None
    since = timezone.now() - timezone.timedelta(days=days) if days else None
    User = get_user_model()

    arms = []
    for arm, label in ARMS:
        top = None
        steps = []
        for key, name in FUNNEL:
            n = _distinct_users(key, arm, since)
            top = n if top is None else top
            steps.append({"name": name, "count": n, "pct": round(100 * n / top) if top else 0})
        orders = Order.objects.filter(arm=arm, status="paid")
        if since:
            orders = orders.filter(paid_at__gte=since)
        revenue = orders.aggregate(s=Sum("amount_inr"))["s"] or 0
        payers = orders.values("user").distinct().count()
        usage = LLMUsage.objects.filter(user__arm=arm)
        if since:
            usage = usage.filter(created_at__gte=since)
        cost = usage.aggregate(s=Sum("cost_inr"))["s"] or Decimal(0)
        # Month-2 retention: paying owners active 28+ days after their first payment.
        retained = 0
        first_pay = {}
        for o in Order.objects.filter(arm=arm, status="paid", user__isnull=False).order_by("paid_at"):
            first_pay.setdefault(o.user_id, o.paid_at)
        eligible = {u: t for u, t in first_pay.items() if t <= timezone.now() - timezone.timedelta(days=28)}
        for uid, paid_at in eligible.items():
            if Event.objects.filter(user_id=uid, created_at__gte=paid_at + timezone.timedelta(days=28)).exists():
                retained += 1
        signups = steps[0]["count"]
        arms.append({
            "key": arm, "label": label, "steps": steps, "revenue": revenue, "payers": payers,
            "conversion": round(100 * payers / signups, 1) if signups else 0,
            "llm_cost": round(cost, 2),
            "llm_cost_per_payer": round(cost / payers, 2) if payers else None,
            "llm_share": round(100 * float(cost) / revenue, 1) if revenue else None,
            "retention_eligible": len(eligible), "retained": retained,
        })

    usage_all = LLMUsage.objects.filter(created_at__gte=since) if since else LLMUsage.objects.all()
    by_feature = usage_all.values("feature", "model").annotate(
        calls=Count("id"), cost=Sum("cost_inr"), tin=Sum("input_tokens"), tout=Sum("output_tokens")).order_by("-cost")
    week_ago = timezone.now() - timezone.timedelta(days=7)
    return {
        "title": "Pilot metrics",
        "days": days,
        "arms": arms,
        "by_feature": by_feature,
        "totals": {
            "owners": User.objects.filter(is_staff=False).count(),
            "active_7d": Event.objects.filter(created_at__gte=week_ago, user__isnull=False).values("user").distinct().count(),
            "refunds_pending": RefundRequest.objects.filter(status="pending").count(),
        },
    }
