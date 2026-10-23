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
