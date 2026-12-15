"""The Meta Ads Connector: money rules, approvals, the activity log, the MCP server, the morning check and
Meta's deauthorize / data deletion calls. Against the fake Graph API from test_meta."""
import base64
import datetime
import hashlib
import hmac
import json
import tempfile
from unittest.mock import patch

from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import TestCase, override_settings
from django.utils import timezone

from apps.accounts.models import User

from . import connector, mcp, meta
from .models import AdAction, AdCampaign, AdDay, ApprovalRequest, MetaConnection
from .test_meta import PNG, FakeGraph


class Fake(FakeGraph):
    """FakeGraph with insights the test can set."""

    def __init__(self):
        super().__init__()
        self.insights = None

    def __call__(self, graph, method, path, params=None, data=None, files=None):
        if self.insights is not None and path.lstrip("/").endswith("/insights"):
            self.calls.append((method, path, dict(params or {}), dict(data or {}), bool(files)))
            return {"data": [self.insights]}
        return super().__call__(graph, method, path, params, data, files)


def signed(payload, secret="SECRET1"):
    body = base64.urlsafe_b64encode(json.dumps(payload).encode()).decode().rstrip("=")
    sig = base64.urlsafe_b64encode(hmac.new(secret.encode(), body.encode(), hashlib.sha256).digest()).decode().rstrip("=")
    return f"{sig}.{body}"


@override_settings(DEBUG=True, OTP_PROVIDER="console", LLM_PROVIDER="mock", SITE_URL="https://app.example.com",
                   META_APP_ID="APP1", META_APP_SECRET="SECRET1", META_FAKE=False, MEDIA_ROOT=tempfile.mkdtemp(), META_MAX_DAILY=1000)
