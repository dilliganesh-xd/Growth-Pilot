"""Meta (Facebook & Instagram) for v2: the owner connects Facebook once, then the app runs their ads.

    connect      Facebook Login: the owner allows Growth Pilot to manage ads for their ad account and Page.
                 We keep a long-lived token (encrypted) and their chosen ad account, Page and WhatsApp number.
    launch       a Click-to-WhatsApp ad on the owner's own ad account: campaign (Engagement) -> ad set (budget,
                 audience, WhatsApp as the destination) -> creative (their chosen poster or reel) -> ad.
                 Meta bills the owner's ad account directly; no money passes through Growth Pilot.
    pause/resume/stop, and sync: spend, reach and WhatsApp chats, plus Meta's review status.

Without META_APP_ID / META_APP_SECRET the app falls back to the guided launch (the owner pastes the ad into Meta).
Until Meta's app review approves ads_management for the app, only the app's admins and testers can connect.

META_FAKE=1 runs everything against a pretend Meta (apps/marketing/meta_fake.py): Connect comes straight back,
ads are "created" and nothing reaches Facebook. For trying the whole flow on a laptop.
META_TOKEN_KIND=system: the Facebook Login for Business configuration gives a business system-user token, which
does not expire (no 60-day reconnect). Otherwise the user token is exchanged for a long-lived (about 60 days) one.
The money rules, approvals and activity log live one level up, in apps/marketing/connector.py.

NOTE: the Graph API calls follow Meta's Marketing API docs (v27.0, checked December 2026) but have only run against
the fake in tests. Before inviting owners, run `python manage.py meta_check <phone>` with your own connected account:
it builds a real ad on Meta, paused, checks every step and deletes it again (nothing is spent).
"""
import base64
import datetime
import hashlib
import json
import logging
import secrets
from urllib.parse import urlencode

from django.conf import settings
from django.utils import timezone

from apps.core.api import AppError

log = logging.getLogger("growthpilot")

ADS_MANAGER_URL = "https://adsmanager.facebook.com/adsmanager/manage/campaigns"
SCOPES = ["ads_management", "ads_read", "business_management", "pages_show_list", "pages_read_engagement", "pages_manage_ads"]


def fake():
    return bool(getattr(settings, "META_FAKE", False))


def configured():
    return fake() or bool(getattr(settings, "META_APP_ID", "") and getattr(settings, "META_APP_SECRET", ""))


def version():
    return getattr(settings, "META_GRAPH_VERSION", "v27.0")


# --- The token, encrypted at rest ---------------------------------------------------------------------

def _fernet():
    from cryptography.fernet import Fernet
    key = base64.urlsafe_b64encode(hashlib.sha256(f"meta-token:{settings.SECRET_KEY}".encode()).digest())
    return Fernet(key)


def seal(token):
    return _fernet().encrypt(token.encode()).decode()


def unseal(value):
    from cryptography.fernet import InvalidToken
    try:
        return _fernet().decrypt(value.encode()).decode()
    except (InvalidToken, ValueError):
        return ""


# --- Graph API --------------------------------------------------------------------------------------

class Graph:
    """A small Graph API client. Errors become AppError("meta_error") with Meta's own words for the owner."""

    def __init__(self, token=""):
        self.token = token

    @property
    def base(self):
        return f"https://graph.facebook.com/{version()}"

    def _send(self, method, path, params=None, data=None, files=None):
        if fake():
            from .meta_fake import FAKE
            return FAKE(self, method, path, params, data, files)
        import requests
        params = dict(params or {})
        if self.token:
            (data if method == "POST" and data is not None else params)["access_token"] = self.token
        try:
            r = requests.request(method, f"{self.base}/{path.lstrip('/')}", params=params, data=data, files=files, timeout=60)
        except requests.RequestException as exc:
            raise AppError("meta_unreachable", "Could not reach Facebook. Please try again.", status_code=502) from exc
        try:
            body = r.json()
        except ValueError:
            body = {}
        if r.status_code >= 400 or "error" in body:
            err = body.get("error") or {}
            msg = err.get("error_user_msg") or err.get("message") or "Facebook did not accept this."
            if err.get("code") == 190:  # the token expired or was taken back
                raise AppError("meta_reconnect", "Your Facebook connection has expired. Please connect again.", status_code=409)
            log.warning("meta %s %s -> %s %s", method, path, r.status_code, err)
            raise AppError("meta_error", msg, status_code=502)
        return body

    def get(self, path, **params):
        return self._send("GET", path, params=params)

    def delete(self, path):
        return self._send("DELETE", path)

    def post(self, path, data=None, files=None):
        def form(v):
            if isinstance(v, bool):
                return "true" if v else "false"
            return json.dumps(v) if isinstance(v, (dict, list)) else v
        return self._send("POST", path, data={k: form(v) for k, v in (data or {}).items()}, files=files)


