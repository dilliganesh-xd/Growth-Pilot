"""The Growth Pilot MCP server: the Meta Ads Connector for the team, in Claude Desktop or Claude Code.

    POST /mcp        Model Context Protocol over Streamable HTTP (JSON-RPC 2.0; every answer is plain JSON)
                     Authorization: Bearer <a staff key from the ops page>

Every tool runs through apps/marketing/connector.py as the staff member who owns the key, so the same money rules,
approvals and activity log apply as in the app. Launching, turning an ad back on and raising a budget send the owner
an approval request (unless they chose autopilot); drafts, pauses and reading happen straight away.

Connect from Claude Code:
    claude mcp add --transport http growth-pilot https://<your domain>/mcp --header "Authorization: Bearer <key>"
"""
import datetime
import hashlib
import json
import logging
import secrets

from django.http import HttpResponse, JsonResponse
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt

from apps.core.api import AppError

from . import connector
from .models import ConnectorKey

log = logging.getLogger("growthpilot")

PROTOCOLS = ("2025-06-18", "2025-03-26", "2024-11-05")
SERVER = {"name": "growth-pilot", "title": "Growth Pilot ads", "version": "1.0.0"}
INSTRUCTIONS = (
    "Run Click-to-WhatsApp ads on Meta for Growth Pilot owners. Start with list_owners. Every amount is in Indian "
    "rupees. Drafts spend nothing. launch_ad, resume_ad and raising a budget send the owner an approval request unless "
    "they chose autopilot; tell the user that the owner must approve. pause_ad, stop_ad and stop_all are always allowed. "
    "Never promise results; quote Meta's numbers from get_results.")


# --- Keys ------------------------------------------------------------------------------------------------

def _hash(key):
    return hashlib.sha256(key.encode()).hexdigest()


def new_key(user, name="Claude"):
    """Returns (row, key). The key is shown once; only its hash is kept."""
    key = "gpk_" + secrets.token_urlsafe(32)
    row = ConnectorKey.objects.create(user=user, name=name[:60] or "Claude", prefix=key[:12], key_hash=_hash(key))
    return row, key


def staff_for(request):
    auth = request.headers.get("Authorization", "")
    if not auth.startswith("Bearer "):
        return None
    row = ConnectorKey.objects.select_related("user").filter(key_hash=_hash(auth[7:].strip()), revoked_at__isnull=True).first()
    if row is None or not row.user.is_active or not row.user.is_staff:
        return None
    if not row.last_used_at or timezone.now() - row.last_used_at > datetime.timedelta(minutes=5):
        ConnectorKey.objects.filter(pk=row.pk).update(last_used_at=timezone.now())
    return row.user


# --- Tools ------------------------------------------------------------------------------------------------

def _int(name, desc, **kw):
    return {name: {"type": "integer", "description": desc, **kw}}


OWNER_ID = _int("owner_id", "The owner's id, from list_owners")
AD_ID = _int("ad_id", "The ad's id, from list_ads")
NOTE = {"note": {"type": "string", "description": "Why, in one plain sentence. The owner sees it in the approval request."}}


def _schema(props=None, required=()):
    return {"type": "object", "properties": props or {}, "required": list(required), "additionalProperties": False}


