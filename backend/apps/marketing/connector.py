"""The Meta Ads Connector: one set of actions on owners' Meta ad accounts, one set of money rules, one activity log.

Three drivers use it, always for one owner at a time:
    owner   in the app (taps Launch, Pause, Stop all...)
    ai      the AI ad manager's morning check (apps/marketing/management/commands/ads_morning_check.py)
    staff   the Growth Pilot team, through the MCP server (apps/marketing/mcp.py) or the ops page

Rules (checked here, for every driver):
    - The owner connected Facebook, picked the ad account and Page, passed the account check and agreed to a
      monthly limit. The AI and staff can only act on owners who agreed (consent).
    - Money: this month's spend + what running ads may still spend + the new amount <= the owner's monthly limit.
      One ad may spend at most META_MAX_DAILY rupees a day. Click-to-WhatsApp ads only.
    - Launching, turning an ad back on and raising a budget: the owner does it directly; the AI and staff send an
      approval request instead (unless the owner chose "autopilot within my limit").
    - Pausing and stopping are always allowed: they only save money.
    - The emergency stop (SiteConfig.meta_emergency_stop) pauses everything and blocks launching and resuming.
    - Every action, approval and alert is a line in AdAction.
"""
import datetime
import logging
from dataclasses import dataclass

from django.conf import settings
from django.core.files.base import ContentFile
from django.db.models import Q
from django.utils import timezone

from apps.core.api import AppError
from apps.core.models import track

from . import meta
from .connector_text import say
from .models import AdAction, AdCampaign, AdCreative, AdDay, ApprovalRequest, MetaConnection

log = logging.getLogger("growthpilot")

APPROVAL_HOURS = 48
CHECKS = ("account_active", "payment_method", "currency_inr", "whatsapp_linked")
LIVE = ("launched", "paused")


@dataclass(frozen=True)
class Actor:
    kind: str  # owner, ai, staff, system
    staff: object = None

    @property
    def is_owner(self):
        return self.kind == "owner"


OWNER = Actor("owner")
AI = Actor("ai")
SYSTEM = Actor("system")


def staff(user):
    return Actor("staff", user)


def max_daily():
    return getattr(settings, "META_MAX_DAILY", 1000)


# --- Activity log and alerts ------------------------------------------------------------------------------

def record(owner, actor, action, ad=None, amount=None, ok=True, **detail):
    return AdAction.objects.create(user=owner, ad=ad, actor=actor.kind, staff=actor.staff, action=action[:40],
                                   amount=amount, ok=ok, detail=detail)


def alert(owner, kind, text, ad=None, dedupe_days=7, tell_owner=True):
    """An alert in the activity log (staff see it on the ops page), sent to the owner's phone. Once per window."""
    since = timezone.now() - datetime.timedelta(days=dedupe_days)
    if AdAction.objects.filter(user=owner, action=f"alert:{kind}", ad=ad, created_at__gte=since).exists():
        return None
    row = record(owner, SYSTEM, f"alert:{kind}", ad, text=text)
    if tell_owner:
        _notify(owner, text)
    return row


def _notify(owner, text):
    try:
        from apps.learning.reminders import notify
        notify(owner, "ads", text)
    except Exception:  # noqa: BLE001 - a missing phone subscription must never stop an action
        log.exception("notify failed")


def action_payload(a):
    return {
        "id": a.id, "at": a.created_at, "actor": a.actor, "staff": (a.staff.first_name or "Team") if a.staff_id else None,
        "action": a.action, "ad": {"id": a.ad_id, "headline": a.ad.headline} if a.ad_id else None,
        "amount": a.amount, "ok": a.ok, "text": (a.detail or {}).get("text", ""), "error": (a.detail or {}).get("error", ""),
    }


def activity(owner=None, limit=20):
    qs = AdAction.objects.select_related("ad", "staff")
    if owner is not None:
        qs = qs.filter(user=owner)
    return [action_payload(a) for a in qs[:limit]]


# --- Connection and money -------------------------------------------------------------------------------------

def emergency_on():
    from apps.core.models import SiteConfig
    return SiteConfig.get().meta_emergency_stop


