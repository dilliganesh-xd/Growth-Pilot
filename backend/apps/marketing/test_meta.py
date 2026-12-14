"""Facebook connection, photos, ad pictures and running ads, against a fake Graph API."""
import json
import tempfile
from unittest.mock import patch

from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import TestCase, override_settings

from apps.accounts.models import User

from . import meta
from .models import AdCampaign, MetaConnection

PNG = (b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x06\x00\x00\x00\x1f\x15\xc4\x89"
       b"\x00\x00\x00\rIDATx\x9cc\xf8\x0f\x00\x00\x01\x01\x00\x05\x18\xd8N\x00\x00\x00\x00IEND\xaeB`\x82")


class FakeGraph:
    """Answers like the Graph API and records every call."""

    def __init__(self):
        self.calls = []
        self.expired = False
        self.account_status = 1
        self.has_payment = True
        self.ad_status = "ACTIVE"
        self.breakdown_fails = False

    def __call__(self, graph, method, path, params=None, data=None, files=None):
        self.calls.append((method, path, dict(params or {}), dict(data or {}), bool(files)))
        if self.expired:
            from apps.core.api import AppError
            raise AppError("meta_reconnect", "Your Facebook connection has expired. Please connect again.", status_code=409)
        p = path.lstrip("/")
        if p == "oauth/access_token":
            return {"access_token": "LONG" if (params or {}).get("grant_type") else "SHORT", "expires_in": 5184000}
        if p == "me":
            return {"id": "fb1", "name": "Meena Raj"}
        if p == "me/adaccounts":
            return {"data": [{"id": "act_111", "account_id": "111", "name": "Meena Silks Ads", "currency": "INR", "account_status": 1}]}
        if p == "me/accounts":
            return {"data": [{"id": "222", "name": "Meena Silks", "whatsapp_number": "+919876543210"}]}
        if p == "act_111" and method == "GET":
            return {"account_status": self.account_status, "currency": "INR", "funding_source_details": {"id": "9"} if self.has_payment else None}
        if p == "222" and method == "GET":
            return {"id": "222", "name": "Meena Silks", "whatsapp_number": "+919876543210"}
        if p == "search":
            if params["type"] == "adgeolocation":
                return {"data": [] if params["q"] == "Nowhere" else [{"key": "1012345", "name": "Karur"}]}
            return {"data": [{"id": f"600{len(self.calls)}", "name": params["q"].title()}]}
        if p.endswith("/adimages"):
            return {"images": {"poster.png": {"hash": "HASH1"}}}
        if p.endswith("/advideos"):
            return {"id": "VID1"}
        if p == "act_111/campaigns" and method == "GET":
            return {"data": [
                {"id": "C1", "name": "Growth Pilot ad", "objective": "OUTCOME_ENGAGEMENT", "effective_status": "ACTIVE", "daily_budget": "30000",
                 "insights": {"data": [{"spend": "812.40", "reach": "15200", "impressions": "30110", "actions": []}]}},
                {"id": "C77", "name": "Pongal sale (Ads Manager)", "objective": "OUTCOME_TRAFFIC", "effective_status": "ACTIVE", "daily_budget": "50000",
                 "insights": {"data": [{"spend": "2000", "reach": "9000", "impressions": "12000", "inline_link_clicks": "80", "actions": []}]}}]}
        if p == "act_111/insights":
            return {"data": [{"spend": "2812.40", "reach": "24200", "impressions": "42110", "actions": [
                {"action_type": "onsite_conversion.messaging_conversation_started_7d", "value": "23"}]}]}
        if method == "GET" and (params or {}).get("fields") == "account_id":
            return {"id": p, "account_id": "111" if p in ("C1", "C77") else "999"}
        if p.endswith("/campaigns"):
            return {"id": "C1"}
        if p.endswith("/adsets"):
            return {"id": "S1"}
        if p.endswith("/adcreatives"):
            return {"id": "K1"}
        if p.endswith("/ads"):
            return {"id": "A1"}
        if p == "C1/insights":
            chats = lambda n: [{"action_type": "onsite_conversion.messaging_conversation_started_7d", "value": str(n)}]  # noqa: E731
            q = params or {}
            if q.get("time_increment"):
                return {"data": [{"date_start": "2026-12-08", "spend": "400", "reach": "8000", "impressions": "15000", "inline_link_clicks": "30", "actions": chats(10)},
                                 {"date_start": "2026-12-09", "spend": "412.40", "reach": "9000", "impressions": "15110", "inline_link_clicks": "31", "actions": chats(13)}]}
            if q.get("breakdowns") == "publisher_platform":
                return {"data": [{"publisher_platform": "instagram", "spend": "600", "reach": "11000", "actions": chats(18)},
                                 {"publisher_platform": "facebook", "spend": "212.40", "reach": "4200", "actions": chats(5)}]}
            if q.get("breakdowns") == "age,gender":
                if self.breakdown_fails:
                    from apps.core.api import AppError
                    raise AppError("meta_error", "Breakdown not ready", status_code=502)
                return {"data": [{"age": "25-34", "gender": "female", "spend": "500", "reach": "9000", "actions": chats(15)}]}
            return {"data": [{"spend": "812.40", "reach": "15200", "impressions": "30110", "frequency": "1.98", "inline_link_clicks": "61",
                              "ctr": "0.2", "cpm": "26.98", "actions": chats(23)}]}
        if p == "A1":
            return {"effective_status": self.ad_status, "ad_review_feedback": {},
                    "issues_info": [{"error_message": "Your payment method failed."}] if self.ad_status == "WITH_ISSUES" else []}
        if p == "C1" and method == "GET":
            return {"status": "PAUSED", "effective_status": "PAUSED", "objective": "OUTCOME_ENGAGEMENT"}
        if p == "C1":
            return {"success": True}
        if p == "me/permissions":
            return {"data": [{"permission": k, "status": "granted"} for k in meta.SCOPES]}
        return {}

    def find(self, suffix):
        return [c for c in self.calls if c[1].endswith(suffix)]