def graph_for(conn):
    token = unseal(conn.token_enc) if conn and conn.token_enc else ""
    if not token:
        raise AppError("meta_reconnect", "Please connect Facebook again.", status_code=409)
    return Graph(token)


# --- Connect (Facebook Login) -------------------------------------------------------------------------

def redirect_uri(request):
    base = (getattr(settings, "SITE_URL", "") or "").rstrip("/")
    return f"{base}/api/meta/callback" if base else request.build_absolute_uri("/api/meta/callback")


def login_url(request):
    state = secrets.token_urlsafe(24)
    request.session["meta_state"] = state
    if fake():  # no Facebook screen: straight back, on the same site the owner is on
        return f"/api/meta/callback?{urlencode({'code': 'fake', 'state': state})}"
    q = {"client_id": settings.META_APP_ID, "redirect_uri": redirect_uri(request), "state": state, "response_type": "code"}
    if getattr(settings, "META_LOGIN_CONFIG_ID", ""):
        q["config_id"] = settings.META_LOGIN_CONFIG_ID  # Facebook Login for Business: the permissions live in the config
    else:
        q["scope"] = ",".join(SCOPES)
    return f"https://www.facebook.com/{version()}/dialog/oauth?{urlencode(q)}"


def token_kind():
    return "system" if getattr(settings, "META_TOKEN_KIND", "user") == "system" else "user"


def exchange_code(request, code):
    """Code -> token. A business system-user token (Login for Business set up that way) does not expire;
    a user token is exchanged for a long-lived one (about 60 days). Returns (token, expires_at)."""
    g = Graph()
    short = g.get("oauth/access_token", client_id=settings.META_APP_ID, client_secret=settings.META_APP_SECRET,
                  redirect_uri=redirect_uri(request), code=code)
    if token_kind() == "system":
        return short["access_token"], None
    long = g.get("oauth/access_token", grant_type="fb_exchange_token", client_id=settings.META_APP_ID,
                 client_secret=settings.META_APP_SECRET, fb_exchange_token=short["access_token"])
    expires = long.get("expires_in")
    return long["access_token"], (timezone.now() + datetime.timedelta(seconds=int(expires))) if expires else None


def choices(conn):
    """The owner's ad accounts and Pages (with the WhatsApp number linked to each Page)."""
    g = graph_for(conn)
    accounts = g.get("me/adaccounts", fields="id,account_id,name,currency,account_status", limit=50).get("data", [])
    pages = g.get("me/accounts", fields="id,name,whatsapp_number", limit=50).get("data", [])
    return {
        "ad_accounts": [{"id": a.get("account_id") or str(a.get("id", "")).removeprefix("act_"), "name": a.get("name", ""),
                         "currency": a.get("currency", ""), "active": a.get("account_status") == 1} for a in accounts],
        "pages": [{"id": p["id"], "name": p.get("name", ""), "whatsapp": p.get("whatsapp_number", "") or ""} for p in pages],
    }


# --- Launch --------------------------------------------------------------------------------------------

def _city_key(g, city):
    if not city:
        return None
    rows = g.get("search", type="adgeolocation", location_types='["city"]', q=city, country_code="IN", limit=1).get("data", [])
    return rows[0]["key"] if rows else None


def _interest_ids(g, names):
    out = []
    for name in names:
        rows = g.get("search", type="adinterest", q=name.replace("_", " "), limit=1).get("data", [])
        if rows:
            out.append({"id": rows[0]["id"], "name": rows[0].get("name", name)})
    return out


