"""v2 endpoints for Facebook, product photos and ad pictures.

    GET    /api/meta                     connection status (+ ?choices=1: the owner's ad accounts and Pages)
    GET    /api/meta/connect             the Facebook Login link
    GET    /api/meta/callback            Facebook sends the owner back here (browser redirect, then /app/meta)
    POST   /api/meta/select              {ad_account_id, page_id}
    DELETE /api/meta                     disconnect
    GET    /api/photos   POST /api/photos (multipart "image")   DELETE /api/photos/<id>
    POST   /api/ads/<id>/creatives       multipart "file", kind=image|video, chosen=1
    POST   /api/ads/<id>/creatives/<cid>/choose      DELETE /api/ads/<id>/creatives/<cid>
    POST   /api/ads/<id>/meta            {action: launch|pause|resume|stop|sync|budget, confirm?, daily_budget?, days?}
    POST   /api/meta/check               run the account check again
    POST   /api/meta/consent             {monthly_limit, approval_mode: each|auto, agree: true}
    GET    /api/meta/activity            the last actions on the owner's ads (by them, the AI or the team)
    GET    /api/meta/ads                 every campaign on the ad account (also ones made in Ads Manager) + this month
    POST   /api/meta/campaigns/<id>/pause pause any campaign on the ad account
    POST   /api/meta/stop-all            pause every running ad
    DELETE /api/meta?stop=1              disconnect (and pause running ads first)
    GET    /api/approvals                requests from the AI or the team, waiting for the owner
    POST   /api/approvals/<id>           {approve: true|false}
    POST   /api/meta/deauthorize         Meta: the owner removed Growth Pilot in Facebook (signed_request)
    POST   /api/meta/data-deletion       Meta: the owner asked for their data to be deleted (signed_request)
    GET    /api/meta/deletion/<code>     the status page Meta links to
All the rules live in apps/marketing/connector.py.
"""
import logging

from django.http import HttpResponseRedirect, JsonResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST
from rest_framework.decorators import api_view
from rest_framework.response import Response

from apps.core.api import AppError
from apps.core.models import track

from . import connector, meta
from .connector import OWNER
from .models import AdCampaign, AdCreative, MetaConnection, ProductPhoto

log = logging.getLogger("growthpilot")

IMAGE_EXT = ("png", "jpg", "jpeg", "webp")
VIDEO_EXT = ("mp4", "mov", "webm")
MAX_PHOTOS = 12


def _plan(user):
    from apps.growth.views import require_plan
    return require_plan(user)


def _member(user):
    from apps.growth.views import require_member
    return require_member(user)


def _interview(user):
    """Photos come with describing the business, before any plan (they are used for the first ad)."""
    from apps.growth.views import require_interview
    return require_interview(user)


def _ext(f):
    return f.name.rsplit(".", 1)[-1].lower() if "." in f.name else ""


def connection_payload(user, with_choices=False):
    conn = MetaConnection.objects.filter(user=user).first()
    out = {"configured": meta.configured(), "test_mode": meta.fake(), "connected": bool(conn and conn.token_enc), "ready": bool(conn and conn.ready),
           "connector": connector.owner_status(user)}
    if conn:
        out.update({"name": conn.fb_name, "ad_account": {"id": conn.ad_account_id, "name": conn.ad_account_name, "currency": conn.currency} if conn.ad_account_id else None,
                    "page": {"id": conn.page_id, "name": conn.page_name} if conn.page_id else None, "whatsapp": conn.whatsapp_number,
                    "expires_at": conn.token_expires_at})
        if with_choices and conn.token_enc:
            out["choices"] = meta.choices(conn)
    return out


@api_view(["GET", "DELETE"])
def meta_status(request):
    _member(request.user)
    if request.method == "DELETE":
        connector.disconnect(request.user, stop_ads=request.GET.get("stop") == "1")
        track("meta_disconnected", request.user)
        return Response(connection_payload(request.user))
    return Response(connection_payload(request.user, with_choices=request.GET.get("choices") == "1"))


@api_view(["GET"])
def meta_connect(request):
    _plan(request.user)
    if not meta.configured():
        raise AppError("meta_not_configured", "The Meta connection is not set up yet. Use the step-by-step launch for now.", status_code=409)
    return Response({"url": meta.login_url(request)})