@override_settings(DEBUG=True, OTP_PROVIDER="console", LLM_PROVIDER="mock", SITE_URL="https://app.example.com",
                   META_APP_ID="APP1", META_APP_SECRET="SECRET1", META_FAKE=False, MEDIA_ROOT=tempfile.mkdtemp())
class MetaTest(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed", verbosity=0)

    def setUp(self):
        cache.clear()
        self.fake = FakeGraph()
        p = patch.object(meta.Graph, "_send", new=lambda graph, method, path, params=None, data=None, files=None: self.fake(graph, method, path, params, data, files))
        p.start()
        self.addCleanup(p.stop)

    def post(self, url, data=None):
        return self.client.post(url, data or {}, content_type="application/json")

    def owner(self, phone="9876500011"):
        code = self.post("/api/auth/otp/request", {"phone": phone}).json()["dev_code"]
        self.post("/api/auth/otp/verify", {"phone": phone, "code": code, "name": "Meena Raj", "consent": True})
        self.post("/api/describe", {"line": "I sell silk sarees in Karur", "category": "boutique", "shop_name": "Meena Silks",
                                    "products": "Silk sarees", "city": "Karur"})
        self.post("/api/trial/start")
        return User.objects.get(phone=phone)

    def connect(self):
        r = self.client.get("/api/meta/connect").json()
        self.assertIn("client_id=APP1", r["url"])
        state = self.client.session["meta_state"]
        resp = self.client.get(f"/api/meta/callback?code=CODE&state={state}")
        self.assertEqual(resp["Location"], "/app/meta?connected=1")

    def test_connect_pick_account_and_disconnect(self):
        user = self.owner()
        with override_settings(META_APP_ID="", META_APP_SECRET=""):
            self.assertFalse(self.client.get("/api/meta").json()["configured"])
            self.assertEqual(self.client.get("/api/meta/connect").json()["error"]["code"], "meta_not_configured")
        self.assertEqual(self.client.get("/api/meta/callback?code=X&state=wrong")["Location"], "/app/meta?error=state")
        self.connect()
        conn = MetaConnection.objects.get(user=user)
        self.assertEqual((conn.fb_name, meta.unseal(conn.token_enc)), ("Meena Raj", "LONG"))
        self.assertNotIn("LONG", conn.token_enc)  # stored encrypted
        r = self.client.get("/api/meta?choices=1").json()
        self.assertEqual((r["connected"], r["ready"]), (True, False))
        self.assertEqual(r["choices"]["pages"][0]["whatsapp"], "+919876543210")
        self.assertEqual(self.post("/api/meta/select", {"ad_account_id": "999", "page_id": "222"}).json()["error"]["code"], "bad_ad_account")
        r = self.post("/api/meta/select", {"ad_account_id": "111", "page_id": "222"}).json()
        self.assertEqual((r["ready"], r["ad_account"]["name"], r["page"]["name"], r["whatsapp"]), (True, "Meena Silks Ads", "Meena Silks", "+919876543210"))
        self.assertFalse(self.client.delete("/api/meta").json()["connected"])

    def test_photos_pictures_launch_pause_sync(self):
        user = self.owner("9876500012")
        # Product photos live on the server so the ad can be sent to Meta.
        bad = self.client.post("/api/photos", {"image": SimpleUploadedFile("x.gif", b"GIF89a", content_type="image/gif")})
        self.assertEqual(bad.json()["error"]["code"], "bad_photo")
        r = self.client.post("/api/photos", {"image": SimpleUploadedFile("saree.png", PNG, content_type="image/png")})
        self.assertEqual(r.status_code, 201, r.content)
        self.assertEqual(len(self.client.get("/api/photos").json()["photos"]), 1)
        self.assertTrue(self.client.delete(f"/api/photos/{r.json()['id']}").json()["deleted"])

        ad = self.post("/api/ads").json()
        url = f"/api/ads/{ad['id']}"
        # The poster drawn on the phone, and a reel; the first upload is chosen until another is picked.
        p1 = self.client.post(f"{url}/creatives", {"kind": "image", "file": SimpleUploadedFile("poster.png", PNG, content_type="image/png")}).json()
        v1 = self.client.post(f"{url}/creatives", {"kind": "video", "file": SimpleUploadedFile("reel.mp4", b"\x00\x00\x00\x18ftypmp42", content_type="video/mp4")}).json()
        self.assertEqual((p1["chosen"], v1["chosen"]), (True, False))
        self.assertEqual(self.client.post(f"{url}/creatives", {"kind": "video", "file": SimpleUploadedFile("x.exe", b"MZ")}).json()["error"]["code"], "bad_creative")

        # Launch needs a connection, then the owner's confirmation of the ad and the amount.
        self.assertEqual(self.post(f"{url}/meta", {"action": "launch", "confirm": True}).json()["error"]["code"], "meta_not_connected")
        self.connect()
        r = self.post("/api/meta/select", {"ad_account_id": "111", "page_id": "222"}).json()
        self.assertTrue(r["connector"]["checks_ok"])  # the account check runs right after picking
        self.assertEqual(self.post(f"{url}/meta", {"action": "launch"}).json()["error"]["code"], "confirm_required")
        # The owner has not allowed Growth Pilot to run ads yet, or set a limit.
        self.assertEqual(self.post(f"{url}/meta", {"action": "launch", "confirm": True}).json()["error"]["code"], "no_limit")
        self.assertEqual(self.post("/api/meta/consent", {"monthly_limit": 5000, "approval_mode": "each"}).json()["error"]["code"], "agree_required")
        r = self.post("/api/meta/consent", {"monthly_limit": "5,000", "approval_mode": "each", "agree": True}).json()
        self.assertEqual((r["connector"]["limit"], r["connector"]["can_run"]), (5000, True))
        self.assertIn("up to ₹5,000 a month", r["connector"]["agreed_text"])
        r = self.post(f"{url}/meta", {"action": "launch", "confirm": True}).json()
        self.assertEqual((r["status"], r["launch_mode"], r["meta_status"], r["on_meta"]), ("launched", "meta", "IN_PROCESS", True))
        self.assertEqual(AdCampaign.objects.get(pk=ad["id"]).meta_ids, {"campaign_id": "C1", "adset_id": "S1", "creative_id": "K1", "ad_id": "A1"})
        adset = json.loads(json.dumps(self.fake.find("act_111/adsets")[0][3]))
        self.assertEqual((adset["destination_type"], adset["daily_budget"], adset["optimization_goal"]), ("WHATSAPP", 30000, "CONVERSATIONS"))
        targeting = json.loads(adset["targeting"])
        self.assertEqual(targeting["geo_locations"]["cities"][0]["key"], "1012345")
        self.assertEqual((targeting["genders"], targeting["age_min"]), ([2], 20))
        story = json.loads(self.fake.find("act_111/adcreatives")[0][3]["object_story_spec"])
        self.assertEqual((story["page_id"], story["link_data"]["image_hash"], story["link_data"]["call_to_action"]["type"]), ("222", "HASH1", "WHATSAPP_MESSAGE"))
        # The customer's first WhatsApp message comes from the ad; Meta's newer required fields are sent.
        welcome = story["link_data"]["page_welcome_message"]["text_format"]["message"]["autofill_message"]["content"]
        self.assertEqual(welcome, AdCampaign.objects.get(pk=ad["id"]).whatsapp_text)
        self.assertEqual(self.fake.find("act_111/campaigns")[0][3]["is_adset_budget_sharing_enabled"], "false")
        self.assertEqual(targeting["targeting_automation"], {"advantage_audience": 0})
        self.assertEqual(self.post(f"{url}/meta", {"action": "launch", "confirm": True}).json()["error"]["code"], "already_live")

        # Pause, resume, stop, and results from Meta.
        self.assertEqual(self.post(f"{url}/meta", {"action": "pause"}).json()["status"], "paused")
        self.assertEqual(self.fake.calls[-1][1:4:2], ("C1", {"status": "PAUSED"}))
        self.assertEqual(self.post(f"{url}/meta", {"action": "resume"}).json()["status"], "launched")
        r = self.post(f"{url}/meta", {"action": "sync"}).json()
        self.assertEqual((r["spent"], r["reach"], r["messages"], r["meta_status"]), (812, 15200, 23, "ACTIVE"))
        call_command("sync_meta_ads", verbosity=0)
        self.assertEqual(self.post(f"{url}/meta", {"action": "stop"}).json()["status"], "ended")

        # An expired token asks the owner to connect again.
        self.fake.expired = True
        self.assertEqual(self.post(f"{url}/meta", {"action": "sync"}).json()["error"]["code"], "meta_reconnect")
        self.assertEqual(user.ad_campaigns.count(), 1)

    def test_meta_check_builds_a_paused_ad_and_deletes_it(self):
        from io import StringIO
        user = self.owner("9876500013")
        self.connect()
        self.post("/api/meta/select", {"ad_account_id": "111", "page_id": "222"})
        out = StringIO()
        call_command("meta_check", user.phone, stdout=out)
        text = out.getvalue()
        self.assertIn("All checks passed", text, text)
        self.assertEqual(self.fake.find("act_111/campaigns")[0][3]["status"], "PAUSED")  # never runs, nothing spent
        self.assertIn(("DELETE", "C1"), [(c[0], c[1]) for c in self.fake.calls])
        self.assertFalse(user.ad_campaigns.exists())  # the temporary test ad is gone again

    def test_photos_before_any_plan(self):
        # The setup asks for the logo and product photos before the free trial starts.
        code = self.post("/api/auth/otp/request", {"phone": "9876500013"}).json()["dev_code"]
        self.post("/api/auth/otp/verify", {"phone": "9876500013", "code": code, "name": "Anu", "consent": True})
        self.assertEqual(self.client.post("/api/photos", {"image": SimpleUploadedFile("a.png", PNG, content_type="image/png")}).status_code, 409)
        self.post("/api/describe", {"line": "Home bakery making cakes in Salem", "category": "cafe"})
        r = self.client.post("/api/photos", {"image": SimpleUploadedFile("cake.png", PNG, content_type="image/png")})
        self.assertEqual(r.status_code, 201, r.content)
        self.assertEqual(self.client.get("/api/ads").status_code, 402)  # the rest of the app still needs a plan

    def launched_ad(self, phone):
        self.owner(phone)
        ad = self.post("/api/ads").json()
        url = f"/api/ads/{ad['id']}"
        self.client.post(f"{url}/creatives", {"kind": "image", "file": SimpleUploadedFile("poster.png", PNG, content_type="image/png")})
        self.connect()
        self.post("/api/meta/select", {"ad_account_id": "111", "page_id": "222"})
        self.post("/api/meta/consent", {"monthly_limit": 5000, "approval_mode": "each", "agree": True})
        self.assertEqual(self.post(f"{url}/meta", {"action": "launch", "confirm": True}).json()["status"], "launched")
        return url

    def test_full_results_problems_and_every_ad_on_the_account(self):
        url = self.launched_ad("9876500014")
        # Meta's full results: totals, each day, Instagram vs Facebook, ages and genders.
        r = self.post(f"{url}/meta", {"action": "sync"}).json()
        ins = r["insights"]
        self.assertEqual((ins["total"]["spent"], ins["total"]["chats"], ins["total"]["clicks"], ins["total"]["cpm"]), (812, 23, 61, 27))
        self.assertEqual([d["chats"] for d in ins["days"]], [10, 13])
        self.assertEqual({p["place"]: p["chats"] for p in ins["places"]}, {"instagram": 18, "facebook": 5})
        self.assertEqual(ins["people"][0]["age"], "25-34")
        self.assertIn("adsmanager.facebook.com", r["ads_manager_url"])
        # A split Meta cannot give yet does not hide the totals.
        self.fake.breakdown_fails = True
        r = self.post(f"{url}/meta", {"action": "sync"}).json()
        self.assertEqual((r["spent"], r["insights"]["people"]), (812, []))
        # A problem (for example the card failed) comes with Meta's own words.
        self.fake.ad_status = "WITH_ISSUES"
        r = self.post(f"{url}/meta", {"action": "sync"}).json()
        self.assertEqual((r["meta_status"], r["review_note"]), ("WITH_ISSUES", "Your payment method failed."))

        # Every ad on the account, also the ones made in Ads Manager, and this month's totals.
        acc = self.client.get("/api/meta/ads").json()
        self.assertEqual((acc["month"]["spent"], acc["month"]["chats"]), (2812, 23))
        mine, outside = acc["campaigns"]
        self.assertEqual((mine["ad"] is not None, outside["ad"], outside["daily_budget"], outside["spent"]), (True, None, 500, 2000))
        # Pause one made outside Growth Pilot; never one on someone else's account.
        self.assertTrue(self.post("/api/meta/campaigns/C77/pause", {"name": "Pongal sale"}).json()["ok"])
        self.assertEqual(self.fake.calls[-1][1:4:2], ("C77", {"status": "PAUSED"}))
        self.assertEqual(self.post("/api/meta/campaigns/C55/pause").status_code, 404)
        # Pausing our own campaign from that list pauses the ad in Growth Pilot too.
        r = self.post("/api/meta/campaigns/C1/pause").json()
        self.assertEqual(r["ad"]["status"], "paused")

    def test_an_ad_never_runs_all_over_india(self):
        self.owner("9876500015")
        ad = self.post("/api/ads").json()
        url = f"/api/ads/{ad['id']}"
        self.client.post(f"{url}/creatives", {"kind": "image", "file": SimpleUploadedFile("poster.png", PNG, content_type="image/png")})
        self.connect()
        self.post("/api/meta/select", {"ad_account_id": "111", "page_id": "222"})
        self.post("/api/meta/consent", {"monthly_limit": 5000, "approval_mode": "each", "agree": True})
        # No place: refused before anything reaches Meta.
        AdCampaign.objects.filter(pk=ad["id"]).update(location="")
        n = len(self.fake.calls)
        self.assertEqual(self.post(f"{url}/meta", {"action": "launch", "confirm": True}).json()["error"]["code"], "place_required")
        self.assertFalse([c for c in self.fake.calls[n:] if c[0] == "POST"])
        # A place Meta cannot find is not swapped for the whole country.
        AdCampaign.objects.filter(pk=ad["id"]).update(location="Nowhere")
        self.assertEqual(self.post(f"{url}/meta", {"action": "launch", "confirm": True}).json()["error"]["code"], "place_not_found")
        self.assertFalse(self.fake.find("act_111/adsets"))