def targeting(g, ad):
    key = _city_key(g, ad.location)
    if not key:
        # Never fall back to all of India: a local shop would pay for people who can never visit.
        raise AppError("place_not_found", f"Meta could not find the place \"{ad.location}\". Try the nearest city name.")
    geo = {"cities": [{"key": key, "radius": max(10, min(80, ad.radius_km)), "distance_unit": "kilometer"}]}
    # Advantage audience off: Meta keeps to the owner's city, ages and interests (Meta asks for the choice either way).
    t = {"geo_locations": geo, "age_min": ad.age_min, "age_max": ad.age_max,
         "publisher_platforms": ad.platforms or ["facebook", "instagram"], "targeting_automation": {"advantage_audience": 0}}
    if ad.gender in ("women", "men"):
        t["genders"] = [2] if ad.gender == "women" else [1]
    interests = _interest_ids(g, ad.interests)
    if interests:
        t["flexible_spec"] = [{"interests": interests}]
    return t


def _wait_for_video(g, video_id, seconds=120):
    """Meta processes an uploaded video before an ad can use it."""
    import time
    if fake():
        return
    waited = 0
    while waited < seconds:
        status = (g.get(video_id, fields="status").get("status") or {}).get("video_status", "")
        if status == "ready":
            return
        if status == "error":
            raise AppError("meta_video_error", "Facebook could not use this video. Please choose a poster instead.", status_code=502)
        time.sleep(5)
        waited += 5
    raise AppError("meta_video_slow", "Facebook is still preparing the video. Please try again in a few minutes.", status_code=502)


def _video_thumb(g, video_id):
    """A cover picture for a video ad when there is no poster: Meta's own frame from the video."""
    if fake():
        return ""
    rows = g.get(f"{video_id}/thumbnails", fields="uri,is_preferred").get("data", [])
    best = next((r for r in rows if r.get("is_preferred")), rows[0] if rows else {})
    return best.get("uri", "")


def _upload(g, act, creative):
    """Sends the poster (image hash) or reel (video id) to the owner's ad account, once."""
    if creative.meta_ref:
        return creative.meta_ref
    creative.file.open("rb")
    try:
        if creative.kind == "video":
            ref = g.post(f"{act}/advideos", files={"source": (creative.file.name.rsplit("/", 1)[-1], creative.file.file)})["id"]
            _wait_for_video(g, ref)
        else:
            body = g.post(f"{act}/adimages", files={"filename": (creative.file.name.rsplit("/", 1)[-1], creative.file.file)})
            ref = next(iter(body["images"].values()))["hash"]
    finally:
        creative.file.close()
    creative.meta_ref = ref
    creative.save(update_fields=["meta_ref"])
    return ref


def launch(ad, conn):
    """Creates the Click-to-WhatsApp ad on the owner's account and starts it. Returns the Meta ids."""
    return create(ad, conn, active=True)