def meta_callback(request):
    """Facebook sends the browser here after the owner allows (or cancels)."""
    if not request.user.is_authenticated:
        return HttpResponseRedirect("/start?next=/app/meta")
    state = request.session.pop("meta_state", None)
    if request.GET.get("error") or not request.GET.get("code"):
        return HttpResponseRedirect("/app/meta?error=cancelled")
    if not state or state != request.GET.get("state"):
        return HttpResponseRedirect("/app/meta?error=state")
    try:
        token, expires = meta.exchange_code(request, request.GET["code"])
        me = meta.Graph(token).get("me", fields="id,name")
    except AppError as exc:
        log.warning("meta connect failed: %s", exc.detail)
        return HttpResponseRedirect("/app/meta?error=facebook")
    conn, _ = MetaConnection.objects.get_or_create(user=request.user)
    conn.fb_user_id, conn.fb_name = str(me.get("id", "")), str(me.get("name", ""))[:120]
    conn.token_enc, conn.token_expires_at, conn.token_kind = meta.seal(token), expires, meta.token_kind()
    conn.save()
    track("meta_connected", request.user)
    return HttpResponseRedirect("/app/meta?connected=1")


@api_view(["POST"])
def meta_select(request):
    _plan(request.user)
    conn = getattr(request.user, "meta", None)
    if conn is None or not conn.token_enc:
        raise AppError("meta_reconnect", "Please connect your Meta account first.", status_code=409)
    found = meta.choices(conn)
    acc = next((a for a in found["ad_accounts"] if a["id"] == str(request.data.get("ad_account_id"))), None)
    page = next((p for p in found["pages"] if p["id"] == str(request.data.get("page_id"))), None)
    if acc is None:
        raise AppError("bad_ad_account", "Pick one of your ad accounts.")
    if page is None:
        raise AppError("bad_page", "Pick one of your Facebook Pages.")
    conn.ad_account_id, conn.ad_account_name, conn.currency = acc["id"], acc["name"][:120], acc["currency"][:8]
    conn.page_id, conn.page_name, conn.whatsapp_number = page["id"], page["name"][:120], page["whatsapp"][:20]
    conn.checks = {}
    conn.save()
    try:
        connector.check_account(request.user, OWNER)  # the account check runs straight away
    except AppError as exc:
        log.warning("account check failed: %s", exc.detail)
    return Response(connection_payload(request.user))


@api_view(["POST"])
def meta_check(request):
    _member(request.user)
    connector.check_account(request.user, OWNER)
    return Response(connection_payload(request.user))


@api_view(["POST"])
def meta_consent(request):
    """The owner allows Growth Pilot (the app, the AI and the team) to run ads, within a monthly limit."""
    _plan(request.user)
    if request.data.get("agree") is not True:
        raise AppError("agree_required", "Tick the box to allow Growth Pilot to run your ads.")
    try:
        limit = int(str(request.data.get("monthly_limit") or "").replace(",", ""))
    except ValueError:
        raise AppError("bad_limit", "Type your monthly limit in rupees.") from None
    connector.give_consent(request.user, limit, request.data.get("approval_mode") or "each", request.data.get("shown_text"))
    return Response(connection_payload(request.user))


@api_view(["GET"])
def meta_activity(request):
    _member(request.user)
    return Response({"activity": connector.activity(request.user, limit=30)})


@api_view(["POST"])
def meta_stop_all(request):
    _member(request.user)
    out = connector.stop_all(request.user, OWNER, "Stopped by you")
    return Response(out | connection_payload(request.user))


@api_view(["GET"])
def approvals(request):
    _member(request.user)
    return Response({"approvals": [connector.approval_payload(r) for r in connector.pending(request.user)]})


@api_view(["POST"])
def approval_detail(request, pk):
    from .views import ad_payload
    approve = request.data.get("approve") is True
    (_plan if approve else _member)(request.user)
    req = connector.decide(request.user, pk, approve)
    return Response({"approval": connector.approval_payload(req), "ad": ad_payload(req.ad)})


# --- Meta's calls to us -------------------------------------------------------------------------------

@csrf_exempt
@require_POST
def meta_deauthorize(request):
    data = meta.parse_signed_request(request.POST.get("signed_request"))
    if not data:
        return JsonResponse({"error": "bad signed_request"}, status=400)
    n = connector.gone_from_meta(data.get("user_id", ""), "deauthorized")
    log.warning("meta deauthorize for %s: %s connections removed", data.get("user_id"), n)
    return JsonResponse({"ok": True})


