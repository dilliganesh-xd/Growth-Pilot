"""Plans with AI ads and creatives each month, credits, and what stays when the free trial ends."""
import datetime

from django.core.cache import cache
from django.core.management import call_command
from django.test import TestCase, override_settings
from django.utils import timezone

from apps.accounts.models import User
from apps.core.models import SiteConfig
from apps.learning import reminders
from apps.learning.models import DailyReminder

from . import allowance
from .models import CreativeUse


@override_settings(DEBUG=True, OTP_PROVIDER="console", LLM_PROVIDER="mock", PAYMENT_PROVIDER="mock")
class AllowanceTest(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed", verbosity=0)

    def setUp(self):
        cache.clear()
        cfg = SiteConfig.get()
        cfg.trial_ai_per_day = 50  # the daily safety limit is not what these tests are about
        cfg.save()

    def post(self, url, data=None):
        return self.client.post(url, data or {}, content_type="application/json")

    def owner(self, phone):
        code = self.post("/api/auth/otp/request", {"phone": phone}).json()["dev_code"]
        self.post("/api/auth/otp/verify", {"phone": phone, "code": code, "name": "Meena Raj", "consent": True})
        self.post("/api/describe", {"line": "I sell silk sarees in Karur", "category": "boutique", "shop_name": "Meena Silks",
                                    "products": "Silk sarees", "city": "Karur"})
        return User.objects.get(phone=phone)

    def fill(self, user, kind, n):
        CreativeUse.objects.bulk_create([CreativeUse(user=user, kind=kind, feature="test") for _ in range(n)])

    def test_trial_allowance_then_trial_end_keeps_data(self):
        user = self.owner("9876500031")
        # The first ad is free before any plan, and does not use the trial's ads.
        first = self.post("/api/ads")
        self.assertEqual(first.status_code, 201, first.content)
        self.assertEqual(self.post("/api/ads").status_code, 402)
        self.post("/api/trial/start")
        u = self.client.get("/api/usage").json()
        self.assertEqual((u["tier"], u["ads"], u["creatives"]["limit"], u["has_plan"]),
                         ("trial", {"limit": 3, "used": 0, "left": 3}, 15, True))
        for _ in range(3):
            self.assertEqual(self.post("/api/ads").status_code, 201)
        r = self.post("/api/ads").json()["error"]
        self.assertEqual((r["code"], r["kind"], r["usage"]["ads"]["left"]), ("allowance_used", "ad", 0))

        # AI creatives: a post counts once it is written.
        r = self.post("/api/ai/generate", {"kind": "caption", "topic": "silk sarees"})
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()["usage"]["creatives"]["used"], 1)
        self.fill(user, "creative", 14)
        self.assertEqual(self.post("/api/ai/generate", {"kind": "caption", "topic": "x"}).json()["error"]["code"], "allowance_used")
        self.assertEqual(self.post("/api/ai/posters", {"product": "Silk sarees"}).json()["error"]["code"], "allowance_used")

        # The trial ends: leads, results, the page and ads already made stay; making new things needs a plan.
        ad = first.json()["id"]
        user.entitlements.filter(tier="trial").update(ends_at=timezone.now() - datetime.timedelta(minutes=1))
        lead = self.post("/api/leads", {"name": "Anu", "phone": "9876543210"})
        self.assertEqual(lead.status_code, 201)
        self.assertEqual(self.client.patch(f"/api/leads/{lead.json()['id']}", {"status": "converted", "value": 900},
                                           content_type="application/json").status_code, 200)
        for url in ("/api/leads", "/api/dashboard", "/api/results/week", "/api/page", "/api/links", "/api/ads", f"/api/ads/{ad}", "/api/meta"):
            self.assertEqual(self.client.get(url).status_code, 200, url)
        self.assertEqual(self.post(f"/api/ads/{ad}/status", {"spent": 300, "messages": 4}).status_code, 200)
        self.assertEqual(self.post("/api/ads").status_code, 402)
        self.assertEqual(self.post(f"/api/ads/{ad}/launch").status_code, 402)
        self.assertEqual(self.post(f"/api/ads/{ad}/meta", {"action": "launch", "confirm": True}).status_code, 402)
        self.assertEqual(self.post(f"/api/ads/{ad}/meta", {"action": "resume"}).status_code, 402)
        self.assertNotEqual(self.post(f"/api/ads/{ad}/meta", {"action": "pause"}).status_code, 402)  # needs Facebook, not a plan
        self.assertEqual(self.post("/api/ai/generate", {"kind": "caption", "topic": "x"}).status_code, 402)
        self.assertEqual(self.client.get("/api/ready").status_code, 402)
        u = self.client.get("/api/usage").json()
        self.assertEqual((u["has_plan"], u["member"], u["ads"]["left"], u["creatives"]["left"]), (False, True, 0, 0))

    def test_growth_month_and_credits(self):
        user = self.owner("9876500032")
        self.post("/api/trial/start")
        order = self.post("/api/checkout", {"plan": "growth_launch"}).json()
        self.assertEqual(self.post("/api/checkout/verify", {"order_id": order["order_id"]}).status_code, 200)
        u = allowance.usage(user)
        self.assertEqual((u["tier"], u["ads"]["limit"], u["creatives"]["limit"]), ("growth", 8, 40))
        self.assertEqual(u["resets_on"], (timezone.localdate().replace(day=1) + datetime.timedelta(days=32)).replace(day=1))
        self.fill(user, "ad", 8)
        self.assertEqual(self.post("/api/ads").json()["error"]["code"], "allowance_used")
        # 20 credits: an extra ad uses 5 of them.
        order = self.post("/api/checkout", {"plan": "images_20"}).json()
        self.assertEqual(self.post("/api/checkout/verify", {"order_id": order["order_id"]}).status_code, 200)
        self.assertEqual(self.client.get("/api/usage").json()["ads"]["left"], 4)
        self.assertEqual(self.post("/api/ads").status_code, 201)
        use = user.creative_uses.latest("id")
        self.assertEqual((use.kind, use.paid_with, use.units), ("ad", "credit", 5))
        u = self.client.get("/api/usage").json()
        self.assertEqual((u["credits"], u["ads"]["left"], u["creatives"]["left"]), (15, 3, 55))
        plans = self.client.get("/api/plans").json()
        self.assertEqual((plans["tiers"]["growth"]["ads_per_month"], plans["tiers"]["pro"]["creatives_per_month"],
                          plans["tiers"]["growth"]["videos_per_month"], plans["tiers"]["pro"]["videos_per_month"]), (8, 100, 4, 6))

    def test_message_the_day_before_the_trial_ends(self):
        user = self.owner("9876500033")
        self.post("/api/trial/start")
        self.post("/api/ads")
        DailyReminder.objects.create(user=user, time=datetime.time(9, 0))
        ends = timezone.localtime(user.entitlements.get(tier="trial").ends_at)
        day_before = (ends - datetime.timedelta(days=1)).replace(hour=10, minute=0)
        sent = [s for s in reminders.send_due(day_before, dry_run=True) if s[1] == "trial"]
        self.assertEqual(len(sent), 1)
        self.assertIn("free trial ends tomorrow", sent[0][2])
        self.assertIn("Your leads, results and page stay", sent[0][2])
        # After it ends: no "today's post is ready" (making it needs a plan).
        user.entitlements.filter(tier="trial").update(ends_at=timezone.now() - datetime.timedelta(minutes=1))
        later = timezone.localtime().replace(hour=10, minute=0)
        self.assertFalse([s for s in reminders.send_due(later, dry_run=True) if s[1] in ("morning", "evening")])