def create(ad, conn, active=False):
    """Creates the Click-to-WhatsApp ad on the owner's account. With active=False the campaign stays paused
    (a draft on Meta that spends nothing until `set_status(ad, conn, "ACTIVE")`). Returns the Meta ids."""
    if not conn or not conn.ready:
        raise AppError("meta_not_connected", "Connect Facebook first.", status_code=409)
    creative = ad.creatives.filter(chosen=True).first() or ad.creatives.first()
    if creative is None:
        raise AppError("creative_required", "Make the ad picture first.")
    g = graph_for(conn)
    act = f"act_{conn.ad_account_id}"
    who = targeting(g, ad)  # first: an unknown place stops here, before anything is made on the owner's account
    ref = _upload(g, act, creative)
    poster = ad.creatives.filter(kind="image").exclude(pk=creative.pk).first() if creative.kind == "video" else None
    thumb = _upload(g, act, poster) if poster else None

    start = timezone.localtime(timezone.now()) + datetime.timedelta(minutes=15)
    if ad.start_date and ad.start_date > start.date():
        start = timezone.make_aware(datetime.datetime.combine(ad.start_date, datetime.time(9, 0)))
    end = start + datetime.timedelta(days=ad.days)
    name = f"Growth Pilot: {ad.headline}"[:100]

    # Ad set budgets (not a shared campaign budget): Meta now asks for is_adset_budget_sharing_enabled either way.
    campaign = g.post(f"{act}/campaigns", {"name": name, "objective": "OUTCOME_ENGAGEMENT", "status": "ACTIVE" if active else "PAUSED",
                                           "special_ad_categories": [], "buying_type": "AUCTION",
                                           "is_adset_budget_sharing_enabled": False})
    adset = g.post(f"{act}/adsets", {
        "name": name, "campaign_id": campaign["id"], "daily_budget": ad.daily_budget * 100,
        "billing_event": "IMPRESSIONS", "optimization_goal": "CONVERSATIONS", "bid_strategy": "LOWEST_COST_WITHOUT_CAP",
        "destination_type": "WHATSAPP", "promoted_object": {"page_id": conn.page_id},
        "targeting": who, "start_time": start.isoformat(), "end_time": end.isoformat(), "status": "ACTIVE",
    })
    # The customer's first message, already typed when WhatsApp opens (the owner can change it on the ad).
    welcome = {"type": "VISUAL_EDITOR", "version": 2, "landing_screen_type": "welcome_message", "media_type": "text",
               "text_format": {"customer_action_type": "autofill_message",
                               "message": {"autofill_message": {"content": ad.whatsapp_text or "Hi! I saw your ad."},
                                           "text": "Hello! Thanks for your message. How can we help?"}}}
    cta = {"type": "WHATSAPP_MESSAGE", "value": {"app_destination": "WHATSAPP"}}
    if creative.kind == "video":
        cover = {"image_hash": thumb} if thumb else {"image_url": _video_thumb(g, ref)}
        story = {"page_id": conn.page_id, "video_data": {"video_id": ref, "message": ad.primary_text, "title": ad.headline,
                                                         "call_to_action": cta, "page_welcome_message": welcome, **cover}}
    else:
        story = {"page_id": conn.page_id, "link_data": {"image_hash": ref, "message": ad.primary_text, "name": ad.headline,
                                                        "link": "https://api.whatsapp.com/send", "call_to_action": cta,
                                                        "page_welcome_message": welcome}}
    made_creative = g.post(f"{act}/adcreatives", {"name": name, "object_story_spec": story})
    made_ad = g.post(f"{act}/ads", {"name": name, "adset_id": adset["id"], "creative": {"creative_id": made_creative["id"]}, "status": "ACTIVE"})
    return {"campaign_id": campaign["id"], "adset_id": adset["id"], "creative_id": made_creative["id"], "ad_id": made_ad["id"]}


def set_status(ad, conn, status):
    """ACTIVE or PAUSED, for the whole campaign."""
    cid = (ad.meta_ids or {}).get("campaign_id")
    if not cid:
        raise AppError("not_on_meta", "This ad was not launched through Growth Pilot.")
    graph_for(conn).post(cid, {"status": status})


def set_budget(ad, conn, daily_budget, days):
    """New daily budget (rupees) and number of days, on the ad set."""
    sid = (ad.meta_ids or {}).get("adset_id")
    if not sid:
        raise AppError("not_on_meta", "This ad was not launched through Growth Pilot.")
    start = timezone.localtime(ad.launched_at) if ad.launched_at else timezone.localtime(timezone.now())
    end = start + datetime.timedelta(days=days)
    graph_for(conn).post(sid, {"daily_budget": daily_budget * 100, "end_time": end.isoformat()})


# --- Account check ------------------------------------------------------------------------------------

# Where the owner fixes each problem. NOTE: check these links during the first real test.
FIX_URLS = {
    "account_active": "https://business.facebook.com/settings/ad-accounts",
    "payment_method": "https://business.facebook.com/billing_hub/payment_settings",
    "currency_inr": "https://business.facebook.com/settings/ad-accounts",
    "whatsapp_linked": "https://www.facebook.com/settings/?tab=linked_whatsapp",
}


def account_check(conn):
    """{key: ok}: the ad account is active, has a card or UPI, bills in INR, and the Page has WhatsApp linked."""
    g = graph_for(conn)
    acc = g.get(f"act_{conn.ad_account_id}", fields="account_status,disable_reason,currency,funding_source_details,name")
    page = g.get(conn.page_id, fields="name,whatsapp_number")
    wa = str(page.get("whatsapp_number") or "")
    if wa and wa != conn.whatsapp_number:
        conn.whatsapp_number = wa[:20]
    return {
        "account_active": acc.get("account_status") == 1,
        "payment_method": bool(acc.get("funding_source_details")),
        "currency_inr": acc.get("currency") == "INR",
        "whatsapp_linked": bool(wa or conn.whatsapp_number),
    }