@csrf_exempt
@require_POST
def meta_data_deletion(request):
    """Meta's data deletion request: delete the token and Meta ids we hold, answer with a status link and code."""
    import hashlib
    data = meta.parse_signed_request(request.POST.get("signed_request"))
    if not data:
        return JsonResponse({"error": "bad signed_request"}, status=400)
    uid = str(data.get("user_id", ""))
    connector.gone_from_meta(uid, "data_deletion", forget=True)
    code = hashlib.sha256(f"del:{uid}".encode()).hexdigest()[:16]
    from .views import site_url
    return JsonResponse({"url": site_url(request, f"/api/meta/deletion/{code}"), "confirmation_code": code})


def meta_deletion_status(request, code):
    return JsonResponse({"confirmation_code": code, "status": "deleted",
                         "message": "Growth Pilot deleted the Facebook access token and Meta ids it held for this account."})


# --- Product photos ---------------------------------------------------------------------------------

def photo_payload(p):
    return {"id": p.id, "url": p.image.url, "label": p.label}


@api_view(["GET", "POST"])
def photos(request):
    _interview(request.user)
    if request.method == "POST":
        f = request.FILES.get("image")
        if f is None or _ext(f) not in IMAGE_EXT or f.size > 8 * 1024 * 1024:
            raise AppError("bad_photo", "Please choose a JPG, PNG or WEBP photo under 8 MB.")
        if request.user.product_photos.count() >= MAX_PHOTOS:
            raise AppError("too_many_photos", f"You can keep {MAX_PHOTOS} photos. Delete one first.")
        p = ProductPhoto.objects.create(user=request.user, image=f, label=str(request.data.get("label") or "")[:80])
        return Response(photo_payload(p), status=201)
    return Response({"photos": [photo_payload(p) for p in request.user.product_photos.all()]})


@api_view(["DELETE"])
def photo_detail(request, pk):
    _interview(request.user)
    p = get_object_or_404(ProductPhoto, pk=pk, user=request.user)
    p.image.delete(save=False)
    p.delete()
    return Response({"deleted": True})


# --- Ad pictures (posters and reels drawn on the phone) -----------------------------------------------

def creative_payload(c):
    return {"id": c.id, "kind": c.kind, "url": c.file.url, "chosen": c.chosen}


@api_view(["POST"])
def creatives(request, pk):
    _plan(request.user)
    ad = get_object_or_404(AdCampaign, pk=pk, user=request.user)
    f = request.FILES.get("file")
    kind = request.data.get("kind") if request.data.get("kind") in ("image", "video") else "image"
    allowed, cap = (VIDEO_EXT, 60) if kind == "video" else (IMAGE_EXT, 8)
    if f is None or _ext(f) not in allowed or f.size > cap * 1024 * 1024:
        raise AppError("bad_creative", "That file cannot be used for the ad.")
    if ad.creatives.count() >= 10:
        raise AppError("too_many_creatives", "This ad has 10 pictures. Delete one first.")
    c = AdCreative.objects.create(ad=ad, kind=kind, file=f)
    if str(request.data.get("chosen")) in ("1", "true") or not ad.creatives.filter(chosen=True).exists():
        ad.creatives.update(chosen=False)
        AdCreative.objects.filter(pk=c.pk).update(chosen=True)
        c.chosen = True
    return Response(creative_payload(c), status=201)


@api_view(["POST", "DELETE"])
def creative_detail(request, pk, cid):
    _plan(request.user)
    c = get_object_or_404(AdCreative, pk=cid, ad__pk=pk, ad__user=request.user)
    if request.method == "DELETE":
        was = c.chosen
        c.file.delete(save=False)
        c.delete()
        if was:
            nxt = AdCreative.objects.filter(ad__pk=pk).first()
            if nxt:
                AdCreative.objects.filter(pk=nxt.pk).update(chosen=True)
        return Response({"deleted": True})
    AdCreative.objects.filter(ad__pk=pk).update(chosen=False)
    AdCreative.objects.filter(pk=c.pk).update(chosen=True)
    return Response({"chosen": c.id})


