"""v2: from one line to a WhatsApp lead."""
from unittest.mock import patch

from django.core.cache import cache
from django.core.management import call_command
from django.test import TestCase, override_settings

from apps.accounts.models import User

from .models import AdCampaign, Lead, LinkClick, TrackedLink


@override_settings(DEBUG=True, OTP_PROVIDER="console", LLM_PROVIDER="mock", SITE_URL="https://app.example.com")
class MarketingTest(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed", verbosity=0)

    def setUp(self):
        cache.clear()

    def post(self, url, data=None):
        return self.client.post(url, data or {}, content_type="application/json")

    def patch(self, url, data):
        return self.client.patch(url, data, content_type="application/json")

    def signup(self, phone):
        code = self.post("/api/auth/otp/request", {"phone": phone}).json()["dev_code"]
        r = self.post("/api/auth/otp/verify", {"phone": phone, "code": code, "name": "Meena Raj", "consent": True})
        self.assertEqual(r.status_code, 200, r.content)

    def describe(self):
        r = self.post("/api/describe", {"line": "I sell silk sarees and kurtis in Karur", "category": "boutique", "shop_name": "Meena Silks",
                                        "products": "Silk sarees, Kurtis", "city": "Karur", "whatsapp": "+91 98765 43210", "instagram": "@meenasilks"})
        self.assertEqual(r.status_code, 200, r.content)
        return r.json()["me"]

    def test_describe_first_ad_and_guided_launch(self):
        self.signup("9876500001")
        self.assertEqual(self.post("/api/describe", {"line": "sarees", "category": "boutique"}).json()["error"]["code"], "line_required")
        self.assertEqual(self.post("/api/describe", {"line": "I sell silk sarees in Karur", "category": "nope"}).json()["error"]["code"], "category_required")
        me = self.describe()
        self.assertTrue(me["interview_completed"])
        user = User.objects.get(phone="9876500001")
        self.assertEqual((user.business.contact_phone, user.business.instagram_handle, user.business.segment.slug), ("9876543210", "meenasilks", "boutique"))

        # The first ad is free before a plan: words, WhatsApp message, audience and a small budget.
        r = self.post("/api/ads", {"offer": "Free delivery in Karur"})
        self.assertEqual(r.status_code, 201, r.content)
        ad = r.json()
        self.assertEqual((ad["product"], ad["location"], ad["gender"], ad["status"]), ("Silk sarees", "Karur", "women", "draft"))
        self.assertIn("Looking for silk sarees?", ad["primary_text"])  # lower-case mid-sentence
        self.assertTrue(ad["primary_text"].startswith("Free delivery in Karur."))
        self.assertIn("fashion", ad["interests"])
        self.assertEqual((ad["daily_budget"], ad["days"], ad["total_budget"]), (300, 7, 2100))
        self.assertEqual(self.post("/api/ads").json()["error"]["code"], "plan_required")  # the second one needs a plan
        self.assertEqual(self.client.get("/api/ads").status_code, 402)

        self.post("/api/trial/start")
        self.assertEqual(len(self.client.get("/api/ads").json()["ads"]), 1)
        url = f"/api/ads/{ad['id']}"
        self.assertEqual(self.patch(url, {"age_min": 40, "age_max": 30}).json()["error"]["code"], "bad_age")
        self.assertEqual(self.patch(url, {"daily_budget": 50}).json()["error"]["code"], "bad_budget")
        self.assertEqual(self.patch(url, {"platforms": ["tiktok"]}).json()["error"]["code"], "platform_required")
        r = self.patch(url, {"daily_budget": "500", "days": 14, "interests": ["weddings", "hacking"], "headline": "Wedding silks", "age_min": 25, "age_max": 50}).json()
        self.assertEqual((r["total_budget"], r["interests"], r["headline"], r["age_min"]), (7000, ["weddings"], "Wedding silks", 25))

        # Guided launch: everything to paste into Meta, plus the ad's own tracked WhatsApp link.
        r = self.post(f"{url}/launch").json()
        self.assertEqual((r["mode"], r["whatsapp_number"]), ("guided", "9876543210"))
        self.assertTrue(r["link_url"].startswith("https://app.example.com/w/"))
        self.assertEqual(TrackedLink.objects.filter(ad_id=ad["id"]).count(), 1)
        self.post(f"{url}/launch")
        self.assertEqual(TrackedLink.objects.filter(ad_id=ad["id"]).count(), 1)  # the same link again
        r = self.post(f"{url}/status", {"status": "launched"}).json()
        self.assertEqual(r["status"], "launched")
        self.assertIsNotNone(r["launched_at"])
        r = self.post(f"{url}/status", {"status": "ended", "spent": "2,100", "messages": 18}).json()
        self.assertEqual((r["status"], r["spent"], r["messages"]), ("ended", 2100, 18))

        # The short link opens the owner's WhatsApp with the ad's message, and counts.
        code = r["link"]["code"]
        resp = self.client.get(f"/w/{code}")
        self.assertEqual(resp.status_code, 302)
        self.assertTrue(resp["Location"].startswith("https://wa.me/919876543210?text=Hi"))
        self.client.get(f"/w/{code}")
        self.assertEqual((TrackedLink.objects.get(code=code).clicks, LinkClick.objects.count()), (2, 2))
        self.assertEqual(self.client.get("/w/nothere").status_code, 404)

    def test_leads_links_page_and_dashboard(self):
        self.signup("9876500002")
        self.describe()
        self.assertEqual(self.client.get("/api/leads").status_code, 402)
        self.post("/api/trial/start")

        self.assertEqual(self.post("/api/leads", {"name": ""}).json()["error"]["code"], "name_required")
        self.assertEqual(self.post("/api/leads", {"name": "Priya", "phone": "123"}).json()["error"]["code"], "invalid_phone")
        r = self.post("/api/leads", {"name": "Priya", "phone": "9123456789", "need": "Wedding saree", "source": "instagram"})
        self.assertEqual(r.status_code, 201)
        lead = r.json()
        self.assertEqual(lead["status"], "new")
        self.assertIsNotNone(lead["follow_up_on"])  # new leads get a follow-up for tomorrow
        self.post("/api/leads", {"name": "Arun", "source": "walkin", "status": "contacted", "follow_up_on": "2026-01-01"})
        data = self.client.get("/api/leads").json()
        self.assertEqual((data["counts"]["total"], data["counts"]["by_status"]["new"], data["counts"]["due"]), (2, 1, 1))
        self.assertEqual([x["name"] for x in self.client.get("/api/leads?status=due").json()["leads"]], ["Arun"])
        self.assertEqual([x["name"] for x in self.client.get("/api/leads?q=wedding").json()["leads"]], ["Priya"])
        self.assertEqual([x["name"] for x in self.client.get("/api/leads?source=walkin").json()["leads"]], ["Arun"])
        r = self.patch(f"/api/leads/{lead['id']}", {"status": "converted", "value": "4500"}).json()
        self.assertEqual((r["status"], r["value"], r["follow_up_on"]), ("converted", 4500, None))
        self.assertEqual(self.patch(f"/api/leads/{lead['id']}", {"source": "tv"}).json()["error"]["code"], "bad_source")

        # Tracked links for posts and the Instagram bio.
        self.assertEqual(self.post("/api/links", {"label": ""}).json()["error"]["code"], "label_required")
        link = self.post("/api/links", {"label": "Instagram bio", "channel": "bio", "text": "Hi! I came from Instagram"}).json()
        self.assertTrue(link["url"].endswith(f"/w/{link['code']}"))
        self.client.get(f"/w/{link['code']}")

        # Enquiry page: made from the shop name; the public form becomes a lead.
        page = self.client.get("/api/page").json()
        self.assertEqual(page["slug"], "meena-silks")
        self.patch("/api/page", {"offer": "Free delivery in Karur", "headline": "Silk for every day"})
        pub = self.client.get("/api/p/meena-silks").json()
        self.assertEqual((pub["shop"], pub["offer"], pub["city"], pub["products"]), ("Meena Silks", "Free delivery in Karur", "Karur", ["Silk sarees", "Kurtis"]))
        self.assertTrue(pub["whatsapp_url"].startswith("https://wa.me/919876543210"))
        self.client.logout()
        self.assertEqual(self.post("/api/p/meena-silks/enquiry", {"name": "K", "phone": "9123456780"}).json()["error"]["code"], "name_required")
        self.assertEqual(self.post("/api/p/meena-silks/enquiry", {"name": "Kavya", "phone": "12"}).json()["error"]["code"], "invalid_phone")
        self.assertEqual(self.post("/api/p/meena-silks/enquiry", {"name": "Kavya", "phone": "9123456780", "need": "Blue kurti in M"}).status_code, 201)
        self.post("/api/p/meena-silks/enquiry", {"name": "Bot", "phone": "9123456780", "website": "spam.example"})  # hidden field: ignored
        self.assertEqual(Lead.objects.filter(source="page").count(), 1)
        for _ in range(3):
            self.post("/api/p/meena-silks/enquiry", {"name": "Kavya", "phone": "9123456780"})
        self.assertEqual(self.post("/api/p/meena-silks/enquiry", {"name": "Kavya", "phone": "9123456780"}).status_code, 429)
        self.assertEqual(self.client.get("/api/p/nobody-here").status_code, 404)

        cache.clear()  # past the login-code resend wait
        self.signup("9876500002")
        self.assertEqual(self.patch("/api/page", {"slug": "x"}).json()["error"]["code"], "bad_slug")
        self.patch("/api/page", {"enabled": False})
        self.assertEqual(self.client.get("/api/p/meena-silks").status_code, 404)

        d = self.client.get("/api/dashboard").json()
        self.assertEqual((d["leads"]["total"], d["leads_week"], d["bought_month"], d["bought_value_month"], d["clicks_week"]), (5, 5, 1, 4500, 1))  # 2 typed + 3 from the page
        self.assertEqual(d["page"]["slug"], "meena-silks")

    def test_ai_ad_never_invents_numbers(self):
        from apps.coach import llm
        from . import ai
        self.signup("9876500003")
        self.describe()
        user = User.objects.get(phone="9876500003")
        with patch.object(llm, "use_mock", return_value=False), patch.object(llm, "_json_call", return_value={
                "headline": "Silk sarees for weddings", "primary_text": "Flat 50% off today only!", "poster_headline": "Wedding silks",
                "poster_cta": "Chat now", "whatsapp_text": "Hi! Is this available?", "interests": ["weddings", "astrology"],
                "age_min": 25, "age_max": 99, "gender": "women"}):
            ad = ai.build_ad(user, "I sell silk sarees", "Silk sarees", "", "en")
        self.assertEqual(ad["headline"], "Silk sarees for weddings")
        self.assertNotIn("50%", ad["primary_text"])  # invented discount: template text instead
        self.assertEqual(ad["interests"], ["weddings"])
        self.assertEqual((ad["age_min"], ad["age_max"]), (20, 45))  # out of range: category default
        self.assertEqual(AdCampaign.objects.count(), 0)

    def test_guest_preview_then_sign_up_keeps_the_ad(self):
        # No login: the first ad from what they typed or said, before any phone number.
        self.assertEqual(self.post("/api/ads/preview", {"line": "cakes", "category": "cafe"}).json()["error"]["code"], "line_required")
        self.assertEqual(self.post("/api/ads/preview", {"line": "Home bakery in Chennai", "category": "x"}).json()["error"]["code"], "category_required")
        r = self.post("/api/ads/preview", {"line": "Home bakery making custom cakes in Chennai", "category": "cafe", "shop_name": "Sugar Bloom",
                                           "products": "Custom cakes, Cupcakes", "city": "Chennai", "language": "en"})
        self.assertEqual(r.status_code, 200, r.content)
        preview = r.json()
        self.assertEqual((preview["product"], preview["location"], preview["gender"], preview["total_budget"]), ("Custom cakes", "Chennai", "all", 2100))
        self.assertIn("Looking for custom cakes?", preview["primary_text"])
        self.assertEqual(AdCampaign.objects.count(), 0)  # nothing saved before sign-up

        # Then the phone number; the same ad is saved as their first one.
        self.signup("9876500004")
        self.post("/api/describe", {"line": preview["line"], "category": "cafe", "shop_name": "Sugar Bloom", "products": "Custom cakes, Cupcakes", "city": "Chennai"})
        words = {**preview, "headline": "Cakes made your way"}
        r = self.post("/api/ads", {"line": preview["line"], "product": preview["product"], "words": words})
        self.assertEqual(r.status_code, 201, r.content)
        self.assertEqual((r.json()["headline"], r.json()["primary_text"]), ("Cakes made your way", preview["primary_text"]))
        self.assertEqual(r.json()["status"], "draft")