# --- Meta's own calls to us: deauthorize and data deletion -------------------------------------------------

def parse_signed_request(value):
    """Meta's signed_request (HMAC-SHA256 with the app secret) -> its payload, or None if it is not genuine."""
    import hmac
    try:
        sig_b64, payload_b64 = str(value or "").split(".", 1)
        sig = base64.urlsafe_b64decode(sig_b64 + "=" * (-len(sig_b64) % 4))
        payload = json.loads(base64.urlsafe_b64decode(payload_b64 + "=" * (-len(payload_b64) % 4)))
    except (ValueError, TypeError):
        return None
    secret = getattr(settings, "META_APP_SECRET", "") or ("fake-secret" if fake() else "")
    if not secret or not isinstance(payload, dict) or str(payload.get("algorithm", "")).upper() != "HMAC-SHA256":
        return None
    expected = hmac.new(secret.encode(), payload_b64.encode(), hashlib.sha256).digest()
    return payload if hmac.compare_digest(sig, expected) else None


MESSAGES = ("onsite_conversion.messaging_conversation_started_7d", "onsite_conversion.total_messaging_connection")
FIELDS = "spend,reach,impressions,frequency,inline_link_clicks,ctr,cpm,actions"


def _chats(row):
    acts = {a.get("action_type"): int(float(a.get("value") or 0)) for a in row.get("actions") or []}
    return next((acts[k] for k in MESSAGES if k in acts), 0)


def _num(row, key, kind=int):
    try:
        return kind(float(row.get(key) or 0))
    except (TypeError, ValueError):
        return kind(0)


def _row(row):
    """One Meta insights row -> the numbers the owner sees (rupees rounded)."""
    return {"spent": round(_num(row, "spend", float)), "reach": _num(row, "reach"), "impressions": _num(row, "impressions"),
            "clicks": _num(row, "inline_link_clicks"), "chats": _chats(row)}


def _all(g, path, **params):
    """Every page of a Graph list (insights by day can run past one page)."""
    out, page = [], g.get(path, limit=100, **params)
    for _ in range(10):
        out += page.get("data", [])
        after = ((page.get("paging") or {}).get("cursors") or {}).get("after")
        if not after or not (page.get("paging") or {}).get("next"):
            break
        page = g.get(path, limit=100, after=after, **params)
    return out


def results(g, campaign_id):
    """Meta's full results for one campaign: totals, each day, Facebook vs Instagram, and ages and genders."""
    path = f"{campaign_id}/insights"
    total = (g.get(path, fields=FIELDS, date_preset="maximum").get("data") or [{}])[0]
    def part(**params):  # a split Meta cannot give yet (a brand-new ad) must not hide the totals
        try:
            return _all(g, path, fields="spend,reach,impressions,inline_link_clicks,actions", date_preset="maximum", **params)
        except AppError as exc:
            log.warning("insights %s %s: %s", campaign_id, params, exc.detail)
            return []
    days, places, people = part(time_increment=1), part(breakdowns="publisher_platform"), part(breakdowns="age,gender")
    out = _row(total)
    out.update({"frequency": round(_num(total, "frequency", float), 2), "ctr": round(_num(total, "ctr", float), 2),
                "cpm": round(_num(total, "cpm", float))})
    return {
        "total": out,
        "days": [{"date": r.get("date_start", ""), **_row(r)} for r in days],
        "places": [{"place": str(r.get("publisher_platform") or "other"), **_row(r)} for r in places],
        "people": [{"age": str(r.get("age") or ""), "gender": str(r.get("gender") or "unknown"), **_row(r)} for r in people],
    }


def _issue_text(info):
    """Why Meta stopped or rejected the ad, in Meta's own words."""
    feedback = info.get("ad_review_feedback") or {}
    notes = [str(v) for part in feedback.values() if isinstance(part, dict) for v in part.values()]
    for issue in info.get("issues_info") or []:
        if isinstance(issue, dict) and (issue.get("error_message") or issue.get("error_summary")):
            notes.append(str(issue.get("error_message") or issue.get("error_summary")))
    return " ".join(notes)[:400]