def connection(owner, actor, need_ready=True, need_consent=True):
    conn = MetaConnection.objects.filter(user=owner).first()
    if conn is None or not conn.token_enc:
        raise AppError("meta_not_connected", "Connect your Meta account first.", status_code=409)
    if need_ready and not conn.ready:
        raise AppError("meta_not_connected", "Pick the ad account and Page first.", status_code=409)
    if need_consent and not actor.is_owner and not conn.consent_at:
        raise AppError("no_consent", "This owner has not allowed Growth Pilot to run their ads.", status_code=403)
    return conn


def _month_start():
    return timezone.localdate().replace(day=1)


def spent_this_month(owner):
    """From Meta's own spend (kept per day in AdDay): the total today minus the total before the 1st."""
    before = _month_start() - datetime.timedelta(days=1)
    total = 0
    for ad in owner.ad_campaigns.filter(launch_mode="meta"):
        days = AdDay.objects.filter(ad=ad)
        end = days.order_by("-date").first()
        start = days.filter(date__lte=before).order_by("-date").first()
        total += max(0, (end.spent if end else 0) - (start.spent if start else 0))
    return total


def booked(owner):
    """What running ads may still spend: their total budget minus what they spent so far."""
    return sum(max(0, ad.total_budget - (ad.spent or 0)) for ad in owner.ad_campaigns.filter(status="launched", launch_mode="meta"))


def money(owner, conn):
    spent, held = spent_this_month(owner), booked(owner)
    limit = conn.monthly_limit or 0
    return {"limit": limit, "spent": spent, "booked": held, "left": max(0, limit - spent - held)}


def _check_money(owner, conn, extra):
    if emergency_on():
        raise AppError("emergency_stop", "Ads are paused for everyone right now. Please try again later.", status_code=409)
    if not conn.monthly_limit or not conn.consent_at:
        raise AppError("no_limit", "Allow Growth Pilot to run ads and set a monthly limit first.", status_code=409)
    m = money(owner, conn)
    if extra > m["left"]:
        raise AppError("over_limit", f"This needs ₹{extra:,}, but only ₹{m['left']:,} of the ₹{m['limit']:,} monthly limit is left.",
                       status_code=409, money=m)


def _check_daily(daily):
    if daily > max_daily():
        raise AppError("over_daily", f"One ad can spend at most ₹{max_daily():,} a day.")


def _check_account(conn):
    if not conn.checks_ok:
        raise AppError("account_check", "Fix the Meta account check first.", status_code=409)


def _needs_approval(actor, conn):
    return actor.kind in ("ai", "staff") and approval_mode(conn) != "auto"


def approval_mode(conn):
    """How approvals work for this owner now: always "each" while autopilot is off (META_AUTOPILOT)."""
    return conn.approval_mode if settings.META_AUTOPILOT else "each"


def _on_meta(ad):
    return bool((ad.meta_ids or {}).get("campaign_id"))


# --- Account check and consent -----------------------------------------------------------------------------

def check_account(owner, actor):
    conn = connection(owner, actor, need_consent=False)
    conn.checks = meta.account_check(conn)
    conn.checked_at = timezone.now()
    conn.save(update_fields=["checks", "checked_at", "whatsapp_number"])
    if not conn.checks_ok:
        failed = [k for k, v in conn.checks.items() if not v]
        record(owner, actor, "check", ok=False, text="Account check: " + ", ".join(failed))
    return conn


CONSENT = {
    "each": ("Growth Pilot and its team can create, change, pause and report on ads in {account}. Ad money is paid by you to "
             "Meta, up to ₹{limit:,} a month. You approve every new ad and every budget increase. You can stop everything "
             "or disconnect at any time."),
    "auto": ("Growth Pilot and its team can create, change, pause and report on ads in {account}. Ad money is paid by you to "
             "Meta, up to ₹{limit:,} a month. Within that limit, Growth Pilot may launch ads and raise budgets without asking; "
             "you are told each time. You can stop everything or disconnect at any time."),
}


def consent_text(conn, limit, mode):
    return CONSENT[mode].format(account=conn.ad_account_name or "your ad account", limit=limit)


def give_consent(owner, limit, mode, shown=""):
    conn = connection(owner, OWNER)
    if mode not in CONSENT or (mode == "auto" and not settings.META_AUTOPILOT):
        raise AppError("bad_mode", "Pick how approvals work.")
    if not isinstance(limit, int) or not 500 <= limit <= 1_000_000:
        raise AppError("bad_limit", "Set a monthly limit between ₹500 and ₹10,00,000.")
    conn.monthly_limit, conn.approval_mode = limit, mode
    conn.consent_text, conn.consent_at = consent_text(conn, limit, mode), timezone.now()
    conn.save(update_fields=["monthly_limit", "approval_mode", "consent_text", "consent_at"])
    record(owner, OWNER, "consent", amount=limit, text=conn.consent_text, mode=mode, shown=str(shown or "")[:1000])
    track("meta_consent", owner, mode=mode, limit=limit)
    return conn


