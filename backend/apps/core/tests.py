"""End-to-end API journey: sign up, interview, score, pay, challenge, learn, coach, refund, delete."""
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
        self.assertEqual(self.post("/api/challenge/start").status_code, 402)
        self.assertEqual(self.client.get("/api/learn/instagram-content").status_code, 402)

        plans = self.client.get("/api/plans").json()
        self.assertEqual([p["code"] for p in plans["plans"]], ["sprint", "growth4", "growth12"])
        self.assertEqual(plans["mode"], "mock")
        order = self.post("/api/checkout", {"plan": "sprint"}).json()
        r = self.post("/api/checkout/verify", {"order_id": order["order_id"]})
        self.assertEqual(r.json()["tier"], "sprint")

        # Challenge
        ch = self.post("/api/challenge/start").json()
        self.assertEqual(ch["current"]["day"], 1)
        self.assertEqual(self.post("/api/challenge/3/done").status_code, 409)
        for day in range(1, 8):
            ch = self.post(f"/api/challenge/{day}/done", {"note": "done"}).json()
        self.assertTrue(ch["completed"])

        # Lessons now open up to sprint tier
        self.assertEqual(self.client.get("/api/learn/whatsapp-sell").status_code, 200)
        self.assertEqual(self.client.get("/api/learn/simple-reels").status_code, 402)
        r = self.post("/api/learn/instagram-content/progress", {"step": 4, "complete": True})
        self.assertTrue(r.json()["completed"])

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
        for url in ("/api/home", "/api/learn", "/api/challenge", "/api/plan/tasks", "/api/coach", "/api/content",
                    "/api/checkin", "/api/reports/weekly", "/api/ai/quota"):
            self.assertEqual(self.client.get(url).status_code, 402, url)
        self.assertEqual(self.post("/api/ai/generate", {"kind": "offer", "topic": "saree"}).status_code, 402)
        r = self.client.post("/api/coach/send", {"message": "Hi"}, content_type="application/json")
        self.assertEqual(r.status_code, 402)
        plans = self.client.get("/api/plans").json()
        self.assertEqual([p["code"] for p in plans["plans"]], ["sprint", "growth4", "growth12"])
        self.assertEqual(set(plans["tiers"]), {"sprint", "growth"})
        self.buy()
        self.assertTrue(self.client.get("/api/me").json()["has_plan"])
        self.assertEqual(self.client.get("/api/learn/instagram-content").status_code, 200)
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
        self.post("/api/challenge/start")
        for day in range(1, 8):
            ch = self.post(f"/api/challenge/{day}/done").json()
        self.assertEqual(ch["total"], 7)
        self.assertTrue(ch["completed"])

        # Weeks 2-4 need the Growth plan.
        plan = self.client.get("/api/plan/tasks").json()
        self.assertFalse(plan["unlocked"])
        self.assertEqual([w["number"] for w in plan["weeks"]], [2, 3, 4])
        self.assertEqual(plan["total"], 15)
        self.assertEqual(self.post("/api/challenge/8/done").status_code, 402)

        order = self.post("/api/checkout", {"plan": "growth4"}).json()
        self.post("/api/checkout/verify", {"order_id": order["order_id"]})
        plan = self.client.get("/api/plan/tasks").json()
        self.assertTrue(plan["unlocked"])
        self.assertEqual(plan["current"]["day"], 8)
        self.assertEqual(self.post("/api/challenge/10/done").status_code, 409)
        day = self.client.get("/api/challenge/8").json()
        self.assertEqual((day["week"], day["position"], day["total"], day["next_day"]), (2, 1, 5, 9))
        plan = self.post("/api/challenge/8/done").json()
        self.assertEqual(plan["done_count"], 1)
        home = self.client.get("/api/home").json()
        self.assertEqual((home["today"]["kind"], home["today"]["day"]), ("plan_task", 9))
