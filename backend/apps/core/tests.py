"""End-to-end API journey: sign up, interview, score, pay, challenge, learn, coach, refund, delete."""
import tempfile

from django.core.management import call_command
from django.test import TestCase, override_settings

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

    def buy(self, plan="sprint"):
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
            if q["key"] == "segment":
                val = ["boutique"]
            elif q["key"] == "channels":
                val = ["instagram", "whatsapp"]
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
        self.assertEqual([p["code"] for p in plans["plans"]], ["sprint", "growth_launch", "pro_monthly"])
        self.assertEqual(plans["mode"], "mock")
        order = self.post("/api/checkout", {"plan": "sprint"}).json()
        r = self.post("/api/checkout/verify", {"order_id": order["order_id"]})
        self.assertEqual(r.json()["tier"], "sprint")

        # The path: Day 1 is open; a day's lesson comes before its task; later lessons open with their day.
        path = self.client.get("/api/path").json()
        self.assertEqual(path["current"]["day"], 1)
        self.assertEqual(path["current"]["lesson"]["slug"], "make-ai-understand")
        self.assertEqual([w["unlocked"] for w in path["weeks"]], [True, False, False, False])
        self.assertEqual(self.post("/api/challenge/3/done").status_code, 409)
        r = self.post("/api/challenge/1/done")
        self.assertEqual(r.json()["error"]["code"], "lesson_first")
        r = self.client.get("/api/learn/simple-reels")  # Day 4's lesson
        self.assertEqual((r.status_code, r.json()["error"]["day"]), (409, 4))
        for day in range(1, 8):
            path = self.do_day(day, "done")
        self.assertTrue(path["week1_done"])
        self.assertEqual(self.client.get("/api/learn/simple-reels").status_code, 200)
        self.assertEqual(self.client.get("/api/learn/product-descriptions").status_code, 402)  # Growth plan
        lessons = {l["slug"]: l for l in self.client.get("/api/learn").json()["lessons"]}
        self.assertEqual((lessons["offers-that-sell"]["day"], lessons["offers-that-sell"]["completed"]), (6, True))
        self.assertEqual(lessons["monthly-plan"]["lock"], "plan")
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
        self.assertEqual(home["tier"], "sprint")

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
        self.assertEqual([p["code"] for p in plans["plans"]], ["sprint", "growth_launch", "pro_monthly"])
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
            else:
                answers[q["key"]] = {"values": [q["options"][0]["value"]]}
        self.signup(phone="9000000004")
        r = self.post("/api/interview/bulk", {"answers": answers})
        self.assertEqual(r.json()["missing"], [])
        res = self.post("/api/interview/complete").json()
        self.assertEqual(res["profile"]["city"], "Erode")
        self.assertEqual(res["benchmark"]["source"], "estimate")
        pts = res["projection"]["points"]
        self.assertEqual(len(pts), 5)
        self.assertGreaterEqual(pts[-1]["overall"], pts[0]["overall"])
        self.assertTrue(res["tiles"])
        self.buy()
        home = self.client.get("/api/home").json()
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
        q = self.client.get("/api/ai/backgrounds").json()["quota"]
        self.assertEqual((q["allowance"], q["left"]), (20, 20))
        job = self.post("/api/ai/backgrounds", {"style": "festive_lights"}).json()
        self.assertEqual(job["status"], "done")
        self.assertTrue(job["url"].endswith(".svg"))
        self.assertEqual(job["quota"]["left"], 19)
        self.assertEqual(self.post("/api/ai/backgrounds", {"style": "nope"}).json()["error"]["code"], "bad_style")
        # The 5th request for a style reuses variant 1 at no cost, but still counts.
        for _ in range(4):
            job = self.post("/api/ai/backgrounds", {"style": "festive_lights"}).json()
        from apps.coach.models import ImageJob
        self.assertTrue(ImageJob.objects.get(pk=job["id"]).cached)
        for _ in range(11):
            self.post("/api/ai/backgrounds", {"style": "soft_studio"})
        q = self.client.get("/api/home").json()["images"]
        self.assertEqual((q["used"], q["left"], q["warn"]), (16, 4, True))
        for _ in range(4):
            self.post("/api/ai/backgrounds", {"style": "soft_studio"})
        self.assertEqual(self.post("/api/ai/backgrounds", {"style": "soft_studio"}).json()["error"]["code"], "images_used")
        self.buy("images_20")
        job = self.post("/api/ai/backgrounds", {"style": "soft_studio"}).json()
        self.assertEqual((job["quota"]["credits"], job["quota"]["left"]), (19, 19))
        # Expert help opens after the first success; the Do-it-for-me waitlist is open now.
        self.assertFalse(self.client.get("/api/services").json()["expert_open"])
        self.assertEqual(self.post("/api/services", {"kind": "expert_review"}).json()["error"]["code"], "expert_later")
        r = self.post("/api/services", {"kind": "difm", "note": "Instagram for me"}).json()
        self.assertEqual([x["kind"] for x in r["requests"]], ["difm"])
        self.post("/api/services", {"kind": "difm"})
        self.assertEqual(len(self.client.get("/api/services").json()["requests"]), 1)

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

    def test_stories_need_consent_and_publishing(self):
        from apps.core.models import Story
        Story.objects.create(name="Draft", business="Boutique", quote_en="Not yet", consent=True, published=False)
        Story.objects.create(name="No consent", business="Boutique", quote_en="Hidden", consent=False, published=True)
        Story.objects.create(name="Meena", business="Meena Boutique", city="Madurai", quote_en="Real words",
                             result_label_en="WhatsApp orders a week", result_before="6", result_after="15", consent=True, published=True)
        Story.objects.create(kind="founder", name="Founder", business="Founder, InGage AI", quote_en="Why we built this",
                             consent=True, published=True)
        r = self.client.get("/api/stories").json()
        self.assertEqual([s["name"] for s in r["stories"]], ["Meena"])
        self.assertEqual(r["founder"]["name"], "Founder")
