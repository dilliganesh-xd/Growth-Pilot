"""The marketing calendar: a month of posters, carousels, reels and suggested ads, planned from the business."""
import datetime

from django.core.cache import cache
from django.core.management import call_command
from django.test import TestCase, override_settings
from django.utils import timezone

from apps.accounts.models import User
from apps.billing import allowance
from apps.learning.models import Festival

from .calendar_plan import KIND_FOR, PER_WEEK, next_month
from .models import AdCampaign, CalendarItem, MetaConnection


@override_settings(DEBUG=True, OTP_PROVIDER="console", LLM_PROVIDER="mock", META_FAKE=False)
class CalendarTest(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed", verbosity=0)

    def setUp(self):
        cache.clear()
        Festival.objects.all().delete()
        self.month = next_month(timezone.localdate())  # a whole month ahead: every day can be planned
        self.fest = Festival.objects.create(name="Test Festival", date=self.month.replace(day=20), offer_topic="Festival offer")

    def post(self, url, data=None):
        return self.client.post(url, data or {}, content_type="application/json")

    def owner(self, phone="9876500061"):
        code = self.post("/api/auth/otp/request", {"phone": phone}).json()["dev_code"]
        self.post("/api/auth/otp/verify", {"phone": phone, "code": code, "name": "Meena Raj", "consent": True})
        self.post("/api/describe", {"line": "I sell silk sarees in Karur", "category": "boutique", "shop_name": "Meena Silks",
                                    "products": "Silk sarees, Kurtis", "city": "Karur"})
        self.post("/api/trial/start")
        return User.objects.get(phone=phone)

    def cal(self, **q):
        return self.client.get("/api/calendar/month", {"month": str(self.month), **q}).json()

    def test_plan_a_month_of_posts_and_ads(self):
        user = self.owner()
        m = self.cal()
        self.assertEqual((m["planned"], m["items"], m["festivals"][0]["name"]), (False, [], "Test Festival"))
        self.assertEqual(self.post("/api/calendar/plan", {"month": str(self.month), "per_week": 4}).status_code, 200)
        m = self.cal()
        self.assertEqual((m["planned"], m["per_week"]), (True, 4))
        items = m["items"]
        posts = [i for i in items if i["kind"] != "ad"]

        end = next_month(self.month)
        posting = [self.month + datetime.timedelta(days=n) for n in range((end - self.month).days)
                   if (self.month + datetime.timedelta(days=n)).weekday() in PER_WEEK[4]]
        for day in posting:  # one post on every posting day
            self.assertEqual(len([i for i in posts if i["date"] == str(day) and i["theme"] != "festival" or
                                  i["date"] == str(day) and i["theme"] == "festival" and i["kind"] in ("poster", "reel")]) >= 1, True, day)
        # Formats follow the theme, away from the festival week.
        early = [i for i in posts if i["theme"] != "festival"]
        for i in early:
            self.assertEqual(i["kind"], KIND_FOR[i["theme"]], i)
        self.assertTrue({"poster", "carousel", "reel"} <= {i["kind"] for i in posts})
        carousel = next(i for i in posts if i["kind"] == "carousel")
        self.assertEqual(len(carousel["words"]["slides"]), 5)
        self.assertIn(carousel["product"].lower(), " ".join(carousel["words"]["slides"]).lower())
        self.assertEqual(len(set(carousel["words"]["slides"])), 5)  # no slide repeats another
        # The festival: a greeting poster on the day, festival posts the week before, and an ad starting a week before.
        self.assertTrue(any(i["date"] == str(self.fest.date) and i["kind"] == "poster" and i["festival"] == "Test Festival" for i in posts))
        ads = [i for i in items if i["kind"] == "ad"]
        self.assertEqual(len(ads), 2)
        fest_ad = next(a for a in ads if a["theme"] == "festival")
        self.assertEqual((fest_ad["date"], fest_ad["days"], fest_ad["daily_budget"]), (str(self.fest.date - datetime.timedelta(days=7)), 7, 300))
        best_ad = next(a for a in ads if a["theme"] == "best")
        self.assertEqual(datetime.date.fromisoformat(best_ad["date"]).weekday(), 0)
        self.assertEqual(sum(m["counts"].values()), len(items))
        self.assertFalse(AdCampaign.objects.filter(user=user).exists())  # suggestions only: nothing made or spent

    def test_plan_again_keeps_what_was_done_and_ads_fit_the_limit(self):
        user = self.owner("9876500062")
        MetaConnection.objects.create(user=user, token_enc="x", ad_account_id="1", page_id="2", monthly_limit=2000,
                                      consent_at=timezone.now())
        self.post("/api/calendar/plan", {"month": str(self.month), "per_week": 7})
        items = self.cal()["items"]
        self.assertEqual({a["daily_budget"] for a in items if a["kind"] == "ad"}, {140})  # ₹2,000 over 2 ads of 7 days
        posted = next(i for i in items if i["kind"] == "reel")
        r = self.client.patch(f"/api/calendar/items/{posted['id']}", {"status": "posted"}, content_type="application/json").json()
        self.assertEqual(r["status"], "posted")
        self.assertEqual(self.client.patch(f"/api/calendar/items/{posted['id']}", {"date": "2020-01-01"},
                                           content_type="application/json").json()["error"]["code"], "bad_date")
        self.post("/api/calendar/plan", {"month": str(self.month), "per_week": 3})
        again = self.cal()["items"]
        self.assertIn(posted["id"], [i["id"] for i in again])  # kept
        self.assertLess(len([i for i in again if i["kind"] != "ad"]), len([i for i in items if i["kind"] != "ad"]))
        self.assertEqual(self.cal()["per_week"], 3)
        self.assertEqual(self.post("/api/calendar/plan", {"month": "2020-01-01"}).json()["error"]["code"], "past_month")
        self.assertEqual(self.post("/api/calendar/plan", {"month": str(self.month), "per_week": 6}).json()["error"]["code"], "bad_per_week")

    def test_write_again_and_make_the_ad(self):
        user = self.owner("9876500063")
        self.post("/api/calendar/plan", {"month": str(self.month), "per_week": 4})
        items = self.cal()["items"]
        poster = next(i for i in items if i["kind"] == "poster")
        before = allowance.usage(user)["creatives"]["used"]
        r = self.post(f"/api/calendar/items/{poster['id']}/write")
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(allowance.usage(user)["creatives"]["used"], before + 1)
        ad_item = next(i for i in items if i["kind"] == "ad")
        r = self.post(f"/api/calendar/items/{ad_item['id']}/ad")
        self.assertEqual(r.status_code, 201, r.content)
        ad = AdCampaign.objects.get(pk=r.json()["ad"]["id"])
        self.assertEqual((ad.daily_budget, ad.days, ad.status), (ad_item["daily_budget"], ad_item["days"], "draft"))
        self.assertEqual(CalendarItem.objects.get(pk=ad_item["id"]).status, "made")
        self.assertEqual(self.post(f"/api/calendar/items/{ad_item['id']}/ad").json()["ad"]["id"], ad.id)  # once
        self.assertEqual(self.post(f"/api/calendar/items/{poster['id']}/ad").json()["error"]["code"], "bad_kind")

    def test_needs_a_plan_to_plan(self):
        code = self.post("/api/auth/otp/request", {"phone": "9876500064"}).json()["dev_code"]
        self.post("/api/auth/otp/verify", {"phone": "9876500064", "code": code, "name": "Anu", "consent": True})
        self.post("/api/describe", {"line": "Home bakery making cakes in Salem", "category": "cafe"})
        self.assertEqual(self.post("/api/calendar/plan", {"month": str(self.month)}).status_code, 402)
