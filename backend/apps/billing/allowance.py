"""The plan's monthly allowance of AI ads and AI creatives, plus bought credits.

    Free trial    3 AI ads, 15 creatives for the whole trial, up to 1 AI video
    Growth        8 AI ads, 40 creatives a month, up to 4 AI videos
    Growth Pro    25 AI ads, 100 creatives a month, up to 6 AI videos
    Top-up        ₹199 = 20 credits. One credit = one creative; an extra ad = 5 credits. Credits do not expire.

An AI creative is anything the AI writes or draws on request: posts, captions, offers, poster words, a festival
pack, a week of posts from a photo, an AI background. An AI video uses several creatives
(STUDIO_VIDEO_CREATIVES) and has its own limit, because it costs us about ten times a poster; bought credits do not
raise that limit. Not counted: the daily ready post, the assistant's answers
(they have their own daily limits) and the posters and reel drawn for an ad (part of the ad).

Before any account has a plan, the first ad is free (the one built right after "describe your business").
The month starts on the 1st; the trial counts from the day it started. Use `check()` before the AI runs and
`spend()` after it worked, so a failed try is never counted.
"""
import datetime

from django.db.models import Sum
from django.utils import timezone

from apps.core.api import AppError

from .access import tier, trial_entitlement

ALLOWANCE = {"trial": (3, 15), "sprint": (8, 40), "growth": (8, 40), "pro": (25, 100)}
VIDEOS = {"trial": 1, "sprint": 4, "growth": 4, "pro": 6}
AD_CREDITS = 5
KINDS = ("ad", "creative")


def _period(user):
    """(start, resets_on) of the counting period for the owner's current plan."""
    t = tier(user)
    if t == "trial":
        ent = trial_entitlement(user)
        return ent.starts_at, None
    if t == "free":
        return datetime.datetime(2000, 1, 1, tzinfo=datetime.timezone.utc), None
    now = timezone.localtime()
    start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    nxt = (start + datetime.timedelta(days=32)).replace(day=1)
    return start, nxt.date()


def _limits(user):
    t = tier(user)
    if t == "free":
        # Only before any plan or trial: the first ad, so the owner sees what the app makes.
        return (0 if user.entitlements.exists() else 1), 0
    return ALLOWANCE.get(t, (0, 0))


def credits_left(user):
    bought = user.image_credits.aggregate(n=Sum("images"))["n"] or 0
    spent = user.creative_uses.filter(paid_with="credit").aggregate(n=Sum("units"))["n"] or 0
    return max(0, bought - spent)


def usage(user):
    """{"ads": {limit, used, left}, "creatives": {...}, "credits", "resets_on", "tier", "ad_credits"}.
    `left` counts what the allowance has left plus what credits can still pay for."""
    start, resets = _period(user)
    ads_limit, cr_limit = _limits(user)
    rows = user.creative_uses.filter(paid_with="allowance", created_at__gte=start)
    used_ads = rows.filter(kind="ad").count()
    used_cr = rows.filter(kind="creative").count()
    credits = credits_left(user)
    paid = tier(user) not in ("free",)
    return {
        "tier": tier(user), "resets_on": resets, "credits": credits, "ad_credits": AD_CREDITS,
        "ads": {"limit": ads_limit, "used": used_ads, "left": max(0, ads_limit - used_ads) + (credits // AD_CREDITS if paid else 0)},
        "creatives": {"limit": cr_limit, "used": used_cr, "left": max(0, cr_limit - used_cr) + (credits if paid else 0)},
    }


def _source(user, kind):
    """'allowance', 'credit' or None when nothing is left."""
    u = usage(user)
    part = u["ads" if kind == "ad" else "creatives"]
    if part["used"] < part["limit"]:
        return "allowance"
    need = AD_CREDITS if kind == "ad" else 1
    return "credit" if u["tier"] != "free" and u["credits"] >= need else None


def videos(user):
    """{"limit", "used", "left"}: AI videos in this plan period. A failed video is not counted."""
    limit = VIDEOS.get(tier(user), 0)
    used = user.studio_jobs.filter(kind="video", created_at__gte=_period(user)[0]).exclude(status="failed").count()
    return {"limit": limit, "used": used, "left": max(0, limit - used)}


def check(user, kind, need=1):
    """Raises when this month's ads or creatives (and credits) are used up, or fewer than `need` creatives are left."""
    assert kind in KINDS
    if _source(user, kind) is None or (kind == "creative" and usage(user)["creatives"]["left"] < need):
        u = usage(user)
        msg = ("You have made all the AI ads in your plan this month." if kind == "ad"
               else "You have used all the AI creatives in your plan this month.")
        raise AppError("allowance_used", msg + " Get more credits or move to a bigger plan.", status_code=409,
                       kind=kind, usage=_json(u))


def spend(user, kind, feature="", ref=""):
    """Counts one ad or creative. Call after the AI worked."""
    from .models import CreativeUse
    source = _source(user, kind) or "allowance"  # it was checked just before; never block a finished job
    units = (AD_CREDITS if kind == "ad" else 1) if source == "credit" else 1
    return CreativeUse.objects.create(user=user, kind=kind, paid_with=source, units=units, feature=feature[:30], ref=ref[:40])


def give_back(ref):
    """A background job failed: it is not counted."""
    from .models import CreativeUse
    CreativeUse.objects.filter(ref=ref).delete()


def _json(u):
    return {**u, "resets_on": u["resets_on"].isoformat() if u["resets_on"] else None}


def usage_json(user):
    return _json(usage(user))