TOOLS = [
    ("list_owners", "List connected owners", "Every owner who connected Facebook: shop, city, account check, whether they agreed, "
     "monthly limit with spend this month and booked spend, running ads, approvals waiting and alerts this week.",
     _schema(), True),
    ("account_status", "Check an owner's Meta account", "Runs the account check again (active, card or UPI added, INR, WhatsApp "
     "linked to the Page) and returns the owner's limit, approval mode and money left.", _schema(OWNER_ID, ["owner_id"]), True),
    ("list_ads", "List an owner's ads", "The owner's ads with status, budget, spend, chats and Meta's review status.",
     _schema(OWNER_ID, ["owner_id"]), True),
    ("list_photos", "List an owner's product photos", "Photo ids and links, to choose the picture for a new ad.",
     _schema(OWNER_ID, ["owner_id"]), True),
    ("draft_whatsapp_ad", "Draft a Click-to-WhatsApp ad", "Writes a new ad with AI from one line about what to sell, uses one of "
     "the owner's product photos, and creates it paused on their Meta ad account. Spends nothing. Uses one of the owner's "
     "AI ads for the month. Then call launch_ad.",
     _schema({**OWNER_ID, "what_to_sell": {"type": "string", "description": "One line, e.g. 'New Deepavali silk sarees, free delivery in Karur'"},
              "product": {"type": "string"}, "offer": {"type": "string", "description": "Only an offer the owner really has"},
              **_int("daily_budget", "Rupees a day (at least 100)", minimum=100), **_int("days", "1 to 30", minimum=1, maximum=30),
              **_int("photo_id", "From list_photos; default: their first photo")}, ["owner_id", "what_to_sell"]), False),
    ("launch_ad", "Launch an ad", "Turns a drafted ad on. Checks the monthly limit. Sends the owner an approval request "
     "unless they chose autopilot.", _schema({**AD_ID, **NOTE}, ["ad_id"]), False),
    ("change_budget", "Change an ad's budget", "New daily budget and/or number of days. Lowering happens at once; raising "
     "needs the owner's approval unless they chose autopilot.",
     _schema({**AD_ID, **_int("daily_budget", "Rupees a day", minimum=100), **_int("days", "1 to 30", minimum=1, maximum=30), **NOTE}, ["ad_id"]), False),
    ("pause_ad", "Pause an ad", "Pauses one ad at once. Always allowed.", _schema(AD_ID, ["ad_id"]), False),
    ("resume_ad", "Turn a paused ad back on", "Checks the limit; sends the owner an approval request unless they chose autopilot.",
     _schema({**AD_ID, **NOTE}, ["ad_id"]), False),
    ("stop_ad", "Stop an ad for good", "Ends one ad at once. Always allowed.", _schema(AD_ID, ["ad_id"]), False),
    ("stop_all", "Pause all of an owner's ads", "Pauses every running ad of one owner at once. Always allowed.",
     _schema({**OWNER_ID, "reason": {"type": "string", "description": "Told to the owner"}}, ["owner_id"]), False),
    ("get_results", "Get an ad's results", "Fresh numbers from Meta: spend, WhatsApp chats, reach, cost per chat, and the last "
     "7 days.", _schema(AD_ID, ["ad_id"]), True),
    ("list_approvals", "List approvals waiting", "Requests the AI or the team sent to owners that are still waiting.",
     _schema({**_int("owner_id", "Only this owner (optional)")}), True),
    ("activity_log", "Read the activity log", "Who did what to which ad, and alerts. Newest first.",
     _schema({**_int("owner_id", "Only this owner (optional)"), **_int("limit", "How many lines (default 30)", minimum=1, maximum=200)}), True),
    ("emergency_stop", "Emergency stop for every owner", "on=true pauses every running Growth Pilot ad for every owner and "
     "blocks launches until turned off. on=false allows launches again (paused ads stay paused).",
     _schema({"on": {"type": "boolean"}, "reason": {"type": "string"}}, ["on"]), False),
]


def _ad_row(ad):
    return {"ad_id": ad.id, "headline": ad.headline, "status": ad.status, "meta_status": ad.meta_status, "on_meta": bool((ad.meta_ids or {}).get("campaign_id")),
            "daily_budget": ad.daily_budget, "days": ad.days, "total_budget": ad.total_budget, "spent": ad.spent, "chats": ad.messages,
            "review_note": ad.review_note, "created_at": ad.created_at.isoformat()}


def _outcome(res):
    ad = res["ad"]
    out = {"ad": _ad_row(ad)}
    if res["approval"] is not None:
        out["waiting_for_owner"] = {"approval_id": res["approval"].id, "amount": res["approval"].amount,
                                    "expires_at": res["approval"].expires_at.isoformat()}
        out["message"] = "Sent to the owner for approval. Nothing changes until they approve."
    return out


