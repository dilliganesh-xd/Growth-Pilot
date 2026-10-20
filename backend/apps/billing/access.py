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


def challenge_unlocked(user):
    """Free-first owners get the 7-day challenge free; paywall owners need a plan."""
    return user.arm == "free_first" or has_tier(user, "sprint")


def paywall_due(user):
    """Free-first arm: plans are offered once the free week is over."""
    if user.arm != "free_first" or has_tier(user, "growth"):
        return False
    run = getattr(user, "challenge", None)
    if run is None:
        return False
    return bool(run.completed_at) or (timezone.now() - run.started_at).days >= 7
