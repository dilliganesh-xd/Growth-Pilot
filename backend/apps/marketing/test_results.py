"""Weekly results: the week's spend, chats, enquiries and sales, compared with the week before, and next steps."""
import datetime

from django.core.cache import cache
from django.core.management import call_command
from django.test import TestCase, override_settings
from django.utils import timezone

from apps.accounts.models import User

from . import results
from .models import AdCampaign, AdDay, Lead


@override_settings(DEBUG=True, OTP_PROVIDER="console", LLM_PROVIDER="mock")
class WeeklyResultsTest(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed", verbosity=0)

    def setUp(self):
        cache.clear()

    def post(self, url, data=None):
        return self.client.post(url, data or {}, content_type="application/json")

    def owner(self, phone="9876500021"):
        code = self.post("/api/auth/otp/request", {"phone": phone}).json()["dev_code"]
        self.post("/api/auth/otp/verify", {"phone": phone, "code": code, "name": "Meena Raj", "consent": True})
        self.post("/api/describe", {"line": "I sell silk sarees in Karur", "category": "boutique", "shop_name": "Meena Silks",
                                    "products": "Silk sarees", "city": "Karur"})
        self.post("/api/trial/start")
        return User.objects.get(phone=phone)

    def test_week_numbers_and_next_steps(self):
        user = self.owner()
        week = self.client.get("/api/results/week").json()
        self.assertTrue(week["empty"])
        self.assertEqual(week["next_steps"][0]["code"], "first_ad")
        self.assertFalse(week["has_prev"])

        # An ad launched the guided way: the owner types what Meta shows. Before this week it had spent ₹400 for 10 chats.
        ad = self.post("/api/ads").json()
        start = results.monday(timezone.localdate())
        AdDay.objects.create(ad_id=ad["id"], date=start - datetime.timedelta(days=1), spent=400, messages=10)
        self.post(f"/api/ads/{ad['id']}/status", {"status": "launched", "spent": "1,000", "messages": 20})

        ids = [self.post("/api/leads", {"name": n, "phone": "98765000" + str(30 + i), "source": "ad", "ad": ad["id"]}).json()["id"]
               for i, n in enumerate(["Anu", "Banu", "Chitra"])]
        self.client.patch(f"/api/leads/{ids[0]}", {"status": "converted", "value": 2500}, content_type="application/json")
        self.client.patch(f"/api/leads/{ids[1]}", {"status": "converted"}, content_type="application/json")

        week = self.client.get("/api/results/week").json()
        n = week["numbers"]
        self.assertEqual((n["spent"], n["chats"], n["cost_per_chat"]), (600, 10, 60))
        self.assertEqual((n["enquiries"], n["bought"], n["sales"], n["value_missing"]), (3, 2, 2500, 1))
        self.assertEqual((n["cost_per_customer"], n["return_per_rupee"]), (300, 4.2))
        self.assertEqual((week["previous"]["spent"], week["previous"]["chats"]), (400, 10))
        self.assertEqual(week["sources"], {"ad": 3})
        row = week["ads"][0]
        self.assertEqual((row["id"], row["spent"], row["chats"], row["enquiries"], row["bought"], row["sales"]), (ad["id"], 600, 10, 3, 2, 2500))
        codes = [s["code"] for s in week["next_steps"]]
        self.assertIn("add_value", codes)
        self.assertNotIn("mark_bought", codes)  # someone bought
        self.assertLessEqual(len(codes), 3)

        # Moving a lead back from Bought takes it out of the week's sales.
        self.client.patch(f"/api/leads/{ids[0]}", {"status": "contacted"}, content_type="application/json")
        self.assertIsNone(Lead.objects.get(pk=ids[0]).converted_at)
        self.assertEqual(self.client.get("/api/results/week").json()["numbers"]["sales"], 0)

        # A week before the owner joined shows their first week; a future week shows this one.
        self.assertEqual(self.client.get("/api/results/week?start=2020-01-06").json()["week_start"], str(start))
        self.assertEqual(self.client.get("/api/results/week?start=2999-01-01").json()["week_start"], str(start))
        self.assertEqual(self.client.get("/api/results/week?start=nope").json()["error"]["code"], "bad_date")

        self.assertEqual(results.short_text(user, start), "₹600 on ads, 10 WhatsApp chats, 3 enquiries, 1 bought")
        self.assertEqual(results.short_text(user, start, "hi"), "ads पर ₹600, 10 WhatsApp chats, 3 पूछताछ, 1 ने खरीदा")

    def test_running_ad_with_spend_and_no_chats_asks_for_a_new_picture(self):
        user = self.owner("9876500022")
        ad = AdCampaign.objects.create(user=user, headline="Silk sarees", primary_text="x", poster_headline="x", poster_cta="x",
                                       whatsapp_text="Hi", status="launched", launch_mode="meta", launched_at=timezone.now(), spent=700, messages=0)
        results.record(ad)
        steps = self.client.get("/api/results/week").json()["next_steps"]
        self.assertIn({"code": "new_picture", "to": f"/app/ads/{ad.id}", "params": {"ad": "Silk sarees", "spent": 700}}, steps)

    def test_needs_a_plan(self):
        code = self.post("/api/auth/otp/request", {"phone": "9876500023"}).json()["dev_code"]
        self.post("/api/auth/otp/verify", {"phone": "9876500023", "code": code, "name": "Anu", "consent": True})
        self.assertEqual(self.client.get("/api/results/week").status_code, 409)  # describe the business first
        self.post("/api/describe", {"line": "Home bakery making cakes in Salem", "category": "cafe"})
        self.assertEqual(self.client.get("/api/results/week").status_code, 402)