# --- Actions --------------------------------------------------------------------------------------------------

def _picture(owner, ad, photo_id=None):
    """The ad needs a picture: keep the one it has, else use the owner's product photo as it is."""
    if ad.creatives.exists():
        return
    photos = owner.product_photos.all()
    photo = (photos.filter(pk=photo_id).first() if photo_id else None) or photos.first()
    if photo is None:
        raise AppError("photo_required", "This owner has no product photos yet. Ask them to add one in Business.")
    photo.image.open("rb")
    try:
        data = photo.image.read()
    finally:
        photo.image.close()
    name = photo.image.name.rsplit("/", 1)[-1]
    AdCreative.objects.create(ad=ad, kind="image", file=ContentFile(data, name=name), chosen=True)


def draft_ad(owner, actor, ad=None, line="", product="", offer="", daily_budget=None, days=None, photo_id=None):
    """A Click-to-WhatsApp ad, created paused on the owner's account: it spends nothing until launched."""
    conn = connection(owner, actor)
    _check_account(conn)
    if ad is None:
        from apps.billing import allowance
        from apps.growth.views import require_plan
        from . import ai
        from .views import create_ad
        biz = require_plan(owner)
        allowance.check(owner, "ad")
        line = (line or biz.notes or "")[:300]
        ad = create_ad(owner, biz, line, (product or ai.first_product(biz))[:120], offer[:60], "messages", owner.language)
    if ad.status != "draft":
        raise AppError("already_live", "This ad already ran. Make a new one.")
    if daily_budget or days:
        ad.daily_budget = int(daily_budget or ad.daily_budget)
        ad.days = int(days or ad.days)
        if not 100 <= ad.daily_budget or not 1 <= ad.days <= 30:
            raise AppError("bad_budget", "Use at least ₹100 a day, for 1 to 30 days.")
        _check_daily(ad.daily_budget)
        ad.save(update_fields=["daily_budget", "days"])
    _picture(owner, ad, photo_id)
    if not _on_meta(ad):
        ad.meta_ids = meta.create(ad, conn, active=False)
        ad.launch_mode, ad.meta_status = "meta", "PAUSED"
        ad.save(update_fields=["meta_ids", "launch_mode", "meta_status"])
    record(owner, actor, "draft", ad, amount=ad.total_budget)
    return ad


def _result(ad, done=True, approval=None):
    return {"done": done, "ad": ad, "approval": approval}


def _check_place(ad):
    """A local shop's ad must stay near the shop: without a place Meta would show it all over India."""
    if not (ad.location or "").strip():
        raise AppError("place_required", "Add the city or area where your customers are, then launch.")


def launch(owner, actor, ad, note=""):
    conn = connection(owner, actor)
    if ad.status in LIVE and _on_meta(ad):
        raise AppError("already_live", "This ad is already live on Meta.")
    if ad.status == "ended":
        raise AppError("already_live", "This ad already ran. Make a new one.")
    _check_account(conn)
    _check_place(ad)
    _check_daily(ad.daily_budget)
    _check_money(owner, conn, ad.total_budget)
    if _needs_approval(actor, conn):
        return _result(ad, False, ask(owner, actor, ad, "launch", ad.total_budget, note=note))
    return _do_launch(owner, actor, ad, conn)


def _do_launch(owner, actor, ad, conn):
    if not ad.creatives.exists():
        raise AppError("creative_required", "Make the ad picture first.")
    if _on_meta(ad):
        meta.set_status(ad, conn, "ACTIVE")
    else:
        ad.meta_ids = meta.create(ad, conn, active=True)
    ad.launch_mode, ad.status, ad.launched_at, ad.meta_status = "meta", "launched", timezone.now(), "IN_PROCESS"
    ad.save(update_fields=["meta_ids", "launch_mode", "status", "launched_at", "meta_status"])
    record(owner, actor, "launch", ad, amount=ad.total_budget)
    track("ad_launched_meta", owner, budget=ad.total_budget, actor=actor.kind)
    if not actor.is_owner:
        _notify(owner, say(owner, "launched", ad=ad.headline, amount=ad.total_budget))
    return _result(ad)