def run(user, name, args):
    actor = connector.staff(user)
    c = connector
    if name == "list_owners":
        return {"owners": c.owners_overview(), "emergency_stop": c.emergency_on()}
    if name == "account_status":
        owner = c.owner_for(args["owner_id"])
        c.check_account(owner, actor)
        return c.owner_status(owner)
    if name == "list_ads":
        owner = c.owner_for(args["owner_id"])
        return {"ads": [_ad_row(a) for a in owner.ad_campaigns.all()[:50]]}
    if name == "list_photos":
        owner = c.owner_for(args["owner_id"])
        return {"photos": [{"photo_id": p.id, "url": p.image.url, "label": p.label} for p in owner.product_photos.all()]}
    if name == "draft_whatsapp_ad":
        owner = c.owner_for(args["owner_id"])
        ad = c.draft_ad(owner, actor, line=args.get("what_to_sell", ""), product=args.get("product", ""), offer=args.get("offer", ""),
                        daily_budget=args.get("daily_budget"), days=args.get("days"), photo_id=args.get("photo_id"))
        return {"ad": _ad_row(ad), "primary_text": ad.primary_text, "message": "Drafted and paused on Meta. Call launch_ad to ask the owner."}
    if name in ("launch_ad", "resume_ad", "change_budget", "pause_ad", "stop_ad", "get_results"):
        ad = c.ad_for(args["ad_id"])
        owner = ad.user
        if name == "launch_ad":
            return _outcome(c.launch(owner, actor, ad, note=args.get("note", "")))
        if name == "resume_ad":
            return _outcome(c.resume(owner, actor, ad, note=args.get("note", "")))
        if name == "change_budget":
            return _outcome(c.change_budget(owner, actor, ad, args.get("daily_budget"), args.get("days"), note=args.get("note", "")))
        if name in ("pause_ad", "stop_ad"):
            return _outcome(c.pause(owner, actor, ad, end=name == "stop_ad"))
        return c.results(owner, actor, ad)
    if name == "stop_all":
        return c.stop_all(c.owner_for(args["owner_id"]), actor, args.get("reason", ""))
    if name == "list_approvals":
        owner = c.owner_for(args["owner_id"]) if args.get("owner_id") else None
        return {"approvals": [c.approval_payload(r) for r in c.pending(owner)]}
    if name == "activity_log":
        owner = c.owner_for(args["owner_id"]) if args.get("owner_id") else None
        return {"activity": c.activity(owner, limit=int(args.get("limit") or 30))}
    if name == "emergency_stop":
        return c.emergency(actor, bool(args.get("on")), args.get("reason", ""))
    raise AppError("unknown_tool", f"No tool called {name}.")


def tool_list():
    return [{"name": n, "title": t, "description": d, "inputSchema": schema,
             "annotations": {"title": t, "readOnlyHint": ro, "destructiveHint": n in ("stop_ad", "stop_all", "emergency_stop"),
                             "openWorldHint": True}} for n, t, d, schema, ro in TOOLS]


# --- JSON-RPC over HTTP -----------------------------------------------------------------------------------------

def _error(rid, code, message):
    return {"jsonrpc": "2.0", "id": rid, "error": {"code": code, "message": message}}


def handle(user, msg):
    """One JSON-RPC message -> its answer, or None for a notification."""
    if not isinstance(msg, dict) or msg.get("jsonrpc") != "2.0" or "method" not in msg:
        return _error(msg.get("id") if isinstance(msg, dict) else None, -32600, "Invalid request")
    rid, method, params = msg.get("id"), msg["method"], msg.get("params") or {}
    if "id" not in msg:  # notifications/initialized and friends: nothing to answer
        return None
    if method == "initialize":
        asked = params.get("protocolVersion")
        return {"jsonrpc": "2.0", "id": rid, "result": {
            "protocolVersion": asked if asked in PROTOCOLS else PROTOCOLS[0],
            "capabilities": {"tools": {"listChanged": False}}, "serverInfo": SERVER, "instructions": INSTRUCTIONS}}
    if method == "ping":
        return {"jsonrpc": "2.0", "id": rid, "result": {}}
    if method == "tools/list":
        return {"jsonrpc": "2.0", "id": rid, "result": {"tools": tool_list()}}
    if method == "tools/call":
        name, args = params.get("name"), params.get("arguments") or {}
        if name not in {t[0] for t in TOOLS}:
            return _error(rid, -32602, f"Unknown tool: {name}")
        try:
            data = run(user, name, args)
            error = False
        except AppError as exc:
            data, error = {"error": exc.code, "message": str(exc.detail)}, True
        except (KeyError, TypeError, ValueError) as exc:
            data, error = {"error": "bad_arguments", "message": f"Check the arguments: {exc}"}, True
        text = json.dumps(data, default=str, ensure_ascii=False, indent=1)
        return {"jsonrpc": "2.0", "id": rid, "result": {"content": [{"type": "text", "text": text}],
                                                         "structuredContent": json.loads(text), "isError": error}}
    return _error(rid, -32601, f"Method not found: {method}")


@csrf_exempt
def endpoint(request):
    if request.method != "POST":
        return HttpResponse(status=405, headers={"Allow": "POST"})
    user = staff_for(request)
    if user is None:
        return JsonResponse(_error(None, -32001, "A valid Growth Pilot staff key is needed (Authorization: Bearer ...)."), status=401)
    try:
        body = json.loads(request.body or b"null")
    except ValueError:
        return JsonResponse(_error(None, -32700, "Parse error"), status=400)
    if isinstance(body, list):
        answers = [a for a in (handle(user, m) for m in body) if a is not None]
        return JsonResponse(answers, safe=False) if answers else HttpResponse(status=202)
    answer = handle(user, body)
    return JsonResponse(answer) if answer is not None else HttpResponse(status=202)
