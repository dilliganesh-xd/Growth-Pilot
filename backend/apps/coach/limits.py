"""Daily limits per plan keep LLM cost inside the cap (about 12% of plan price)."""
from decimal import Decimal

from django.conf import settings
from django.utils import timezone

from apps.billing.access import tier

from .models import LLMUsage

DAILY_LIMITS = {
    # feature: {tier: calls per day}. "trial" is read from Site settings (see limit_for).
    "coach": {"free": 0, "trial": 5, "sprint": 15, "growth": 30, "pro": 60},
    "generate": {"free": 0, "trial": 3, "sprint": 25, "growth": 50, "pro": 100},
    # The words for each day's Learn -> Do -> Run tasks: the skilling itself, so the trial gets enough.
    "daily": {"free": 0, "trial": 20, "sprint": 25, "growth": 50, "pro": 100},
    # Ready every morning: one pack a day plus a few "write again" (apps/learning/ready.py keeps the count).
    "ready": {"free": 0, "trial": 5, "sprint": 5, "growth": 5, "pro": 10},
    # AI ads (apps/marketing): the first one is free before a plan.
    "ad": {"free": 1, "trial": 5, "sprint": 10, "growth": 20, "pro": 50},
}


def limit_for(user, feature):
    t = tier(user)
    if t == "trial" and feature in ("coach", "generate"):
        from apps.core.models import SiteConfig
        cfg = SiteConfig.get()
        return cfg.trial_coach_per_day if feature == "coach" else cfg.trial_ai_per_day
    return DAILY_LIMITS[feature][t]

# USD per million tokens (input, output). Update when provider prices change.
PRICES = {
    "claude-haiku-5-5": (0.10, 0.50),
    "claude-sonnet-5-5": (2.00, 10.00),
    "claude-opus-5-5": (4.00, 20.00),
    # Gemini, Standard paid tier (Google's pricing page, Dec 2026). 3.6 Flash doubles from 1 Jan 2027.
    "gemini-3.5-flash-lite": (0.30, 2.50),
    "gemini-3.6-flash": (0.75, 3.75),
    "gemini-3.8-flash": (0.75, 3.75),
    "gemini-4-hydrogen": (1.50, 7.50),
    "gemini-nano-banana-3": (1.50, 30.00),
    "gemini-3-pro-image": (2.00, 120.00),
    "gemini-omni-1.2-flash": (1.50, 12.00),
    "mock": (0, 0),
}


def used_today(user, feature):
    start = timezone.localtime().replace(hour=0, minute=0, second=0, microsecond=0)
    return LLMUsage.objects.filter(user=user, feature=feature, created_at__gte=start).count()


def quota(user, feature):
    limit = limit_for(user, feature)
    used = used_today(user, feature)
    return {"limit": limit, "used": used, "left": max(0, limit - used)}


def record(user, feature, model, input_tokens, output_tokens):
    pin, pout = PRICES.get(model, (0, 0))
    usd = (input_tokens * pin + output_tokens * pout) / 1_000_000
    LLMUsage.objects.create(
        user=user, feature=feature, model=model, input_tokens=input_tokens, output_tokens=output_tokens,
        cost_inr=Decimal(str(round(usd * settings.USD_TO_INR, 4))))
