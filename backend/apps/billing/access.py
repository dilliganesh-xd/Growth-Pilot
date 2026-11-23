"""Who can use what. Every gate in the API goes through these functions."""
from django.utils import timezone

from apps.learning.models import TIER_RANK


def active_entitlement(user):
    now = timezone.now()
    ents = user.entitlements.filter(revoked=False, starts_at__lte=now, ends_at__gt=now).select_related("plan")
    return max(ents, key=lambda e: (TIER_RANK[e.tier], e.ends_at), default=None)


def tier(user):
    ent = active_entitlement(user)
    return ent.tier if ent else "free"


def has_tier(user, needed):
    return TIER_RANK[tier(user)] >= TIER_RANK[needed]


def has_plan(user):
    """There is no free plan: the report is free, everything after it needs a paid plan."""
    return has_tier(user, "sprint")


def challenge_unlocked(user):
    return has_plan(user)


# --- The free skilling trial: 7 days (Site settings), once per owner, no payment ---

TRIAL_PLAN = "trial"


def trial_entitlement(user):
    return user.entitlements.filter(tier="trial").order_by("-starts_at").first()


def trial_state(user):
    """{"active", "used", "ends_at", "days_left"}: used means it has started at some point."""
    ent = trial_entitlement(user)
    if ent is None:
        return {"active": False, "used": False, "ends_at": None, "days_left": 0}
    now = timezone.now()
    active = not ent.revoked and ent.starts_at <= now < ent.ends_at
    left = (timezone.localtime(ent.ends_at).date() - timezone.localdate()).days if active else 0
    return {"active": active, "used": True, "ends_at": ent.ends_at, "days_left": max(1, left) if active else 0}


def start_trial(user):
    """Starts the free trial once. Owners who paid or already had it get nothing new."""
    import datetime

    from apps.billing.models import Entitlement, Plan
    from apps.core.models import SiteConfig
    if trial_entitlement(user) or has_plan(user) or user.entitlements.exists():
        return None
    plan = Plan.objects.filter(code=TRIAL_PLAN).first()
    if plan is None:
        return None
    now = timezone.now()
    days = SiteConfig.get().trial_days or 7
    return Entitlement.objects.create(user=user, plan=plan, tier="trial", starts_at=now, ends_at=now + datetime.timedelta(days=days))


def is_member(user):
    """Paying now, or tried it before: can see their profile, plan and progress (new work needs a plan)."""
    return has_plan(user) or user.entitlements.exists()