def resume(owner, actor, ad, note=""):
    conn = connection(owner, actor)
    if ad.status != "paused" or not _on_meta(ad):
        raise AppError("not_paused", "Only a paused ad can be turned back on.")
    rest = max(0, ad.total_budget - (ad.spent or 0))
    _check_account(conn)
    _check_money(owner, conn, rest)
    if _needs_approval(actor, conn):
        return _result(ad, False, ask(owner, actor, ad, "resume", rest, note=note))
    return _do_resume(owner, actor, ad, conn, rest)


def _do_resume(owner, actor, ad, conn, rest):
    meta.set_status(ad, conn, "ACTIVE")
    ad.status = "launched"
    ad.save(update_fields=["status"])
    record(owner, actor, "resume", ad, amount=rest)
    return _result(ad)


def pause(owner, actor, ad, end=False):
    """Pause (or stop for good). Always allowed: it can only save money."""
    conn = connection(owner, actor, need_consent=False)
    if not _on_meta(ad):
        raise AppError("not_on_meta", "This ad was not launched through Growth Pilot.")
    meta.set_status(ad, conn, "PAUSED")
    ad.status = "ended" if end else ("paused" if ad.status in LIVE else ad.status)
    ad.save(update_fields=["status"])
    record(owner, actor, "stop" if end else "pause", ad)
    return _result(ad)


def stop_all(owner, actor, reason=""):
    """Pauses every running ad of this owner. Returns how many."""
    conn = connection(owner, actor, need_consent=False)
    n, failed = 0, []
    for ad in owner.ad_campaigns.filter(status="launched", launch_mode="meta"):
        try:
            meta.set_status(ad, conn, "PAUSED")
            ad.status = "paused"
            ad.save(update_fields=["status"])
            n += 1
        except AppError as exc:
            failed.append(ad.id)
            log.warning("stop_all: ad %s: %s", ad.id, exc.detail)
    record(owner, actor, "stop_all", amount=None, ok=not failed, text=reason, paused=n, failed=failed)
    if not actor.is_owner and n:
        _notify(owner, say(owner, "paused_n", n=n, reason=reason))
    return {"paused": n, "failed": failed}


def change_budget(owner, actor, ad, daily_budget=None, days=None, note=""):
    conn = connection(owner, actor)
    new_daily, new_days = int(daily_budget or ad.daily_budget), int(days or ad.days)
    if new_daily < 100 or not 1 <= new_days <= 30:
        raise AppError("bad_budget", "Use at least ₹100 a day, for 1 to 30 days.")
    _check_daily(new_daily)
    new_total = new_daily * new_days
    rising = new_total > ad.total_budget or new_daily > ad.daily_budget
    if rising and ad.status in LIVE and _on_meta(ad):
        _check_money(owner, conn, max(0, new_total - ad.total_budget) if ad.status == "launched" else max(0, new_total - (ad.spent or 0)))
        if _needs_approval(actor, conn):
            req = ask(owner, actor, ad, "budget", new_total, payload={"daily_budget": new_daily, "days": new_days}, note=note)
            return _result(ad, False, req)
    return _do_budget(owner, actor, ad, conn, new_daily, new_days)


def _do_budget(owner, actor, ad, conn, new_daily, new_days):
    if _on_meta(ad) and ad.status in LIVE:
        meta.set_budget(ad, conn, new_daily, new_days)
    old = ad.total_budget
    ad.daily_budget, ad.days = new_daily, new_days
    ad.save(update_fields=["daily_budget", "days"])
    record(owner, actor, "budget", ad, amount=ad.total_budget, before=old)
    return _result(ad)


def results(owner, actor, ad):
    """Fresh numbers from Meta, with the last 7 days from the daily totals."""
    conn = connection(owner, actor, need_consent=False)
    if _on_meta(ad):
        meta.sync(ad, conn)
    rows = list(AdDay.objects.filter(ad=ad).order_by("-date")[:8])[::-1]
    days = [{"date": b.date, "spent": max(0, b.spent - a.spent), "chats": max(0, b.messages - a.messages)} for a, b in zip(rows, rows[1:])]
    return {
        "ad": ad.id, "headline": ad.headline, "status": ad.status, "meta_status": ad.meta_status, "review_note": ad.review_note,
        "spent": ad.spent or 0, "chats": ad.messages or 0, "reach": ad.reach or 0,
        "cost_per_chat": round((ad.spent or 0) / ad.messages) if ad.messages else None,
        "budget": {"daily": ad.daily_budget, "days": ad.days, "total": ad.total_budget}, "days": days,
    }


