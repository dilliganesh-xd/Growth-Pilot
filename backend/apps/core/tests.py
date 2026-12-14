"""End-to-end API journey: sign up, interview, score, pay, challenge, learn, coach, refund, delete."""
import datetime
import tempfile

from django.core.management import call_command
from django.test import TestCase, override_settings
from django.utils import timezone

from apps.accounts.models import User
from apps.core.models import SiteConfig


@override_settings(DEBUG=True, OTP_PROVIDER="console", LLM_PROVIDER="mock", RAZORPAY_KEY_ID="", RAZORPAY_KEY_SECRET="")
class JourneyTest(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed", verbosity=0)

    def post(self, url, data=None):
        return self.client.post(url, data or {}, content_type="application/json")

    def signup(self, phone="9876543210"):
        cfg = SiteConfig.get()
        cfg.challenge_daily_unlock = False
        cfg.save()
        r = self.post("/api/auth/otp/request", {"phone": phone})
        self.assertEqual(r.status_code, 200, r.content)
        code = r.json()["dev_code"]
        r = self.post("/api/auth/otp/verify", {"phone": phone, "code": "000000" if code != "000000" else "111111"})
        self.assertEqual(r.json()["error"]["code"], "name_required")
        r = self.post("/api/auth/otp/verify", {"phone": phone, "code": code, "name": "Priya Kumar", "consent": True})
        self.assertEqual(r.status_code, 200, r.content)
        return r.json()["me"]

    def start_trial(self):
        r = self.post("/api/trial/start")
        self.assertEqual(r.status_code, 200, r.content)
        return r.json()

    def buy(self, plan="sprint"):
        if plan == "sprint":  # the Rs 149 week is now the free 7-day trial
            return self.start_trial()
        order = self.post("/api/checkout", {"plan": plan}).json()
        r = self.post("/api/checkout/verify", {"order_id": order["order_id"]})
        self.assertEqual(r.status_code, 200, r.content)
        return r.json()

    def do_day(self, day, note=""):
        """One step of the path: the day's short lesson first (if it has one), then its task."""
        d = self.client.get(f"/api/challenge/{day}").json()
        if d["lesson"] and not d["lesson"]["completed"]:
            r = self.post(f"/api/learn/{d['lesson']['slug']}/progress", {"step": 2, "complete": True})
            self.assertEqual(r.status_code, 200, r.content)
        r = self.post(f"/api/challenge/{day}/done", {"note": note})
        self.assertEqual(r.status_code, 200, (day, r.content))
        return r.json()

    def interview(self):
        data = self.client.get("/api/interview").json()
        for q in data["questions"]:
            if q["kind"] == "text":
                r = self.post("/api/interview/answer", {"key": q["key"], "values": [], "text": "Meena Boutique"})
                self.assertEqual(r.status_code, 200, (q["key"], r.content))
                continue
            if q["key"] == "segment":
                val = ["boutique"]
            elif q["key"] == "channels":
                val = ["instagram", "whatsapp"]
            elif q["key"] == "language":
                val = ["en"]
            elif q["key"] in ("customer_list", "reactivation", "reviews"):
                val = [q["options"][0 if q["key"] == "customer_list" else -1]["value"]]  # a beginner: no list, no outreach yet
            elif q["kind"] == "multi":
                val = [o["value"] for o in q["options"] if o["value"] != "other"][:2]
            else:
                val = [q["options"][1]["value"]] if q["key"] != "challenge" else ["enquire_no_buy"]
            r = self.post("/api/interview/answer", {"key": q["key"], "values": val})
            self.assertEqual(r.status_code, 200, (q["key"], r.content))
        self.assertTrue(self.post("/api/interview/followup").json()["question"])
        self.post("/api/interview/followup/answer", {"text": "Maybe 2 of 10"})
        r = self.post("/api/interview/complete")
        self.assertEqual(r.status_code, 200, r.content)
        return r.json()

    def test_paywall_journey(self):
        me = self.signup()
        self.assertEqual(me["arm"], "paywall")
        self.assertEqual(self.client.get("/api/home").status_code, 409)  # interview first
        res = self.interview()
        self.assertTrue(0 < res["score"]["overall"] < 100)
        self.assertEqual(len(res["focus"]), 3)
        self.assertEqual(res["focus"][0]["key"], "whatsapp_better")  # matches the challenge
        self.assertTrue(res["avoid_ads"])
        self.assertFalse(res["challenge_unlocked"])

        # Nothing in the app is free: only the report.
        self.assertEqual(self.client.get("/api/path").status_code, 402)
        self.assertEqual(self.client.get("/api/learn/instagram-content").status_code, 402)

        plans = self.client.get("/api/plans").json()
        self.assertEqual([p["code"] for p in plans["plans"]], ["growth_launch", "pro_monthly"])
        self.assertEqual(plans["mode"], "mock")
        # 7 days free instead of a paid first week; the trial plan itself is never sold.
        self.assertEqual(self.post("/api/checkout", {"plan": "trial"}).status_code, 400)
        me = self.start_trial()
        self.assertEqual((me["tier"], me["trial"]["active"], me["trial"]["days_left"]), ("trial", True, 7))
        self.assertEqual(self.start_trial()["trial"]["ends_at"], me["trial"]["ends_at"])  # only once

        # The path: Day 1 is open; a day's lesson comes before its task; later lessons open with their day.
        path = self.client.get("/api/path").json()
        self.assertEqual(path["current"]["day"], 1)
        self.assertEqual(path["current"]["lesson"]["slug"], "make-ai-understand")
        self.assertEqual([w["unlocked"] for w in path["weeks"]], [True, False, False, False])
        self.assertEqual(self.post("/api/challenge/3/done").status_code, 409)
        r = self.post("/api/challenge/1/done")
        self.assertEqual(r.json()["error"]["code"], "lesson_first")
        # The free trial opens every lesson, even later and Growth ones.
        self.assertEqual(self.client.get("/api/learn/simple-reels").status_code, 200)
        self.assertEqual(self.client.get("/api/learn/monthly-plan").status_code, 200)
        for day in range(1, 8):
            path = self.do_day(day, "done")
        self.assertTrue(path["week1_done"])
        self.assertEqual(self.client.get("/api/learn/simple-reels").status_code, 200)
        lessons = {l["slug"]: l for l in self.client.get("/api/learn").json()["lessons"]}
        self.assertEqual((lessons["offers-that-sell"]["day"], lessons["offers-that-sell"]["completed"]), (6, True))
        self.assertIsNone(lessons["monthly-plan"]["lock"])
        self.assertEqual(self.client.get("/api/home").json()["today"]["kind"], "upgrade")

        # AI generate + save to content plan
        gen = self.post("/api/ai/generate", {"kind": "posts", "topic": "Cotton kurti"}).json()
        self.assertEqual(len(gen["items"]), 3)
        saved = self.post("/api/content", {"kind": "posts", "items": gen["items"], "source": "lesson:instagram-content"})
        self.assertEqual(saved.status_code, 201)
        self.assertEqual(len(self.client.get("/api/content").json()["items"]), 3)

        # Coach streaming
        r = self.client.post("/api/coach/send", {"message": "Should I run ads now?"}, content_type="application/json")
        body = b"".join(r.streaming_content).decode()
        self.assertIn("event: delta", body)
        self.assertIn("event: done", body)
        self.assertEqual(len(self.client.get("/api/coach").json()["messages"]), 2)

        # Home
        home = self.client.get("/api/home").json()
        self.assertEqual(home["tier"], "trial")

        # The trial ends; the owner pays for Growth.
        from apps.billing.models import Entitlement
        Entitlement.objects.filter(tier="trial", user__phone="9876543210").update(ends_at=timezone.now())
        self.assertEqual(self.client.get("/api/me").json()["tier"], "free")
        self.buy("growth_launch")
        self.assertEqual(self.client.get("/api/me").json()["tier"], "growth")

        # Refund within 7 days, then admin approval revokes access
        billing = self.client.get("/api/billing").json()
        oid = billing["orders"][0]["id"]
        self.assertTrue(billing["orders"][0]["refund_eligible"])
        self.assertEqual(self.post("/api/billing/refund", {"order_id": oid, "reason": "test"}).json()["status"], "pending")
        from apps.billing.models import RefundRequest
        from apps.billing.views import approve_refund
        approve_refund(RefundRequest.objects.get(), None)
        self.assertEqual(self.client.get("/api/me").json()["tier"], "free")

        # Delete account keeps the order, unlinked
        self.assertEqual(self.post("/api/me/delete", {"confirm": "DELETE"}).status_code, 200)
        self.assertFalse(User.objects.filter(phone="9876543210").exists())
        from apps.billing.models import Order
        self.assertEqual(Order.objects.get().phone_last4, "3210")

    def test_no_free_plan(self):
        me = self.signup(phone="9123456780")
        self.assertEqual(me["arm"], "paywall")
        self.assertFalse(me["has_plan"])
        self.interview()
        # The report stays free; the app needs a plan.
        self.assertEqual(self.client.get("/api/results").status_code, 200)
        for url in ("/api/home", "/api/learn", "/api/path", "/api/coach", "/api/content",
                    "/api/checkin", "/api/reports/weekly", "/api/ai/quota"):
            self.assertEqual(self.client.get(url).status_code, 402, url)
        self.assertEqual(self.post("/api/ai/generate", {"kind": "offer", "topic": "saree"}).status_code, 402)
        r = self.client.post("/api/coach/send", {"message": "Hi"}, content_type="application/json")
        self.assertEqual(r.status_code, 402)
        plans = self.client.get("/api/plans").json()
        self.assertEqual([p["code"] for p in plans["plans"]], ["growth_launch", "pro_monthly"])
        self.assertEqual(set(plans["tiers"]), {"sprint", "growth", "pro"})
        self.buy()
        self.assertTrue(self.client.get("/api/me").json()["has_plan"])
        self.assertEqual(self.client.get("/api/learn/make-ai-understand").status_code, 200)
        self.assertEqual(self.client.get("/api/home").status_code, 200)

    def test_limits_and_otp_guards(self):
        self.signup(phone="9000000001")
        self.interview()
        self.buy()
        self.assertEqual(self.post("/api/auth/otp/request", {"phone": "12345"}).status_code, 400)
        for _ in range(25):
            self.post("/api/ai/generate", {"kind": "offer", "topic": "saree"})
        r = self.post("/api/ai/generate", {"kind": "offer", "topic": "saree"})
        self.assertEqual(r.status_code, 429)
        self.assertEqual(r.json()["error"]["code"], "limit_reached")

    def test_admin_metrics_dashboard(self):
        self.signup(phone="9000000003")
        self.interview()
        staff = User.objects.create_superuser(phone="9999900000", password="x-test-only")
        self.client.force_login(staff)
        r = self.client.get("/admin/metrics/")
        self.assertEqual(r.status_code, 200)
        self.assertContains(r, "All owners")
        self.assertContains(r, "Finished interview")
        self.assertEqual(self.client.get("/admin/").status_code, 200)

    def test_onboarding_first_flow_and_report(self):
        # Questions are public so onboarding works before sign-up.
        qs = self.client.get("/api/onboarding/questions").json()["questions"]
        self.assertTrue(any(q["key"] == "daily_time" for q in qs))
        answers = {}
        for q in qs:
            if q["key"] == "segment":
                answers[q["key"]] = {"values": ["boutique"]}
            elif q["key"] == "channels":
                answers[q["key"]] = {"values": ["instagram"]}
            elif q["kind"] == "multi":
                answers[q["key"]] = {"values": [o["value"] for o in q["options"] if o["value"] != "other"][:2]}
            elif q["key"] == "city":
                answers[q["key"]] = {"values": ["other"], "text": "Erode"}
            elif q["kind"] == "text":
                answers[q["key"]] = {"values": [], "text": "Meena Boutique"}
            else:
                answers[q["key"]] = {"values": [q["options"][0]["value"]]}
        # Questions, then marks, then OTP: the score is shown before sign-up and nothing is saved.
        guest = self.client.post("/api/onboarding/score", {"answers": answers}, content_type="application/json")
        self.assertEqual(guest.status_code, 200)
        guest = guest.json()
        self.assertEqual(self.client.post("/api/onboarding/score", {"answers": {}}, content_type="application/json").status_code, 400)
        self.signup(phone="9000000004")
        r = self.post("/api/interview/bulk", {"answers": answers})
        self.assertEqual(r.json()["missing"], [])
        res = self.post("/api/interview/complete").json()
        self.assertEqual(res["profile"]["city"], "Erode")
        self.assertEqual(res["score"]["overall"], guest["score"]["overall"])
        self.assertEqual(res["score"]["areas"], guest["score"]["areas"])
        self.assertEqual(res["benchmark"]["source"], "estimate")
        pts = res["projection"]["points"]
        self.assertEqual(len(pts), 5)
        self.assertGreaterEqual(pts[-1]["overall"], pts[0]["overall"])
        self.assertTrue(res["tiles"])
        # Your Revenue Opportunity: one card per monetizable gap, each from its own business inputs.
        # Fewer than 5 enquiries a week, always follows up, monthly offers, orders under Rs 500, under 20 customers a month.
        opp = res["opportunity"]
        self.assertEqual(guest["opportunity"]["combined"], opp["combined"])
        items = {it["key"]: it for it in opp["items"]}
        conv = items["conversion"]
        self.assertEqual((conv["metric"]["now"], conv["metric"]["potential"]), (30, 35))
        self.assertEqual({a["key"]: (a["value"], a["source"]) for a in conv["assumptions"]}["order_value"], (350, "answer"))
        self.assertEqual(conv["monthly"]["value"], 300)  # 16 enquiries x 5% x Rs 350
        self.assertEqual(conv["yearly"]["value"], 3600)
        self.assertEqual(items["repeat_business"]["monthly"]["value"], 400)  # 12 customers x 10% x Rs 350
        # No saved numbers: reactivation is shown as an opportunity, never as rupees.
        self.assertFalse(items["reactivation"]["monetized"])
        self.assertIsNone(items["reactivation"]["monthly"])
        # Conversion and repeat may overlap: the combined total is cut, not simply added.
        self.assertTrue(opp["combined"]["overlap_adjusted"])
        self.assertEqual(opp["combined"]["monthly"]["value"], 600)
        self.assertEqual(len(opp["priorities"]), 3)
        self.assertEqual(res["progress"]["start"]["overall"], res["score"]["overall"])
        self.assertIsNone(res["progress"]["actual"])
        patch = lambda d: self.client.patch("/api/business", d, content_type="application/json")
        self.assertEqual(patch({"order_value": "abc"}).status_code, 400)
        self.assertEqual(patch({"order_value": "3,000"}).status_code, 200)
        conv = next(it for it in self.client.get("/api/results").json()["opportunity"]["items"] if it["key"] == "conversion")
        self.assertEqual((conv["monthly"]["value"], conv["confidence"]), (2400, "medium"))
        # The owner's own weekly numbers replace the estimate and are tracked against it.
        from apps.learning.models import WeekResult
        WeekResult.objects.create(user=User.objects.get(phone="9000000004"), week_start=timezone.localdate(),
                                  enquiries=10, sales=4, reactivated=1, revenue=12000)
        res = self.client.get("/api/results").json()
        conv = next(it for it in res["opportunity"]["items"] if it["key"] == "conversion")
        self.assertEqual(conv["confidence"], "high")
        self.assertEqual(conv["monthly"], {"value": 6000, "low": 6000, "high": 6000})  # 40 x 5% x Rs 3,000
        act = res["progress"]["actual"]
        self.assertEqual((act["weeks"], act["conversion"], act["conversion_start"], act["reactivated"], act["revenue"]), (1, 40, 30, 1, 12000))
        self.buy()
        home =self.client.get("/api/home").json()
        self.assertEqual(home["streak"]["count"], 1)
        week = self.client.get("/api/reports/weekly").json()
        self.assertEqual(week["number"], 1)
        self.assertEqual(week["active_days"], 1)

    def test_checkin_rescore(self):
        self.signup(phone="9000000002")
        self.interview()
        self.buy()
        r = self.post("/api/checkin", {"answers": {"posting": ["daily"], "followup": ["always"]}})
        self.assertEqual(r.status_code, 200)
        self.assertGreater(r.json()["overall"], r.json()["previous"]["overall"])

    def test_weekly_tasks_after_challenge(self):
        self.signup(phone="9000000005")
        self.interview()
        self.buy("sprint")
        for day in range(1, 8):
            path = self.do_day(day)
        self.assertEqual((path["done_count"], path["total"]), (7, 22))

        # Weeks 2-4 need the Growth plan.
        self.assertEqual([w["number"] for w in path["weeks"]], [1, 2, 3, 4])
        self.assertFalse(path["weeks"][1]["unlocked"])
        self.assertEqual(self.post("/api/challenge/8/done").status_code, 402)

        self.buy("growth_launch")
        path = self.client.get("/api/path").json()
        self.assertTrue(path["weeks"][1]["unlocked"])
        self.assertEqual(path["current"]["day"], 8)
        self.assertEqual(self.post("/api/challenge/10/done").status_code, 409)
        day = self.client.get("/api/challenge/8").json()
        self.assertEqual((day["week"], day["position"], day["total"], day["next_day"], day["lesson"]), (2, 1, 5, 9, None))
        self.do_day(8)
        home = self.client.get("/api/home").json()
        self.assertEqual((home["today"]["kind"], home["today"]["day"]), ("day", 9))
        self.assertEqual(home["today"]["lesson"]["slug"], "product-descriptions")
        self.assertEqual(self.post("/api/challenge/9/done").json()["error"]["code"], "lesson_first")
        path = self.do_day(9)
        self.assertEqual(path["done_count"], 9)

    def test_post_ideas_come_with_photo_tips(self):
        self.signup(phone="9000000006")
        self.interview()
        self.buy()
        items = self.post("/api/ai/generate", {"kind": "posts", "topic": ""}).json()["items"]
        self.assertEqual(len(items), 3)
        self.assertTrue(all(i["photo"] for i in items))
        replies = self.post("/api/ai/generate", {"kind": "replies", "topic": ""}).json()["items"]
        self.assertTrue(all(i["photo"] == "" for i in replies))

    def test_growth_subscription_cancel_and_renew(self):
        from apps.billing.models import Subscription
        from apps.billing.views import renew_mock
        from apps.core.models import SiteConfig
        self.signup(phone="9000000007")
        self.interview()
        self.buy("sprint")
        # The challenge is a one-time first step; the launch price replaces Growth's normal monthly price.
        self.assertEqual([p["code"] for p in self.client.get("/api/plans").json()["plans"]], ["growth_launch", "pro_monthly"])
        cfg = SiteConfig.get()
        cfg.launch_offer = False
        cfg.save()
        self.assertEqual([p["code"] for p in self.client.get("/api/plans").json()["plans"]], ["growth_monthly", "pro_monthly"])
        cfg.launch_offer = True
        cfg.save()
        order = self.post("/api/checkout", {"plan": "growth_launch"}).json()
        self.assertTrue(order["recurring"])
        self.assertEqual(self.post("/api/checkout/verify", {"order_id": order["order_id"]}).json()["tier"], "growth")
        sub = self.client.get("/api/billing").json()["subscription"]
        self.assertEqual((sub["code"], sub["status"], sub["cancel_at_period_end"]), ("growth_launch", "active", False))
        # Yearly plans come after the first success: here, finishing the 7-day challenge.
        self.assertEqual([p["code"] for p in self.client.get("/api/plans").json()["plans"]], ["pro_monthly"])
        self.assertIsNone(self.client.get("/api/home").json()["upsell"])
        for day in range(1, 8):
            self.do_day(day)
        self.assertEqual([p["code"] for p in self.client.get("/api/plans").json()["plans"]], ["growth_yearly", "pro_monthly", "pro_yearly"])
        self.assertEqual(self.client.get("/api/home").json()["upsell"]["code"], "growth_yearly")
        # A renewal continues from the end of the paid period.
        row = Subscription.objects.get()
        first_end = row.current_end
        renew_mock(row)
        row.refresh_from_db()
        self.assertEqual((row.current_end - first_end).days, 30)

        # Switching to Pro starts when the paid Growth period ends; Growth stops renewing.
        order = self.post("/api/checkout", {"plan": "pro_monthly"}).json()
        self.assertIsNotNone(order["starts_at"])
        self.post("/api/checkout/verify", {"order_id": order["order_id"]})
        bill = self.client.get("/api/billing").json()
        self.assertEqual((bill["tier"], bill["subscription"]["code"], bill["subscription"]["cancel_at_period_end"]), ("growth", "growth_launch", True))
        self.assertEqual(bill["scheduled"]["code"], "pro_monthly")
        self.assertEqual(self.client.get("/api/plans").json()["plans"], [])  # one switch at a time
        # Cancelling stops renewal (and drops the switch); access stays until the period ends.
        r = self.post("/api/billing/subscription/cancel").json()
        self.assertTrue(r["subscription"]["cancel_at_period_end"])
        self.assertIsNone(self.client.get("/api/billing").json()["scheduled"])
        self.assertEqual(self.client.get("/api/me").json()["tier"], "growth")

    @override_settings(MEDIA_ROOT=tempfile.mkdtemp())
    def test_packs_images_and_expert_help(self):
        self.signup(phone="9000000011")
        self.interview()
        self.buy("sprint")
        packs = {p["code"]: p for p in self.client.get("/api/packs").json()["packs"]}
        self.assertEqual(packs["pack_google"]["state"], "buy")
        self.assertEqual(packs["pack_salon"]["state"], "soon")
        detail = self.client.get("/api/packs/pack_google").json()
        self.assertNotIn("why", detail["tasks"][0])  # a preview only, until bought
        self.assertEqual(self.post("/api/packs/pack_google/done", {"task": detail["tasks"][0]["id"]}).status_code, 402)
        self.buy("pack_google")
        detail = self.client.get("/api/packs/pack_google").json()
        self.assertEqual(detail["state"], "owned")
        detail = self.post("/api/packs/pack_google/done", {"task": detail["tasks"][0]["id"]}).json()
        self.assertEqual(detail["done_count"], 1)
        self.assertEqual(self.post("/api/checkout", {"plan": "pack_google"}).json()["error"]["code"], "plan_unavailable")
        # Image credits and AI backgrounds are for Growth and up.
        self.assertEqual(self.post("/api/checkout", {"plan": "images_20"}).json()["error"]["code"], "plan_unavailable")
        self.assertEqual(self.post("/api/ai/backgrounds", {"style": "festive_lights"}).status_code, 402)
        self.buy("growth_launch")
        self.assertEqual(self.client.get("/api/packs/pack_festival").json()["state"], "included")
        # AI backgrounds come out of the plan's 60 AI creatives a month (apps/billing/allowance.py).
        q = self.client.get("/api/ai/backgrounds").json()["quota"]
        self.assertEqual((q["allowance"], q["left"]), (60, 60))
        job = self.post("/api/ai/backgrounds", {"style": "festive_lights"}).json()
        self.assertEqual(job["status"], "done")
        self.assertTrue(job["url"].endswith(".svg"))
        self.assertEqual(job["quota"]["left"], 59)
        self.assertEqual(self.post("/api/ai/backgrounds", {"style": "nope"}).json()["error"]["code"], "bad_style")
        # The 5th request for a style reuses variant 1 at no cost, but still counts.
        for _ in range(4):
            job = self.post("/api/ai/backgrounds", {"style": "festive_lights"}).json()
        from apps.coach.models import ImageJob
        self.assertTrue(ImageJob.objects.get(pk=job["id"]).cached)
        from apps.billing.models import CreativeUse
        user = User.objects.get(phone="9000000011")
        CreativeUse.objects.bulk_create([CreativeUse(user=user, kind="creative", feature="posts") for _ in range(43)])
        q = self.client.get("/api/home").json()["images"]
        self.assertEqual((q["used"], q["left"], q["warn"]), (48, 12, True))
        CreativeUse.objects.bulk_create([CreativeUse(user=user, kind="creative", feature="posts") for _ in range(12)])
        self.assertEqual(self.post("/api/ai/backgrounds", {"style": "soft_studio"}).json()["error"]["code"], "images_used")
        self.buy("images_20")
        job = self.post("/api/ai/backgrounds", {"style": "soft_studio"}).json()
        self.assertEqual((job["quota"]["credits"], job["quota"]["left"]), (19, 19))
        # Self-serve only: owners learn and do it themselves, there are no paid services.
        self.assertEqual(self.client.get("/api/services").status_code, 404)

    def test_campaign_studio_plan_run_and_review(self):
        import base64
        import datetime
        from django.utils import timezone
        from apps.learning.models import Festival
        Festival.objects.all().delete()
        fest = Festival.objects.create(name="Test Festival", date=timezone.localdate() + datetime.timedelta(days=12),
                                       offer_topic="Festival offer")
        self.signup(phone="9000000008")
        self.interview()
        # The ₹149 challenge does not include campaigns.
        self.buy("sprint")
        self.assertFalse(self.client.get("/api/campaign").json()["available"])
        self.assertEqual(self.post("/api/campaign", {"goal": "orders"}).status_code, 402)
        self.buy("growth_launch")
        c = self.client.get("/api/campaign").json()
        self.assertTrue(c["available"])
        self.assertIsNone(c["current"])
        self.assertEqual(self.client.get("/api/home").json()["campaign"], {"planned": False, "festival": c["festival"]})
        self.assertEqual(self.post("/api/campaign", {"goal": "nope"}).json()["error"]["code"], "bad_goal")

        # Plan: 4 weeks, the festival pack lands a week before the day, beginners get 3 tasks a week.
        cur = self.post("/api/campaign", {"goal": "orders"}).json()["current"]
        self.assertEqual(len(cur["weeks"]), 4)
        self.assertEqual(cur["festival"]["id"], fest.pk)
        tools = [i["tool"] for w in cur["weeks"] for i in w["items"]]
        self.assertIn("pack", tools)
        self.assertIn("posters", tools)
        self.assertTrue(all(len(w["items"]) == 3 for w in cur["weeks"]))
        self.assertEqual(self.client.get("/api/business").json()["level"], "beginner")
        # The goal can change until the first task is done.
        cur = self.post("/api/campaign", {"goal": "slow_stock"}).json()["current"]
        self.assertEqual(cur["goal"], "slow_stock")
        key = cur["weeks"][0]["items"][0]["key"]
        cur = self.post("/api/campaign/done", {"key": key}).json()["current"]
        self.assertEqual(cur["done_count"], 1)
        self.assertEqual(self.post("/api/campaign", {"goal": "orders"}).json()["error"]["code"], "campaign_started")
        home = self.client.get("/api/home").json()["campaign"]
        self.assertTrue(home["planned"])
        self.assertEqual(home["done"], 1)

        # Intermediate owners get 4 a week (next campaign) and can skip lessons.
        self.client.patch("/api/business", {"level": "intermediate"}, content_type="application/json")
        self.assertEqual(self.client.get("/api/business").json()["level"], "intermediate")

        # Create: 3 posters and a festival pack, never with numbers the owner did not give.
        r = self.post("/api/ai/posters", {"product": "cotton kurti", "offer": "10% off"}).json()
        self.assertEqual(len(r["posters"]), 3)
        self.assertIn("10% off", r["posters"][2]["caption"])
        r = self.post("/api/ai/pack", {"festival": fest.pk, "offer": "Free gift"}).json()
        self.assertEqual([i["label"] for i in r["items"]][-2:], ["WhatsApp broadcast", "Greeting"])
        from apps.coach.llm import invents_numbers
        self.assertTrue(invents_numbers("Now 20% off", "Free gift"))
        self.assertFalse(invents_numbers("Now 10% off", "10% off"))

        # Run + Improve: numbers tick the numbers task; the review counts them and gives one tip.
        self.post("/api/checkin", {"answers": {}, "numbers": {"enquiries": 20, "sales": 2, "repeat_customers": 0}})
        rev = self.client.get("/api/campaign/review").json()
        self.assertEqual(rev["totals"], {"enquiries": 20, "sales": 2, "repeat_customers": 0})
        self.assertEqual(rev["insight"]["key"], "follow_up")
        saved = self.post("/api/content", {"kind": "posts", "items": [{"label": "Offer", "text": "Poster caption"}]}).json()["items"][0]
        rev = self.post("/api/campaign/review", {"orders_inr": 42000, "worked": {str(saved["id"]): True}, "reviewed": True}).json()
        self.assertEqual(rev["orders_inr"], 42000)
        self.assertEqual(rev["insight"], {"key": "worked", "kind": "posts", "label": "Offer", "n": 1})
        self.assertTrue(rev["campaign"]["reviewed"])
        # Plan next month: starts when this one ends, shaped by the numbers (many asked, few bought).
        nxt = self.post("/api/campaign/next", {"goal": "orders"}).json()["planned"]
        self.assertEqual(nxt["start"], (datetime.date.fromisoformat(cur["end"]) + datetime.timedelta(days=1)).isoformat())
        self.assertTrue(all(len(w["items"]) >= 3 for w in nxt["weeks"]))
        self.assertIn("followup-5", [i["action"] for i in nxt["weeks"][1]["items"]])
        self.assertIsNotNone(self.client.get("/api/campaign").json()["next"])

        # One photo -> a week of marketing.
        png = base64.b64encode(b"\x89PNG\r\n\x1a\n" + b"0" * 64).decode()
        r = self.post("/api/ai/photo", {"image": f"data:image/png;base64,{png}", "note": "silk saree"})
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual([i["label"] for i in r.json()["items"]], ["Instagram", "WhatsApp", "Weekend offer", "Reel"])
        self.assertEqual(self.post("/api/ai/photo", {"image": "data:text/plain;base64,aGk="}).json()["error"]["code"], "bad_photo")

    def test_weekly_missions(self):
        self.signup(phone="9000000009")
        self.interview()
        self.client.patch("/api/business", {"shop_name": "Meena Boutique", "best_sellers": "silk sarees, kurtis"},
                          content_type="application/json")
        # The Rs 149 challenge sees the 8 missions, locked.
        self.buy("sprint")
        data = self.client.get("/api/missions").json()
        self.assertFalse(data["available"])
        self.assertEqual(data["total"], 8)
        self.assertTrue(all(m["state"] == "locked" for m in data["missions"]))
        self.assertIsNone(self.client.get("/api/home").json()["mission"])
        self.assertEqual(self.post("/api/missions/1/learned").status_code, 402)

        self.buy("growth_launch")
        data = self.client.get("/api/missions").json()
        self.assertEqual([m["state"] for m in data["missions"][:2]], ["open", "locked"])
        self.assertEqual(data["current"], 1)
        self.assertEqual(self.client.get("/api/home").json()["mission"]["number"], 1)
        self.assertEqual(self.client.get("/api/missions/2").json()["steps"], [])
        self.assertEqual(self.post("/api/missions/2/learned").json()["error"]["code"], "mission_locked")

        # Beginner: Learn first, no extra Run steps; assets are filled from the profile.
        m = self.client.get("/api/missions/1").json()
        self.assertEqual(m["level"], "beginner")
        self.assertEqual(m["needs"], "learn")
        self.assertFalse(any(s["extra"] for s in m["steps"]))
        sheet = m["assets"][0]["body"]["en"]
        self.assertIn("Meena Boutique", sheet)
        self.assertIn("Our best seller: silk sarees.", sheet)
        self.assertIn("silk sarees", m["steps"][1]["why"]["en"])
        step = m["steps"][0]["id"]
        self.assertEqual(self.post("/api/missions/1/done", {"step": step}).json()["error"]["code"], "learn_first")
        m = self.post("/api/missions/1/learned").json()
        self.assertIsNone(m["needs"])
        for s in m["steps"]:
            m = self.post("/api/missions/1/done", {"step": s["id"]}).json()
        self.assertTrue(m["just_completed"])
        self.assertEqual(m["state"], "done")
        self.assertEqual(m["next"], 2)
        self.assertEqual(self.post("/api/missions/1/done", {"step": "nope"}).status_code, 404)

        # Intermediate: a check first that skips what the owner has, the lesson is optional, extra Run steps.
        self.client.patch("/api/business", {"level": "intermediate"}, content_type="application/json")
        m = self.client.get("/api/missions/2").json()
        self.assertEqual(m["state"], "open")
        self.assertEqual(m["needs"], "check")
        self.assertTrue(any(s["extra"] for s in m["steps"]))
        have = [s["id"] for s in m["steps"] if s["have"]]
        m = self.post("/api/missions/2/check", {"have": have + [m["steps"][-1]["id"]]}).json()
        self.assertIsNone(m["needs"])
        self.assertEqual({s["id"] for s in m["steps"] if s["skipped"]}, set(have))
        self.assertEqual(m["steps_done"], len(have))
        for s in m["steps"]:
            if not s["skipped"]:
                m = self.post("/api/missions/2/done", {"step": s["id"]}).json()
        self.assertEqual(m["state"], "done")
        data = self.client.get("/api/missions").json()
        self.assertEqual((data["done_count"], data["current"]), (2, 3))

        # Week 5 brings the festival calendar; week 8 ticks itself from the campaign and the weekly numbers.
        from apps.learning.models import MissionProgress
        from django.utils import timezone
        user = User.objects.get(phone__endswith="9000000009")
        for n in range(3, 8):
            MissionProgress.objects.update_or_create(user=user, mission_id=self._mission_id(n), defaults={"completed_at": timezone.now()})
        self.assertIn("festivals", self.client.get("/api/missions/5").json()["assets"][0])
        m = self.client.get("/api/missions/8").json()
        auto = [s for s in m["steps"] if s["tool"] in ("campaign", "numbers")]
        self.assertTrue(auto and not any(s["done"] for s in auto))
        self.post("/api/campaign", {"goal": "orders"})
        self.post("/api/checkin", {"answers": {}, "numbers": {"enquiries": 10, "sales": 3, "repeat_customers": 1}})
        m = self.client.get("/api/missions/8").json()
        self.assertTrue(all(s["done"] for s in m["steps"] if s["tool"] in ("campaign", "numbers")))
        from apps.billing.models import Plan
        self.assertIn("AI ads for Facebook & Instagram", Plan.objects.get(code="growth_monthly").features_en)  # v2 plan wording

    def _mission_id(self, number):
        from apps.learning.models import Mission
        return Mission.objects.get(segment__slug="boutique", number=number).pk

    def test_stories_need_consent_and_publishing(self):
        from apps.core.models import Story
        Story.objects.create(name="Draft", business="Boutique", quote_en="Not yet", consent=True, published=False)
        Story.objects.create(name="No consent", business="Boutique", quote_en="Hidden", consent=False, published=True)
        Story.objects.create(name="Meena", business="Meena Boutique", city="Madurai", quote_en="Real words",
                             result_label_en="WhatsApp orders a week", result_before="6", result_after="15", consent=True, published=True)
        Story.objects.create(kind="founder", name="Founder", business="Founder, Growth Pilot", quote_en="Why we built this",
                             consent=True, published=True)
        r = self.client.get("/api/stories").json()
        self.assertEqual([s["name"] for s in r["stories"]], ["Meena"])
        self.assertEqual(r["founder"]["name"], "Founder")

    def test_daily_plan(self):
        self.signup(phone="9000000021")
        self.interview()
        self.client.patch("/api/business", {"shop_name": "Meena Boutique", "best_sellers": "silk sarees, kurtis"},
                          content_type="application/json")
        self.assertEqual(self.client.get("/api/daily").status_code, 402)
        self.buy("sprint")

        # The assessment already set the goal (its second option: "Get my shop known"), sized for 7 days.
        goals = self.client.get("/api/daily/goals").json()
        self.assertEqual(goals["plan_days"], 7)
        self.assertEqual((goals["goal"]["key"], goals["goal"]["target"]), ("reach", 30))
        orders = next(g for g in goals["goals"] if g["key"] == "orders")
        self.assertIn("silk sarees", orders["sub"]["en"])
        self.assertEqual(orders["target"], 5)
        self.assertEqual(self.post("/api/daily/goal", {"key": "nope"}).status_code, 400)
        data = self.post("/api/daily/goal", {"key": "orders", "target": 8}).json()
        self.assertEqual((data["goal"]["key"], data["goal"]["target"]), ("orders", 8))
        self.assertEqual([d["status"] for d in data["days"][:2]], ["open", "locked"])
        self.assertTrue(data["days"][7]["plan_locked"])
        self.assertEqual(data["current"]["day"], 1)

        # The owner's own syllabus: module 1 (set up) first, the weekly review on day 7.
        self.assertEqual(data["days"][0]["module"]["number"], 1)
        self.assertTrue(data["days"][6]["review"])
        self.assertEqual(data["syllabus"][0]["number"], 1)
        self.assertEqual(data["habit"]["badges"][0], {"days": 1, "reached": False})
        for row in data["days"]:
            self.assertTrue(3 <= row["tasks_total"] <= 4, row["key"])
            self.assertTrue(20 <= row["minutes"] <= 40, (row["key"], row["minutes"]))

        # Day 1: Learn (video, 3 points, a knowledge check), then its tasks: Do, then Run each one.
        d = self.client.get("/api/daily/1").json()
        self.assertEqual(d["stage"], "learn")
        self.assertEqual(len(d["points"]["ta"]), 3)
        self.assertEqual(len(d["check"]["options"]["en"]), 3)
        self.assertEqual(self.post("/api/daily/1/tasks/1/made", {"headline": "x"}).json()["error"]["code"], "learn_first")
        self.assertEqual(self.post("/api/daily/2/learned").json()["error"]["code"], "day_locked")
        wrong = (d["check"]["answer"] + 1) % 3
        d = self.post("/api/daily/1/learned", {"answer": wrong}).json()
        self.assertEqual((d["stage"], d["check_correct"]), ("tasks", False))
        self.assertEqual(self.post("/api/daily/1/tasks/9/made").status_code, 404)

        # A text task: AI writes three options to pick from.
        text = next(t for t in d["task_list"] if t["make"] == "text")
        words = self.post(f"/api/daily/1/tasks/{text['n']}/words", {"product": "Kanchi silk saree", "language": "en"}).json()
        self.assertTrue(words["options"][0]["caption"])
        self.assertEqual(self.post(f"/api/daily/1/tasks/{text['n']}/posted").json()["error"]["code"], "make_first")
        made = self.post(f"/api/daily/1/tasks/{text['n']}/made", words["options"][0]).json()
        row = next(t for t in made["task_list"] if t["n"] == text["n"])
        self.assertEqual((row["stage"], row["made"]["kind"]), ("run", "text"))

        # Every task is needed: the day is done with the last one.
        rest = [t["n"] for t in d["task_list"] if t["n"] != text["n"]]
        self.assertFalse(self.post(f"/api/daily/1/tasks/{text['n']}/posted").json()["just_done"])
        for n in rest[:-1]:
            self.post(f"/api/daily/1/tasks/{n}/made", {"headline": "Hi", "caption": "Hello"})
            self.assertFalse(self.post(f"/api/daily/1/tasks/{n}/posted").json()["just_done"])
        self.post(f"/api/daily/1/tasks/{rest[-1]}/made", {"headline": "Hi", "caption": "Hello"})
        done = self.post(f"/api/daily/1/tasks/{rest[-1]}/posted").json()
        self.assertTrue(done["just_done"])
        self.assertEqual((done["stage"], done["tasks_done"]), ("done", d["tasks_total"]))
        self.assertEqual(done["streak"], {"count": 1, "today": True, "saver_used": False})
        self.assertFalse(self.post(f"/api/daily/1/tasks/{rest[-1]}/posted").json()["just_done"])

        # Day 2 opens (daily unlock is off in tests); week 2 needs Growth.
        data = self.client.get("/api/daily").json()
        self.assertEqual((data["done_count"], data["current"]["day"]), (1, 2))
        self.assertTrue(data["habit"]["badges"][0]["reached"])
        self.assertEqual(self.post("/api/daily/8/learned").status_code, 402)

        # A poster task: the words have the owner's product in them.
        day = next(r["day"] for r in data["days"] if any(t["make"] == "poster" for t in r["tasks"]))
        self.assertLessEqual(day, 7)
        for n in range(2, day):
            self.finish_day(n)
        d = self.post(f"/api/daily/{day}/learned").json()
        poster = next(t for t in d["task_list"] if t["make"] == "poster")
        words = self.post(f"/api/daily/{day}/tasks/{poster['n']}/words", {"product": "Kanchi silk saree", "language": "en"}).json()
        self.assertEqual(len(words["options"]), 3)
        self.assertIn("Kanchi silk saree", words["options"][0]["caption"])
        self.finish_day(day)

        # Day 7, the weekly review: log the week's numbers (both needed, 0 is fine).
        for n in range(day + 1, 7):
            self.finish_day(n)
        d = self.post("/api/daily/7/learned").json()
        nums = next(t for t in d["task_list"] if t["make"] == "numbers")
        self.assertEqual(self.post(f"/api/daily/7/tasks/{nums['n']}/made", {"enquiries": 4}).json()["error"]["code"], "numbers_required")
        self.post(f"/api/daily/7/tasks/{nums['n']}/made", {"enquiries": 4, "orders": 0})
        self.finish_day(7)
        data = self.client.get("/api/daily").json()
        self.assertEqual(data["done_count"], 7)
        self.assertTrue(data["upgrade"])
        self.assertEqual(data["habit"]["proof"]["enquiries"], 4)
        self.assertTrue(data["habit"]["proof"]["posts"] >= 1 and data["habit"]["proof"]["texts"] >= 3)
        self.assertEqual(data["habit"]["week"]["days"], 7)

        self.buy("growth_launch")
        goals = self.client.get("/api/daily/goals").json()
        self.assertGreater(goals["plan_days"], 30)

    def finish_day(self, n):
        """Learn, then make and tick every task of day n."""
        d = self.post(f"/api/daily/{n}/learned").json()
        for t in d["task_list"]:
            if t["stage"] == "do":
                body = {"enquiries": 2, "orders": 1} if t["make"] == "numbers" else {"headline": "Hi", "caption": "Hello"}
                self.post(f"/api/daily/{n}/tasks/{t['n']}/made", body)
            self.post(f"/api/daily/{n}/tasks/{t['n']}/posted")

    def test_daily_path_follows_the_assessment(self):
        self.signup(phone="9000000023")
        self.interview()
        self.buy("sprint")
        keys = [r["key"] for r in self.client.get("/api/daily").json()["days"]]
        # A new goal reorders the days ahead, never the days already started.
        self.finish_day(1)
        self.post("/api/daily/2/learned")
        data = self.post("/api/daily/goal", {"key": "repeat"}).json()
        after = [r["key"] for r in data["days"]]
        self.assertEqual(after[:2], keys[:2])
        self.assertNotEqual(after, keys)
        self.assertEqual(set(after), set(keys))
        self.assertTrue(all(r["review"] for r in data["days"][6::7]))

    def test_daily_reminders(self):
        import datetime

        from django.utils import timezone

        from apps.learning.reminders import send_due
        self.signup(phone="9000000024")
        self.interview()
        self.assertEqual(self.client.get("/api/daily/reminder").status_code, 402)
        self.buy("sprint")
        self.assertEqual(self.client.get("/api/daily/reminder").json(), {"enabled": False, "time": "09:00", "evening": True, "set": False})
        self.assertEqual(self.client.patch("/api/daily/reminder", {"time": "7pm"}, content_type="application/json").json()["error"]["code"], "bad_time")
        r = self.client.patch("/api/daily/reminder", {"time": "07:30"}, content_type="application/json").json()
        self.assertEqual((r["enabled"], r["time"]), (True, "07:30"))

        at = lambda h, m: timezone.make_aware(datetime.datetime.combine(timezone.localdate(), datetime.time(h, m)))  # noqa: E731
        self.assertEqual(send_due(at(7, 0)), [])
        sent = send_due(at(7, 45))
        self.assertEqual([(p, k) for p, k, _ in sent], [("9000000024", "morning")])
        self.assertIn("today's post is ready", sent[0][2])
        self.assertEqual(send_due(at(8, 0)), [])  # once a day
        self.assertEqual([k for _, k, _ in send_due(at(20, 5))], ["evening"])
        # Reminders off: nothing more today.
        self.client.patch("/api/daily/reminder", {"enabled": False}, content_type="application/json")
        self.assertEqual(send_due(at(23, 0)), [])

    def test_weekly_plan_and_grow_reminders(self):
        from unittest.mock import patch
        from apps.learning import reminders, weekly_plan as wp
        from apps.learning.models import DailyReminder, Festival, WeekResult
        self.signup(phone="9000000051")
        self.interview()
        self.buy("sprint")
        user = User.objects.get(phone="9000000051")
        # Growth (and the trial): 5 tasks, Mon Tue Thu Fri Sun, while still learning.
        r = self.client.get("/api/weekplan").json()
        self.assertEqual((r["mode"], r["tier"]), ("learning", "growth"))
        core = [i for i in r["items"] if i["kind"] != "checkin"]
        self.assertEqual([i["weekday"] for i in core], [0, 1, 3, 4, 6])
        self.assertEqual(core[-1]["kind"], "numbers")
        key = r["items"][0]["key"]
        self.assertEqual(self.post(f"/api/weekplan/{key}/done").json()["done"], 1)
        self.assertEqual(self.post(f"/api/weekplan/{key}/done").json()["done"], 0)  # tap again: not done
        # Few enquiries last week: more posting this week.
        nxt = wp.monday() + datetime.timedelta(days=7)
        WeekResult.objects.create(user=user, week_start=wp.monday(), enquiries=3, sales=1)
        _, items = wp.build(user, nxt)
        self.assertIn("few_enquiries", [i["reason"] for i in items])
        # A festival in the week: its pack replaces Tuesday's poster.
        fest = Festival.objects.create(name="Pongal", date=nxt + datetime.timedelta(days=3), offer_topic="Pongal offer")
        _, items = wp.build(user, nxt)
        tue = next(i for i in items if i["weekday"] == 1)
        self.assertEqual((tue["kind"], tue["link"]), ("festival", f"/app/studio/pack?festival={fest.pk}"))
        # Growth Pro: 7 tasks a week and a 4-week campaign in the month's first week.
        self.buy("pro_monthly")
        lvl, items = wp.build(user, datetime.date(2026, 12, 7))
        self.assertEqual(lvl, "pro")
        self.assertEqual(items[0]["kind"], "campaign")
        self.assertEqual(len([i for i in items if i["kind"] not in ("campaign", "checkin")]), 7)
        # Grow mode reminders: the morning names today's task; Monday says the plan is ready; Sunday asks for numbers.
        rem, _ = DailyReminder.objects.get_or_create(user=user)
        monday_10 = timezone.make_aware(datetime.datetime.combine(wp.monday(), datetime.time(10, 0)))
        with patch.object(wp, "in_grow_mode", return_value=True):
            with patch.object(timezone, "localdate", return_value=wp.monday()):
                text = reminders.message(user, "morning")
            sent = reminders._weekly(rem, user, timezone.localtime(monday_10), dry_run=True)
        self.assertIn("today's post is ready", text)
        self.assertIn("monday", [k for _, k, _ in sent])
        sunday_19 = timezone.make_aware(datetime.datetime.combine(wp.monday() + datetime.timedelta(days=6), datetime.time(19, 0)))
        sent = reminders._weekly(rem, user, timezone.localtime(sunday_19), dry_run=True)
        self.assertNotIn("sunday", [k for _, k, _ in sent])  # this week's numbers are already in
        WeekResult.objects.filter(user=user, week_start=wp.monday()).delete()
        sent = reminders._weekly(rem, user, timezone.localtime(sunday_19), dry_run=True)
        self.assertIn("sunday", [k for _, k, _ in sent])
        # Phone notifications: subscribe, then unsubscribe.
        self.assertIn("key", self.client.get("/api/push/key").json())
        sub = {"endpoint": "https://push.example.com/abc", "keys": {"p256dh": "k" * 20, "auth": "a" * 10}}
        self.assertTrue(self.post("/api/push/subscribe", sub).json()["subscribed"])
        self.assertEqual(self.post("/api/push/subscribe", {"endpoint": "http://x"}).json()["error"]["code"], "bad_subscription")
        r = self.client.delete("/api/push/subscribe", sub, content_type="application/json").json()
        self.assertFalse(r["subscribed"])

    def test_week_numbers_and_language_first(self):
        # The language is picked on the first screen, so it is no longer a question.
        keys = [q["key"] for q in self.client.get("/api/onboarding/questions").json()["questions"]]
        self.assertNotIn("language", keys)
        self.signup(phone="9000000041")
        self.interview()
        self.buy("sprint")
        self.assertIsNone(self.client.get("/api/daily/week").json()["numbers"])
        self.assertEqual(self.post("/api/daily/week", {"enquiries": "x", "orders": 1}).json()["error"]["code"], "numbers_required")
        r = self.post("/api/daily/week", {"enquiries": 9, "orders": 3}).json()
        self.assertEqual(r["numbers"], {"enquiries": 9, "orders": 3})
        act = self.client.get("/api/results").json()["progress"]["actual"]
        self.assertEqual((act["enquiries"], act["orders"]), (9, 3))

    def test_daily_opens_one_day_at_a_time(self):
        self.signup(phone="9000000022")
        cfg = SiteConfig.get()
        cfg.challenge_daily_unlock = True
        cfg.save()
        self.interview()
        self.buy("sprint")
        self.finish_day(1)
        data = self.client.get("/api/daily").json()
        self.assertEqual(data["days"][1]["status"], "tomorrow")
        self.assertEqual(self.post("/api/daily/2/learned").json()["error"]["code"], "day_locked")
        # The default (demo setup): no waiting, finish a day and the next one opens the same day.
        self.assertFalse(SiteConfig._meta.get_field("challenge_daily_unlock").default)
        cfg.challenge_daily_unlock = False
        cfg.save()
        self.assertEqual(self.client.get("/api/daily").json()["days"][1]["status"], "open")
        self.finish_day(2)
        self.finish_day(3)
        days = self.client.get("/api/daily").json()["days"]
        self.assertEqual([d["status"] for d in days[:5]], ["done", "done", "done", "open", "locked"])

    def test_trial_profile_brand_and_site(self):
        # Public: the landing page's plans, trial length and contact.
        site = self.client.get("/api/site").json()
        self.assertEqual(site["trial_days"], 7)
        self.assertEqual([p["code"] for p in site["plans"]], ["growth_launch", "pro_monthly"])

        self.signup(phone="9000000031")
        res = self.interview()
        prof = res["profile"]
        self.assertEqual(prof["shop_name"], "Meena Boutique")
        self.assertTrue(prof["stage"] and prof["skill_level"] and prof["interests"])
        self.assertFalse(res["trial"]["used"])
        self.client.patch("/api/me", {"language": "ta"}, content_type="application/json")
        self.assertEqual(self.client.get("/api/me").json()["language"], "ta")  # the language switcher sets the app language
        self.post("/api/interview/answer", {"key": "language", "values": ["en"]})

        # Trial: skilling plus small AI limits (Site settings).
        self.start_trial()
        q = self.client.get("/api/ai/quota").json()
        self.assertEqual((q["generate"]["limit"], q["coach"]["limit"]), (3, 5))
        for _ in range(3):
            self.assertEqual(self.post("/api/ai/generate", {"kind": "offer", "topic": "saree"}).status_code, 200)
        self.assertEqual(self.post("/api/ai/generate", {"kind": "offer", "topic": "saree"}).status_code, 429)
        # The daily plan has its own allowance, so the Do step still works.
        self.post("/api/daily/1/learned")
        self.assertEqual(self.post("/api/daily/1/tasks/1/words", {"product": "silk sarees"}).status_code, 200)

        # Brand identity.
        r = self.client.patch("/api/business", {"brand_primary": "#5B3FD6", "brand_tagline": "Silk for every day"},
                              content_type="application/json")
        self.assertEqual(r.json()["brand"]["primary"], "#5B3FD6")
        bad = self.client.patch("/api/business", {"brand_secondary": "pink"}, content_type="application/json")
        self.assertEqual(bad.json()["error"]["code"], "bad_colour")
        from django.core.files.uploadedfile import SimpleUploadedFile
        logo = SimpleUploadedFile("logo.png", b"\x89PNG\r\n\x1a\nfake", content_type="image/png")
        r = self.client.post("/api/business/logo", {"logo": logo})
        self.assertTrue(r.json()["logo"].endswith(".png"))
        self.assertEqual(self.client.delete("/api/business/logo").json()["logo"], "")
        r = self.post("/api/business/logo", {"data_url": "data:image/webp;base64,UklGRgAAAABXRUJQ"})
        self.assertTrue(r.json()["logo"].endswith(".webp"))

        # The brand kit gates posters: logo, mobile and email (style pre-picked, Instagram optional).
        brand = self.client.get("/api/business").json()["brand"]
        self.assertFalse(brand["complete"])
        self.assertEqual(brand["account_phone"], "9000000031")
        for field, value, code in (("brand_theme", "neon", "bad_theme"), ("contact_phone", "12345", "bad_phone"),
                                   ("contact_email", "meena@", "bad_email"), ("instagram_handle", "meena boutique!", "bad_handle")):
            r = self.client.patch("/api/business", {field: value}, content_type="application/json")
            self.assertEqual(r.json()["error"]["code"], code)
        r = self.client.patch("/api/business", {
            "brand_secondary": "#f5b83d", "brand_theme": "festive", "contact_phone": "+91 98765 43210",
            "contact_email": "Meena@Example.com", "instagram_handle": "https://instagram.com/meena.boutique/"}, content_type="application/json")
        brand = r.json()["brand"]
        self.assertEqual((brand["secondary"], brand["phone"], brand["email"], brand["instagram"]),
                         ("#F5B83D", "9876543210", "meena@example.com", "meena.boutique"))
        self.assertTrue(brand["complete"])

        # After the trial: progress stays visible, new work needs a plan.
        from apps.billing.models import Entitlement
        Entitlement.objects.filter(user__phone__endswith="9000000031", tier="trial").update(
            ends_at=timezone.now() - datetime.timedelta(minutes=1))
        me = self.client.get("/api/me").json()
        self.assertEqual((me["has_plan"], me["member"], me["trial"]["used"], me["trial"]["active"]), (False, True, True, False))
        data = self.client.get("/api/daily").json()
        self.assertTrue(data["days"][0]["plan_locked"])
        self.assertEqual(self.post("/api/daily/1/learned").status_code, 402)
        self.assertEqual(self.post("/api/ai/generate", {"kind": "offer", "topic": "saree"}).status_code, 402)
        self.assertEqual(self.start_trial()["trial"]["active"], False)  # no second trial

    def test_content_calendar_and_post_reminder(self):
        from apps.learning import reminders, weekly_plan as wp
        from apps.learning.models import DailyReminder, Festival
        self.signup(phone="9000000061")
        self.interview()
        self.buy("sprint")
        user = User.objects.get(phone="9000000061")
        mon = wp.monday()
        fri = mon + datetime.timedelta(days=4)
        Festival.objects.create(name="Karthigai", date=fri, offer_topic="Karthigai offer")
        # Save a post straight onto Friday, and one with no day.
        r = self.post("/api/content", {"kind": "offer", "items": [{"text": "Friday offer: 10% off silk", "label": "Silk offer"}], "planned_for": str(fri)})
        self.assertEqual(r.status_code, 201)
        self.post("/api/content", {"kind": "offer", "items": [{"text": "Old customers, come back"}]})
        cal = self.client.get(f"/api/calendar?start={fri}").json()  # any day of the week gives that week
        self.assertEqual(cal["start"], str(mon))
        self.assertEqual(len(cal["days"]), 7)
        day = cal["days"][4]
        self.assertEqual([p["label"] for p in day["posts"]], ["Silk offer"])
        self.assertEqual(day["festivals"][0]["name"]["en"], "Karthigai")
        self.assertEqual([i["kind"] for i in cal["days"][0]["plan"]], ["offer"])  # this week's plan on Monday
        loose = cal["unscheduled"]
        self.assertEqual(len(loose), 1)
        # Move the loose one to Wednesday; a bad date is refused.
        wed = mon + datetime.timedelta(days=2)
        self.assertEqual(self.client.patch(f"/api/content/{loose[0]['id']}", {"planned_for": str(wed)}, content_type="application/json").json()["planned_for"], str(wed))
        self.assertEqual(self.client.patch(f"/api/content/{loose[0]['id']}", {"planned_for": "next friday"}, content_type="application/json").status_code, 400)
        self.assertEqual(self.client.get(f"/api/calendar?start={mon}").json()["unscheduled"], [])
        nxt = self.client.get(f"/api/calendar?start={mon + datetime.timedelta(days=7)}").json()
        self.assertTrue(nxt["plan_soon"])
        self.assertEqual(sum(len(d["plan"]) for d in nxt["days"]), 0)  # next week's plan is made on Monday
        # The morning of Friday: one reminder naming the post, then not again that day.
        rem, _ = DailyReminder.objects.get_or_create(user=user)
        fri_10 = timezone.localtime(timezone.make_aware(datetime.datetime.combine(fri, datetime.time(10, 0))))
        sent = [(k, t) for _, k, t in reminders._weekly(rem, user, fri_10, dry_run=False)]
        self.assertIn("Silk offer", dict(sent)["post"])
        self.assertNotIn("post", [k for _, k, _ in reminders._weekly(rem, user, fri_10, dry_run=False)])

    def test_beta_invites_waitlist_and_feedback(self):
        from django.core.cache import cache
        from apps.billing.models import Entitlement, InviteCode
        from apps.core.models import BetaRequest, Feedback
        cache.clear()
        cfg = SiteConfig.get()
        cfg.beta_invite_only = True
        cfg.save()
        self.assertTrue(self.client.get("/api/site").json()["beta"]["invite_only"])

        # Waitlist: no login; the same phone updates its row.
        r = self.post("/api/beta/waitlist", {"name": "Meena", "phone": "9345600001", "business": "Meena Silks", "city": "Karur"})
        self.assertEqual(r.status_code, 201, r.content)
        self.assertEqual(self.post("/api/beta/waitlist", {"name": "Meena R", "phone": "9345600001"}).status_code, 200)
        self.assertEqual(BetaRequest.objects.get(phone="9345600001").name, "Meena R")
        self.assertEqual(self.post("/api/beta/waitlist", {"name": "M", "phone": "9345600001"}).json()["error"]["code"], "name_required")

        # A new number needs a usable code before any SMS goes out.
        r = self.post("/api/auth/otp/request", {"phone": "9345600001"})
        self.assertEqual(r.json()["error"]["code"], "invite_required")
        r = self.post("/api/auth/otp/request", {"phone": "9345600001", "invite": "NOPE-1"})
        self.assertEqual(r.json()["error"]["code"], "invite_invalid")
        InviteCode.objects.create(code="GP-OLD1", active=False)
        self.assertEqual(self.post("/api/auth/otp/request", {"phone": "9345600001", "invite": "gp-old1"}).json()["error"]["code"], "invite_invalid")

        InviteCode.objects.create(code="GP-TEST1", days=60, max_uses=1)
        r = self.post("/api/auth/otp/request", {"phone": "9345600001", "invite": " gp-test1 "})
        self.assertEqual(r.status_code, 200, r.content)
        code = r.json()["dev_code"]
        r = self.post("/api/auth/otp/verify", {"phone": "9345600001", "code": code, "name": "Meena", "consent": True, "invite": "GP-TEST1"})
        self.assertEqual(r.status_code, 200, r.content)
        me = r.json()["me"]
        self.assertEqual(me["tier"], "growth")
        self.assertTrue(me["beta"]["invited"])
        ent = Entitlement.objects.get(user__phone="9345600001", invite__code="GP-TEST1")
        self.assertAlmostEqual((ent.ends_at - ent.starts_at).days, 60)
        self.assertEqual(InviteCode.objects.get(code="GP-TEST1").uses, 1)
        self.assertEqual(BetaRequest.objects.get(phone="9345600001").invite.code, "GP-TEST1")

        # Feedback: a face or words, from any screen.
        self.assertEqual(self.post("/api/feedback", {"text": "  "}).json()["error"]["code"], "feedback_empty")
        self.assertEqual(self.post("/api/feedback", {"rating": 4, "text": "Posters are nice", "page": "/app/create"}).status_code, 201)
        self.assertEqual(self.post("/api/feedback", {"rating": 9}).json()["error"]["code"], "feedback_empty")
        fb = Feedback.objects.get()
        self.assertEqual((fb.rating, fb.page, fb.user.phone), (4, "/app/create", "9345600001"))

        # The code is used up: the next new number is turned away; the owner who joined still logs in without one.
        self.client.post("/api/auth/logout")
        self.assertEqual(self.post("/api/auth/otp/request", {"phone": "9345600002", "invite": "GP-TEST1"}).json()["error"]["code"], "invite_invalid")
        cache.clear()  # past the resend wait
        self.assertEqual(self.post("/api/auth/otp/request", {"phone": "9345600001"}).status_code, 200)

        # Open sign-up again: no code needed, a bad code is ignored.
        cfg.beta_invite_only = False
        cfg.save()
        self.assertEqual(self.post("/api/auth/otp/request", {"phone": "9345600003", "invite": "NOPE-1"}).status_code, 200)
        self.client.logout()
        self.assertEqual(self.post("/api/feedback", {"text": "hi"}).status_code, 403)
        cache.clear()

    def test_ready_every_morning(self):
        from unittest.mock import patch
        from apps.coach import llm
        from apps.learning import ready, reminders
        from apps.learning.models import Festival, ReadyPack
        self.signup(phone="9000000077")
        self.interview()
        self.assertEqual(self.client.get("/api/ready").status_code, 402)  # the app needs a plan
        self.buy("sprint")
        user = User.objects.get(phone="9000000077")
        biz = user.business
        biz.best_sellers, biz.products, biz.slow_movers = "Silk sarees", "Kurtis, Silk sarees", "Dupattas"
        biz.save()

        monday = datetime.date(2026, 11, 23)
        with patch.object(timezone, "localdate", return_value=monday):
            r = self.client.get("/api/ready").json()
            self.assertEqual((r["theme"], r["layout"], r["again_left"], r["shared"], r["streak"]), ("new", "new", 3, [], 0))
            self.assertIn(r["product"], ["Kurtis", "Silk sarees", "Dupattas"])
            self.assertIn(r["product"].lower(), r["caption"].lower())
            self.assertTrue(r["status"] and r["message"] and r["tip"] and r["headline"])
            self.assertEqual(self.client.get("/api/ready").json()["caption"], r["caption"])  # one pack a day
            self.assertEqual(ReadyPack.objects.filter(user=user).count(), 1)
            # Write again: the next product, a few times a day.
            again = self.post("/api/ready/again").json()
            self.assertEqual((again["theme"], again["again_left"]), ("new", 2))
            self.assertNotEqual(again["product"], r["product"])
            self.post("/api/ready/again")
            self.post("/api/ready/again")
            self.assertEqual(self.post("/api/ready/again").json()["error"]["code"], "limit_reached")
            # Shared: once each; the evening nudge stops.
            self.assertEqual(reminders.message(user, "evening", monday)[:len("Priya, today's post")], "Priya, today's post")
            self.assertEqual(self.post("/api/ready/shared", {"item": "post"}).json()["shared"], ["post"])
            r = self.post("/api/ready/shared", {"item": "post"}).json()
            self.assertEqual((r["shared"], r["streak"]), (["post"], 1))
            self.assertEqual(self.post("/api/ready/shared", {"item": "story"}).json()["error"]["code"], "bad_item")
            self.assertIsNone(reminders.message(user, "evening", monday))
            # Language changed before sharing: written again in the new language; after sharing it stays.
        tuesday = monday + datetime.timedelta(days=1)
        with patch.object(timezone, "localdate", return_value=tuesday):
            r = self.client.get("/api/ready").json()
            self.assertEqual((r["theme"], r["streak"]), ("tip", 1))
            user.language = "ta"
            user.save()
            r = self.client.get("/api/ready").json()
            self.assertEqual(r["language"], "ta")
            self.assertIn("tip", r["theme_name"]["ta"])
            self.assertEqual(self.post("/api/ready/shared", {"item": "message"}).json()["streak"], 2)
        # Saturday: slow stock first. A festival in the next days takes over the theme.
        theme, product, _ = ready.plan_for(user, monday + datetime.timedelta(days=5))
        self.assertEqual(theme, "weekend")
        fest = Festival.objects.create(name="Pongal", name_ta="பொங்கல்", date=monday + datetime.timedelta(days=10), offer_topic="Pongal")
        theme, product, f = ready.plan_for(user, monday + datetime.timedelta(days=6))
        self.assertEqual((theme, f), ("festival", fest))
        self.assertEqual(ready.theme_name(theme, f)["en"], "Pongal is coming")
        self.assertIn("பொங்கல்", ready.template_words(theme, product, f, "ta")["caption"])
        # The morning reminder names the day's theme and product.
        text = reminders.message(user, "morning", monday + datetime.timedelta(days=6))
        self.assertIn("பொங்கல்", text)
        # The AI may not invent numbers: a line with a new number falls back to the template.
        with patch.object(llm, "use_mock", return_value=False), patch.object(llm, "_json_call", return_value={
                "headline": "Silk week", "cta": "Message us", "caption": "50% off all silk sarees!", "status": "New silk", "message": "Hi!"}):
            words = llm.ready_words(user, "new", "Show something new", "Silk sarees", "", "en", {})
        self.assertEqual(words, {"headline": "Silk week", "cta": "Message us", "status": "New silk", "message": "Hi!"})