def sync(ad, conn):
    """Spend, reach, chats and Meta's full results (by day, by place, by age and gender), plus the ad's delivery status
    and, when Meta rejects it or finds a problem, why."""
    ids = ad.meta_ids or {}
    if not ids.get("campaign_id"):
        return ad
    g = graph_for(conn)
    full = results(g, ids["campaign_id"])
    t = full["total"]
    ad.spent, ad.reach, ad.impressions = t["spent"], t["reach"], t["impressions"]
    ad.messages = t["chats"] or ad.messages or 0
    ad.insights = full
    if ids.get("ad_id"):
        info = g.get(ids["ad_id"], fields="effective_status,ad_review_feedback,issues_info")
        ad.meta_status = str(info.get("effective_status") or "")[:40]
        ad.review_note = _issue_text(info)
    ad.synced_at = timezone.now()
    ad.save(update_fields=["spent", "reach", "impressions", "messages", "meta_status", "review_note", "insights", "synced_at"])
    from .results import record
    record(ad)
    return ad


# --- The whole ad account: ads made in Growth Pilot and in Meta's own Ads Manager ---------------------------------

def ads_manager_url(conn, campaign_id=""):
    url = f"https://adsmanager.facebook.com/adsmanager/manage/campaigns?act={conn.ad_account_id}"
    return url + (f"&selected_campaign_ids={campaign_id}" if campaign_id else "")


def account(conn):
    """This month on the ad account (every ad, wherever it was made) and each campaign with its results so far."""
    g = graph_for(conn)
    act = f"act_{conn.ad_account_id}"
    month = (g.get(f"{act}/insights", fields="spend,reach,impressions,inline_link_clicks,actions", date_preset="this_month").get("data") or [{}])[0]
    info = g.get(act, fields="account_status,disable_reason,amount_spent,spend_cap,currency,funding_source_details")
    rows = _all(g, f"{act}/campaigns", fields="id,name,objective,effective_status,daily_budget,lifetime_budget,start_time,stop_time,"
                                               "insights.date_preset(maximum){spend,reach,impressions,inline_link_clicks,actions}",
                effective_status='["ACTIVE","PAUSED","IN_PROCESS","WITH_ISSUES","PENDING_BILLING_INFO","CAMPAIGN_PAUSED","DISAPPROVED"]')
    campaigns = []
    for c in rows:
        ins = ((c.get("insights") or {}).get("data") or [{}])[0]
        daily = _num(c, "daily_budget") // 100 if c.get("daily_budget") else None
        campaigns.append({"id": str(c.get("id")), "name": str(c.get("name") or "")[:120], "objective": str(c.get("objective") or ""),
                          "status": str(c.get("effective_status") or ""), "daily_budget": daily,
                          "lifetime_budget": _num(c, "lifetime_budget") // 100 if c.get("lifetime_budget") else None,
                          "start": c.get("start_time"), "end": c.get("stop_time"), **_row(ins)})
    funding = info.get("funding_source_details") or {}
    return {
        "month": _row(month),
        "account": {"status": info.get("account_status"), "disable_reason": info.get("disable_reason"),
                    "currency": info.get("currency", ""), "payment": str(funding.get("display_string") or "")[:60],
                    "spend_cap": _num(info, "spend_cap") // 100 if info.get("spend_cap") else None},
        "campaigns": campaigns,
    }


def campaign_account_ok(conn, campaign_id):
    """True when this campaign belongs to the owner's connected ad account."""
    info = graph_for(conn).get(str(campaign_id), fields="account_id")
    return str(info.get("account_id") or "") == str(conn.ad_account_id)


def pause_campaign(conn, campaign_id):
    graph_for(conn).post(str(campaign_id), {"status": "PAUSED"})


# --- Guided launch (no Meta app yet, or the owner prefers it) -------------------------------------------

class GuidedLauncher:
    mode = "guided"

    def launch(self, ad):
        return {"mode": self.mode, "open_url": ADS_MANAGER_URL}


def launcher():
    return GuidedLauncher()