# --- Approval requests -----------------------------------------------------------------------------------------

def ask(owner, actor, ad, kind, amount, payload=None, note=""):
    req = ApprovalRequest.objects.filter(user=owner, ad=ad, kind=kind, status="pending").first()
    if req is None:
        req = ApprovalRequest.objects.create(
            user=owner, ad=ad, kind=kind, amount=amount, payload=payload or {}, asked_by=actor.kind, staff=actor.staff,
            note=note[:300], expires_at=timezone.now() + datetime.timedelta(hours=APPROVAL_HOURS))
        record(owner, actor, f"ask:{kind}", ad, amount=amount, text=note)
        _notify(owner, say(owner, "ask", who=say(owner, f"who_{actor.kind if actor.kind in ('ai', 'staff') else 'staff'}"),
                           what=say(owner, f"what_{kind}"), ad=ad.headline, amount=amount))
    return req


def expire_old():
    return ApprovalRequest.objects.filter(status="pending", expires_at__lt=timezone.now()).update(status="expired")


def pending(owner=None):
    expire_old()
    qs = ApprovalRequest.objects.filter(status="pending").select_related("ad", "staff", "user")
    return qs.filter(user=owner) if owner is not None else qs


def approval_payload(r):
    return {
        "id": r.id, "kind": r.kind, "amount": r.amount, "payload": r.payload, "asked_by": r.asked_by, "note": r.note,
        "status": r.status, "error": r.error, "created_at": r.created_at, "expires_at": r.expires_at,
        "ad": {"id": r.ad_id, "headline": r.ad.headline, "daily_budget": r.ad.daily_budget, "days": r.ad.days,
               "picture": next((c.file.url for c in r.ad.creatives.all() if c.chosen), None)},
        "owner": {"id": r.user_id, "name": r.user.first_name},
    }


def decide(owner, req_id, approve):
    expire_old()
    req = ApprovalRequest.objects.select_related("ad").filter(pk=req_id, user=owner).first()
    if req is None:
        raise AppError("not_found", "Not found.", status_code=404)
    if req.status != "pending":
        raise AppError("not_pending", "This request was already answered or has expired.", status_code=409)
    req.decided_at = timezone.now()
    if not approve:
        req.status = "declined"
        req.save(update_fields=["status", "decided_at"])
        record(owner, OWNER, f"decline:{req.kind}", req.ad, amount=req.amount)
        return req
    conn = connection(owner, OWNER)
    ad = req.ad
    try:
        if req.kind == "launch":
            _check_account(conn)
            _check_money(owner, conn, ad.total_budget)
            _do_launch(owner, OWNER, ad, conn)
        elif req.kind == "resume":
            rest = max(0, ad.total_budget - (ad.spent or 0))
            _check_money(owner, conn, rest)
            _do_resume(owner, OWNER, ad, conn, rest)
        else:
            daily, days = int(req.payload.get("daily_budget", ad.daily_budget)), int(req.payload.get("days", ad.days))
            _check_money(owner, conn, max(0, daily * days - ad.total_budget))
            _do_budget(owner, OWNER, ad, conn, daily, days)
    except AppError as exc:
        req.status, req.error = "failed", str(exc.detail)[:300]
        req.save(update_fields=["status", "error", "decided_at"])
        raise
    req.status = "approved"
    req.save(update_fields=["status", "decided_at"])
    return req


# --- Staff ----------------------------------------------------------------------------------------------------

def owners_overview():
    """Every owner who connected Facebook: health, money against the limit, running ads, waiting approvals, alerts."""
    out = []
    week = timezone.now() - datetime.timedelta(days=7)
    for conn in MetaConnection.objects.exclude(token_enc="").select_related("user", "user__business"):
        owner = conn.user
        biz = getattr(owner, "business", None)
        out.append({
            "owner_id": owner.id, "name": owner.first_name, "shop": getattr(biz, "shop_name", "") or "", "city": getattr(biz, "city", "") or "",
            "ad_account": conn.ad_account_name, "page": conn.page_name, "agreed": bool(conn.consent_at),
            "approval_mode": approval_mode(conn), "checks_ok": conn.checks_ok, "checks": conn.checks,
            "money": money(owner, conn) if conn.consent_at else None,
            "running": owner.ad_campaigns.filter(status="launched", launch_mode="meta").count(),
            "waiting_approval": ApprovalRequest.objects.filter(user=owner, status="pending").count(),
            "alerts_week": AdAction.objects.filter(user=owner, action__startswith="alert:", created_at__gte=week).count(),
        })
    return out