class ConnectorTest(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed", verbosity=0)

    def setUp(self):
        cache.clear()
        self.fake = Fake()
        p = patch.object(meta.Graph, "_send", new=lambda graph, method, path, params=None, data=None, files=None: self.fake(graph, method, path, params, data, files))
        p.start()
        self.addCleanup(p.stop)

    def post(self, url, data=None, **kw):
        return self.client.post(url, data or {}, content_type="application/json", **kw)

    def owner(self, phone="9876500041", limit=5000, mode="each"):
        code = self.post("/api/auth/otp/request", {"phone": phone}).json()["dev_code"]
        self.post("/api/auth/otp/verify", {"phone": phone, "code": code, "name": "Meena Raj", "consent": True})
        self.post("/api/describe", {"line": "I sell silk sarees in Karur", "category": "boutique", "shop_name": "Meena Silks",
                                    "products": "Silk sarees", "city": "Karur"})
        self.post("/api/trial/start")
        self.client.post("/api/photos", {"image": SimpleUploadedFile("saree.png", PNG, content_type="image/png")})
        r = self.client.get("/api/meta/connect").json()
        self.client.get(f"/api/meta/callback?code=CODE&state={self.client.session['meta_state']}")
        self.post("/api/meta/select", {"ad_account_id": "111", "page_id": "222"})
        if limit:
            self.post("/api/meta/consent", {"monthly_limit": limit, "approval_mode": mode, "agree": True})
        self.assertIn("client_id", r["url"])
        return User.objects.get(phone=phone)

    def staff(self, phone="9000000099"):
        user = User.objects.create(phone=phone, name="Karthi", is_staff=True)
        return user, mcp.new_key(user)[1]

    def mcp(self, key, method, params=None, rid=1):
        body = {"jsonrpc": "2.0", "id": rid, "method": method, **({"params": params} if params is not None else {})}
        return self.client.post("/mcp", json.dumps(body), content_type="application/json", HTTP_AUTHORIZATION=f"Bearer {key}")

    def tool(self, key, name, **args):
        r = self.mcp(key, "tools/call", {"name": name, "arguments": args}).json()["result"]
        return r["structuredContent"], r["isError"]

    def test_staff_drafts_owner_approves_and_the_log_shows_who(self):
        owner = self.owner()
        _, key = self.staff()
        owners, err = self.tool(key, "list_owners")
        self.assertFalse(err)
        row = owners["owners"][0]
        self.assertEqual((row["owner_id"], row["shop"], row["agreed"], row["money"]["limit"]), (owner.id, "Meena Silks", True, 5000))

        draft, err = self.tool(key, "draft_whatsapp_ad", owner_id=owner.id, what_to_sell="New Deepavali silk sarees", daily_budget=300, days=5)
        self.assertFalse(err, draft)
        ad = AdCampaign.objects.get(pk=draft["ad"]["ad_id"])
        self.assertEqual((ad.status, ad.meta_status, ad.total_budget, ad.creatives.count()), ("draft", "PAUSED", 1500, 1))
        campaign = self.fake.find("act_111/campaigns")[-1][3]
        self.assertEqual(campaign["status"], "PAUSED")  # a draft on Meta spends nothing

        out, err = self.tool(key, "launch_ad", ad_id=ad.id, note="Deepavali is in 10 days")
        self.assertFalse(err)
        self.assertEqual(out["waiting_for_owner"]["amount"], 1500)
        ad.refresh_from_db()
        self.assertEqual(ad.status, "draft")  # nothing changes until the owner approves

        waiting = self.client.get("/api/approvals").json()["approvals"]
        self.assertEqual((len(waiting), waiting[0]["asked_by"], waiting[0]["note"]), (1, "staff", "Deepavali is in 10 days"))
        r = self.post(f"/api/approvals/{waiting[0]['id']}", {"approve": True}).json()
        self.assertEqual((r["approval"]["status"], r["ad"]["status"], r["ad"]["meta_status"]), ("approved", "launched", "IN_PROCESS"))
        self.assertEqual(self.fake.calls[-1][1:4:2], ("C1", {"status": "ACTIVE"}))
        self.assertEqual(self.post(f"/api/approvals/{waiting[0]['id']}", {"approve": True}).json()["error"]["code"], "not_pending")

        log = [(a["actor"], a["action"]) for a in self.client.get("/api/meta/activity").json()["activity"]]
        for line in [("staff", "draft"), ("staff", "ask:launch"), ("owner", "launch"), ("owner", "consent")]:
            self.assertIn(line, log)

        # Pausing is always allowed; turning it back on asks the owner again, and they can say no.
        out, err = self.tool(key, "pause_ad", ad_id=ad.id)
        self.assertEqual((out["ad"]["status"], err), ("paused", False))
        out, _ = self.tool(key, "resume_ad", ad_id=ad.id)
        self.assertIn("waiting_for_owner", out)
        req = ApprovalRequest.objects.get(kind="resume")
        self.assertEqual(self.post(f"/api/approvals/{req.id}", {"approve": False}).json()["approval"]["status"], "declined")

    def test_money_rules(self):
        owner = self.owner("9876500042", limit=1000)
        ad = AdCampaign.objects.get(pk=self.post("/api/ads").json()["id"])
        url = f"/api/ads/{ad.id}"
        self.client.post(f"{url}/creatives", {"kind": "image", "file": SimpleUploadedFile("p.png", PNG, content_type="image/png")})
        # ₹300 x 7 days = ₹2,100 is over the ₹1,000 limit, even for the owner.
        err = self.post(f"{url}/meta", {"action": "launch", "confirm": True}).json()["error"]
        self.assertEqual((err["code"], err["money"]["left"]), ("over_limit", 1000))
        self.assertEqual(self.post(f"{url}/meta", {"action": "budget", "daily_budget": 5000}).json()["error"]["code"], "over_daily")
        self.post(f"{url}/meta", {"action": "budget", "daily_budget": 100, "days": 7})
        self.assertEqual(self.post(f"{url}/meta", {"action": "launch", "confirm": True}).json()["status"], "launched")
        self.assertEqual(connector.money(owner, owner.meta)["booked"], 700)
        # A second ad of ₹700 no longer fits: ₹700 is booked by the first.
        ad2 = connector.draft_ad(owner, connector.OWNER)
        connector.change_budget(owner, connector.OWNER, ad2, 100, 7)
        with self.assertRaisesMessage(Exception, "only ₹300 of the ₹1,000 monthly limit is left"):
            connector.launch(owner, connector.OWNER, ad2)
        # A failed account check blocks launching.
        self.fake.has_payment = False
        self.assertFalse(self.post("/api/meta/check").json()["connector"]["checks_ok"])
        connector.change_budget(owner, connector.OWNER, ad2, 100, 3)
        with self.assertRaisesMessage(Exception, "Fix the Meta account check first"):
            connector.launch(owner, connector.OWNER, ad2)

    def test_autopilot_is_off_until_it_is_switched_on(self):
        with override_settings(META_AUTOPILOT=True):
            owner = self.owner("9876500047", mode="auto")
        r = self.post("/api/meta/consent", {"monthly_limit": 5000, "approval_mode": "auto", "agree": True})
        self.assertEqual(r.json()["error"]["code"], "bad_mode")
        c = self.client.get("/api/meta").json()["connector"]
        self.assertEqual((c["autopilot"], c["approval_mode"]), (False, "each"))
        # An owner who chose autopilot earlier is asked first as well.
        staff, key = self.staff()
        draft, _ = self.tool(key, "draft_whatsapp_ad", owner_id=owner.id, what_to_sell="Silk sarees", daily_budget=200, days=3)
        out, _ = self.tool(key, "launch_ad", ad_id=draft["ad"]["ad_id"])
        self.assertIn("waiting_for_owner", out)
        self.assertNotEqual(AdCampaign.objects.get(pk=draft["ad"]["ad_id"]).status, "launched")

    @override_settings(META_AUTOPILOT=True)
    def test_autopilot_no_consent_and_emergency_stop(self):
        auto = self.owner("9876500043", mode="auto")
        self.client.post("/api/auth/logout")
        other = self.owner("9876500044", limit=None)  # connected, never agreed
        staff, key = self.staff()
        draft, _ = self.tool(key, "draft_whatsapp_ad", owner_id=auto.id, what_to_sell="Silk sarees", daily_budget=200, days=3)
        out, _ = self.tool(key, "launch_ad", ad_id=draft["ad"]["ad_id"])
        self.assertEqual((out["ad"]["status"], "waiting_for_owner" in out), ("launched", False))  # autopilot, within the limit
        out, err = self.tool(key, "draft_whatsapp_ad", owner_id=other.id, what_to_sell="Silk sarees")
        self.assertEqual((err, out["error"]), (True, "no_consent"))

        out, _ = self.tool(key, "emergency_stop", on=True, reason="Checking a Meta change")
        self.assertEqual((out["on"], out["paused"]), (True, 1))
        self.assertEqual(AdCampaign.objects.get(pk=draft["ad"]["ad_id"]).status, "paused")
        out, err = self.tool(key, "resume_ad", ad_id=draft["ad"]["ad_id"])
        self.assertEqual((err, out["error"]), (True, "emergency_stop"))
        self.tool(key, "emergency_stop", on=False)
        self.assertTrue(AdAction.objects.filter(user=auto, action="stop_all", actor="staff", staff=staff).exists())

    def test_mcp_protocol_and_keys(self):
        self.owner("9876500045")
        self.assertEqual(self.mcp("nope", "tools/list").status_code, 401)
        plain = User.objects.create(phone="9000000098", name="Not staff")
        self.assertEqual(self.mcp(mcp.new_key(plain)[1], "tools/list").status_code, 401)
        staff, key = self.staff()
        r = self.mcp(key, "initialize", {"protocolVersion": "2025-06-18", "capabilities": {}, "clientInfo": {"name": "claude-code", "version": "1"}}).json()
        self.assertEqual((r["result"]["protocolVersion"], r["result"]["serverInfo"]["name"]), ("2025-06-18", "growth-pilot"))
        self.assertIn("tools", r["result"]["capabilities"])
        note = self.client.post("/mcp", json.dumps({"jsonrpc": "2.0", "method": "notifications/initialized"}),
                                content_type="application/json", HTTP_AUTHORIZATION=f"Bearer {key}")
        self.assertEqual(note.status_code, 202)
        names = {t["name"] for t in self.mcp(key, "tools/list").json()["result"]["tools"]}
        self.assertTrue({"list_owners", "draft_whatsapp_ad", "launch_ad", "pause_ad", "get_results", "emergency_stop"} <= names)
        self.assertEqual(self.mcp(key, "tools/call", {"name": "nope"}).json()["error"]["code"], -32602)
        self.assertEqual(self.mcp(key, "nope/method").json()["error"]["code"], -32601)
        self.assertEqual(self.client.get("/mcp").status_code, 405)
        # Staff manage keys on the ops page; a revoked key stops working.
        self.client.force_login(staff)
        made = self.post("/api/ops/keys", {"name": "Laptop"}).json()
        self.assertTrue(made["key"].startswith("gpk_") and made["mcp_url"].endswith("/mcp"))
        self.assertEqual(len(self.client.get("/api/ops/ads").json()["owners"]), 1)
        self.client.delete(f"/api/ops/keys/{made['row']['id']}")
        self.assertEqual(self.mcp(made["key"], "tools/list").status_code, 401)
        self.client.force_login(plain)
        self.assertEqual(self.client.get("/api/ops/ads").status_code, 403)

    def test_morning_check_pauses_ads_with_spend_and_no_chats(self):
        owner = self.owner("9876500046")
        ad = connector.draft_ad(owner, connector.OWNER)
        connector.launch(owner, connector.OWNER, ad)
        self.fake.insights = {"spend": "640", "reach": "9000", "impressions": "15000", "actions": []}
        call_command("ads_morning_check", verbosity=0)
        ad.refresh_from_db()
        self.assertEqual((ad.status, ad.spent), ("paused", 640))
        self.assertTrue(AdAction.objects.filter(user=owner, actor="ai", action="pause", ad=ad).exists())
        call_command("ads_morning_check", verbosity=0)
        self.assertEqual(AdAction.objects.filter(user=owner, action="alert:no_chats").count(), 1)  # told once

    def test_limit_reached_pauses_everything(self):
        owner = self.owner("9876500047", limit=1000)
        ad = connector.draft_ad(owner, connector.OWNER)
        connector.change_budget(owner, connector.OWNER, ad, 100, 7)
        connector.launch(owner, connector.OWNER, ad)
        AdDay.objects.create(ad=ad, date=timezone.localdate(), spent=1000, messages=12)
        self.fake.insights = {"spend": "1000", "reach": "1", "impressions": "1", "actions": [
            {"action_type": "onsite_conversion.messaging_conversation_started_7d", "value": "12"}]}
        call_command("ads_morning_check", verbosity=0)
        ad.refresh_from_db()
        self.assertEqual(ad.status, "paused")
        self.assertTrue(AdAction.objects.filter(user=owner, action="alert:limit_reached").exists())

    def test_meta_deauthorize_and_data_deletion(self):
        owner = self.owner("9876500048")
        ad = connector.draft_ad(owner, connector.OWNER)
        self.assertEqual(self.client.post("/api/meta/deauthorize", {"signed_request": "bad.sig"}).status_code, 400)
        forged = signed({"algorithm": "HMAC-SHA256", "user_id": "fb1"}, secret="WRONG")
        self.assertEqual(self.client.post("/api/meta/data-deletion", {"signed_request": forged}).status_code, 400)
        r = self.client.post("/api/meta/data-deletion", {"signed_request": signed({"algorithm": "HMAC-SHA256", "user_id": "fb1"})}).json()
        self.assertTrue(r["url"].startswith("https://app.example.com/api/meta/deletion/") and r["confirmation_code"])
        self.assertFalse(MetaConnection.objects.filter(user=owner).exists())
        ad.refresh_from_db()
        self.assertEqual((ad.meta_ids, ad.meta_status), ({}, "DISCONNECTED"))
        self.assertEqual(self.client.get(r["url"].replace("https://app.example.com", "")).json()["status"], "deleted")

    def test_approvals_expire_and_disconnect_can_stop_ads(self):
        owner = self.owner("9876500049")
        ad = connector.draft_ad(owner, connector.AI)
        req = connector.launch(owner, connector.AI, ad)["approval"]
        ApprovalRequest.objects.filter(pk=req.pk).update(expires_at=timezone.now() - datetime.timedelta(minutes=1))
        self.assertEqual(self.client.get("/api/approvals").json()["approvals"], [])
        self.assertEqual(self.post(f"/api/approvals/{req.id}", {"approve": True}).json()["error"]["code"], "not_pending")
        connector.launch(owner, connector.OWNER, ad)
        r = self.client.delete("/api/meta?stop=1").json()
        self.assertFalse(r["connected"])
        ad.refresh_from_db()
        self.assertEqual(ad.status, "paused")
        self.assertTrue(AdAction.objects.filter(user=owner, action="disconnect").exists())

    def test_deleting_the_account_pauses_running_ads_first(self):
        owner = self.owner("9876500050")
        ad = connector.draft_ad(owner, connector.OWNER)
        connector.launch(owner, connector.OWNER, ad)
        # Meta cannot pause the ad: the account stays, so the owner can still stop it.
        with patch.object(meta, "set_status", side_effect=connector.AppError("meta_error", "Meta is down.")):
            r = self.post("/api/me/delete", {"confirm": "DELETE"})
        self.assertEqual(r.status_code, 409)
        self.assertEqual(r.json()["error"]["code"], "ads_still_running")
        self.assertTrue(User.objects.filter(pk=owner.pk).exists())
        # Meta works: the ad is paused on Meta, then everything is erased.
        self.fake.calls.clear()
        self.assertEqual(self.post("/api/me/delete", {"confirm": "DELETE"}).status_code, 200)
        self.assertTrue(any(m == "POST" and d.get("status") == "PAUSED" for m, _p, _q, d, _f in self.fake.calls))
        self.assertFalse(User.objects.filter(pk=owner.pk).exists())
