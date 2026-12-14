"""A pretend Meta for META_FAKE=1: the whole connector flow runs on a laptop and nothing reaches Facebook.

It answers like the Graph API for the calls apps/marketing/meta.py makes, and remembers what was "created" while
the server runs. Results stay at zero: it never invents spend or chats. The app shows a "Test Meta" badge.
Only with META_FAKE_SAMPLE=1 (for trying the results screens on a laptop) does it answer with sample results and one
sample campaign "made in Ads Manager"; the test-mode banner says nothing there is real.
"""
import datetime
import itertools
import threading

from django.conf import settings
from django.utils import timezone

from apps.core.api import AppError


class FakeMeta:
    def __init__(self):
        self.lock = threading.Lock()
        self.ids = itertools.count(1001)
        self.campaigns = {}   # campaign id -> status
        self.ad_campaign = {}  # ad id -> campaign id
        self.seen = set()     # ads that already showed "in review" once
        self.calls = []

    def _id(self, prefix):
        return f"{prefix}{next(self.ids)}"

    def __call__(self, graph, method, path, params=None, data=None, files=None):
        with self.lock:
            return self._answer(method, path.lstrip("/"), dict(params or {}), dict(data or {}))

    def _answer(self, method, p, params, data):
        self.calls.append((method, p))
        if p == "oauth/access_token":
            return {"access_token": "FAKE-TOKEN", "expires_in": 5184000}
        if p == "me":
            return {"id": "fb-test", "name": "Test Facebook account"}
        if p == "me/adaccounts":
            return {"data": [{"id": "act_100200300", "account_id": "100200300", "name": "My Business Ads (test)", "currency": "INR", "account_status": 1}]}
        if p == "me/accounts":
            return {"data": [{"id": "400500600", "name": "My Business Page (test)", "whatsapp_number": "+919876543210"}]}
        if p == "act_100200300" and method == "GET":
            return {"account_status": 1, "currency": "INR", "funding_source_details": {"id": "1", "display_string": "UPI"}, "name": "My Business Ads (test)",
                    "amount_spent": "0"}
        if p == "400500600" and method == "GET":
            return {"id": "400500600", "name": "My Business Page (test)", "whatsapp_number": "+919876543210"}
        if p == "search":
            if params.get("type") == "adgeolocation":
                return {"data": [{"key": "1012345", "name": params.get("q", "")}]}
            return {"data": [{"id": self._id("600"), "name": str(params.get("q", "")).title()}]}
        if p.endswith("/adimages"):
            return {"images": {"picture": {"hash": self._id("HASH")}}}
        if p.endswith("/advideos"):
            return {"id": self._id("VID")}
        if p.endswith("/campaigns") and method == "POST":
            cid = self._id("C")
            self.campaigns[cid] = data.get("status", "PAUSED")
            self._last_campaign = cid
            return {"id": cid}
        if p.endswith("/adsets"):
            return {"id": self._id("S")}
        if p.endswith("/adcreatives"):
            return {"id": self._id("K")}
        if p.endswith("/ads"):
            aid = self._id("A")
            self.ad_campaign[aid] = getattr(self, "_last_campaign", "")
            return {"id": aid}
        if p.endswith("/insights"):
            return {"data": self._insights(params)}
        if p == "act_100200300/campaigns":
            return {"data": self._campaign_list()}
        if method == "GET" and params.get("fields") == "account_id":
            return {"id": p, "account_id": "100200300" if (p in self.campaigns or p == "C900") else "999"}
        if method == "POST" and p == "C900":
            self.outside = data.get("status", "PAUSED")
            return {"success": True}
        if method == "POST" and p in self.campaigns:
            self.campaigns[p] = data.get("status", self.campaigns[p])
            return {"success": True}
        if method == "GET" and p in self.ad_campaign:
            status = self.campaigns.get(self.ad_campaign[p], "ACTIVE")
            if status == "PAUSED":
                return {"effective_status": "CAMPAIGN_PAUSED", "ad_review_feedback": {}}
            if p not in self.seen:  # the first look after launch: still in Meta's review
                self.seen.add(p)
                return {"effective_status": "IN_PROCESS", "ad_review_feedback": {}}
            return {"effective_status": "ACTIVE", "ad_review_feedback": {}}
        # Ads and campaigns made before a restart (it only remembers while the server runs): treat them as running.
        if method == "GET" and p[:1] == "A" and p[1:].isdigit():
            return {"effective_status": "ACTIVE", "ad_review_feedback": {}}
        if method in ("POST", "DELETE"):
            return {"success": True}
        if p == "me/permissions":
            return {"data": [{"permission": k, "status": "granted"} for k in
                             ("ads_management", "ads_read", "business_management", "pages_show_list", "pages_read_engagement", "pages_manage_ads")]}
        if method == "GET" and p[:1] in ("C", "S", "K") and p[1:].isdigit():
            return {"id": p, "status": self.campaigns.get(p, "PAUSED"), "effective_status": self.campaigns.get(p, "PAUSED")}
        raise AppError("meta_error", f"Test Meta does not know {method} {p}.", status_code=502)


    # --- Results: zero unless META_FAKE_SAMPLE=1 ---------------------------------------------------------------

    outside = "ACTIVE"

    @staticmethod
    def sample():
        return bool(getattr(settings, "META_FAKE_SAMPLE", False))

    def _insights(self, params):
        zero = {"spend": "0", "reach": "0", "impressions": "0", "inline_link_clicks": "0", "actions": []}
        if not self.sample():
            return [zero]
        chats = lambda n: [{"action_type": "onsite_conversion.messaging_conversation_started_7d", "value": str(n)}]  # noqa: E731
        if params.get("time_increment"):
            today = timezone.localdate()
            plan = [(290, 2100, 1, 9), (300, 2400, 3, 14), (296, 2300, 2, 11), (300, 2600, 4, 17), (180, 1500, 2, 8)]
            return [{"date_start": str(today - datetime.timedelta(days=len(plan) - 1 - i)), "spend": str(s), "reach": str(r),
                     "impressions": str(int(r * 1.4)), "inline_link_clicks": str(c), "actions": chats(m)} for i, (s, r, m, c) in enumerate(plan)]
        if params.get("breakdowns") == "publisher_platform":
            return [{"publisher_platform": "instagram", "spend": "820", "reach": "7100", "impressions": "9800", "inline_link_clicks": "41", "actions": chats(8)},
                    {"publisher_platform": "facebook", "spend": "546", "reach": "3800", "impressions": "5400", "inline_link_clicks": "18", "actions": chats(4)}]
        if params.get("breakdowns") == "age,gender":
            rows = [("18-24", "female", 210, 1900, 2), ("25-34", "female", 520, 3900, 6), ("35-44", "female", 300, 2300, 3),
                    ("25-34", "male", 190, 1500, 1), ("35-44", "male", 146, 1300, 0)]
            return [{"age": a, "gender": g, "spend": str(s), "reach": str(r), "impressions": str(int(r * 1.4)), "inline_link_clicks": "5",
                     "actions": chats(m)} for a, g, s, r, m in rows]
        return [{"spend": "1366", "reach": "10900", "impressions": "15200", "frequency": "1.39", "inline_link_clicks": "59", "ctr": "0.39",
                 "cpm": "89.87", "actions": chats(12)}]

    def _campaign_list(self):
        rows = [{"id": cid, "name": f"Growth Pilot ad {cid}", "objective": "OUTCOME_ENGAGEMENT", "effective_status": status,
                 "daily_budget": "30000", "insights": {"data": self._insights({})}} for cid, status in self.campaigns.items()]
        if self.sample():
            rows.append({"id": "C900", "name": "Diwali offer (sample, made in Ads Manager)", "objective": "OUTCOME_TRAFFIC",
                         "effective_status": self.outside, "daily_budget": "50000",
                         "insights": {"data": [{"spend": "2150", "reach": "14200", "impressions": "21000", "inline_link_clicks": "130", "actions": []}]}})
        return rows


FAKE = FakeMeta()