def owner_for(owner_id):
    from apps.accounts.models import User
    owner = User.objects.filter(pk=owner_id).first()
    if owner is None or not MetaConnection.objects.filter(user=owner).exists():
        raise AppError("not_found", "No connected owner with that id.", status_code=404)
    return owner


def ad_for(ad_id, owner=None):
    ad = AdCampaign.objects.select_related("user").filter(pk=ad_id).first()
    if ad is None or (owner is not None and ad.user_id != owner.id):
        raise AppError("not_found", "No ad with that id.", status_code=404)
    return ad


def emergency(actor, on, reason=""):
    """On: pause every running Meta ad for every owner and block launches. Off: allow launches again (ads stay paused)."""
    from apps.core.models import SiteConfig
    cfg = SiteConfig.get()
    cfg.meta_emergency_stop = bool(on)
    cfg.save(update_fields=["meta_emergency_stop"])
    paused = 0
    if on:
        owners = {ad.user for ad in AdCampaign.objects.filter(status="launched", launch_mode="meta").select_related("user")}
        for owner in owners:
            try:
                paused += stop_all(owner, actor, reason or "Growth Pilot paused all ads for a check.")["paused"]
            except AppError:
                log.exception("emergency stop failed for owner %s", owner.pk)
    log.warning("meta emergency stop %s by %s: %s (%s ads paused)", "ON" if on else "OFF", actor.kind, reason, paused)
    return {"on": cfg.meta_emergency_stop, "paused": paused}


def owner_status(owner):
    """What the owner's Facebook card shows."""
    conn = MetaConnection.objects.filter(user=owner).first()
    if conn is None:
        return None
    return {
        "checks": [{"key": k, "ok": bool(conn.checks.get(k)), "fix_url": meta.FIX_URLS.get(k, "")} for k in CHECKS] if conn.checks else [],
        "checks_ok": conn.checks_ok, "checked_at": conn.checked_at,
        "limit": conn.monthly_limit, "approval_mode": approval_mode(conn), "agreed_at": conn.consent_at, "agreed_text": conn.consent_text,
        "can_run": conn.can_run, "money": money(owner, conn) if conn.consent_at else None, "token_kind": conn.token_kind,
        "consent_preview": {m: consent_text(conn, conn.monthly_limit or 5000, m) for m in CONSENT} if conn.ready else None,
        "waiting": pending(owner).count(), "emergency": emergency_on(), "autopilot": settings.META_AUTOPILOT,
    }


def disconnect(owner, stop_ads):
    if stop_ads and MetaConnection.objects.filter(user=owner).exclude(token_enc="").exists():
        stop_all(owner, OWNER, "Disconnected")
    ApprovalRequest.objects.filter(user=owner, status="pending").update(status="expired")
    record(owner, OWNER, "disconnect", stopped=bool(stop_ads))
    MetaConnection.objects.filter(user=owner).delete()


def gone_from_meta(fb_user_id, why, forget=False):
    """Meta told us the owner removed Growth Pilot (deauthorize) or asked for their data to be deleted (forget:
    the Meta ids on their ads go too). The token goes with the connection either way."""
    n = 0
    for conn in MetaConnection.objects.filter(fb_user_id=str(fb_user_id)).select_related("user"):
        owner = conn.user
        ApprovalRequest.objects.filter(user=owner, status="pending").update(status="expired")
        record(owner, SYSTEM, f"alert:{why}", text="Facebook access was removed from Facebook's side.")
        ads = owner.ad_campaigns.filter(Q(status__in=LIVE) | Q(status="draft"), launch_mode="meta")
        ads.update(meta_status="DISCONNECTED")
        if forget:
            owner.ad_campaigns.update(meta_ids={})
            AdCreative.objects.filter(ad__user=owner).update(meta_ref="")
        conn.delete()
        n += 1
    return n