# --- Running the ad on Meta -------------------------------------------------------------------------

@api_view(["POST"])
def ad_meta(request, pk):
    """launch (needs confirm=true: the owner saw the ad and the amount), pause, resume, stop, sync or budget.
    The owner acts directly; the money rules still apply (apps/marketing/connector.py)."""
    from .views import ad_payload
    action = request.data.get("action")
    # After the trial the owner can still pause, stop and check ads already on Facebook; launching needs a plan.
    (_plan if action in ("launch", "resume", "budget") else _member)(request.user)
    ad = get_object_or_404(AdCampaign, pk=pk, user=request.user)
    if action == "launch":
        if ad.status in ("launched", "paused") and (ad.meta_ids or {}).get("campaign_id"):
            raise AppError("already_live", "This ad is already live on Meta.")
        if request.data.get("confirm") is not True:
            raise AppError("confirm_required", "Check the ad and the amount, then tap Launch.")
        if not meta.configured():
            raise AppError("meta_not_configured", "The Meta connection is not set up yet. Use the step-by-step launch for now.", status_code=409)
        if not MetaConnection.objects.filter(user=request.user).exclude(token_enc="").exists():
            raise AppError("meta_not_connected", "Connect your Meta account first.", status_code=409)
        connector.launch(request.user, OWNER, ad)
    elif action in ("pause", "stop"):
        connector.pause(request.user, OWNER, ad, end=action == "stop")
    elif action == "resume":
        connector.resume(request.user, OWNER, ad)
    elif action == "budget":
        connector.change_budget(request.user, OWNER, ad, request.data.get("daily_budget"), request.data.get("days"))
    elif action == "sync":
        connector.results(request.user, OWNER, ad)
    else:
        raise AppError("bad_action", "Unknown action.")
    ad.refresh_from_db()
    return Response(ad_payload(ad))


# --- Every ad on the owner's Meta ad account ----------------------------------------------------------------------

def _account_payload(user, conn, data):
    ours = {str((a.meta_ids or {}).get("campaign_id")): a for a in user.ad_campaigns.exclude(meta_ids={})}
    for c in data["campaigns"]:
        mine = ours.get(c["id"])
        c["ad"] = mine.id if mine else None
        c["headline"] = mine.headline if mine else ""
        c["ads_manager_url"] = meta.ads_manager_url(conn, c["id"])
    data["ads_manager_url"] = meta.ads_manager_url(conn)
    return data


@api_view(["GET"])
def meta_ads(request):
    """GET /api/meta/ads (?fresh=1): this month on the whole ad account, and every campaign on it with its results,
    including ads made in Meta's own Ads Manager (marked with ad: null). Kept for 10 minutes to spare Meta's limits."""
    from django.core.cache import cache
    _member(request.user)
    conn = connector.connection(request.user, OWNER, need_consent=False)
    key = f"meta-ads:{request.user.pk}"
    data = None if request.GET.get("fresh") else cache.get(key)
    if data is None:
        data = meta.account(conn)
        data["synced_at"] = timezone.now().isoformat()
        cache.set(key, data, 600)
    return Response(_account_payload(request.user, conn, data))


@api_view(["POST"])
def meta_campaign_pause(request, cid):
    """POST /api/meta/campaigns/<id>/pause: pause any campaign on the owner's ad account, also one made outside
    Growth Pilot. Pausing only saves money, so it is always allowed; turning those back on is done in Ads Manager
    (their spend is outside the Growth Pilot monthly limit)."""
    from django.core.cache import cache
    from .views import ad_payload
    _member(request.user)
    conn = connector.connection(request.user, OWNER, need_consent=False)
    mine = next((a for a in request.user.ad_campaigns.exclude(meta_ids={}) if str(a.meta_ids.get("campaign_id")) == str(cid)), None)
    if mine:
        connector.pause(request.user, OWNER, mine)
    else:
        if not meta.campaign_account_ok(conn, cid):
            raise AppError("not_found", "That campaign is not on your ad account.", status_code=404)
        meta.pause_campaign(conn, cid)
        connector.record(request.user, OWNER, "pause", None, text=str(request.data.get("name") or cid)[:120], campaign=str(cid))
    cache.delete(f"meta-ads:{request.user.pk}")
    return Response({"ok": True, "ad": ad_payload(mine) if mine else None})
