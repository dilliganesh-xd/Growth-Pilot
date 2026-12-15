"""Checks the real Meta connection end to end, without spending anything. Run it before inviting owners:

    python manage.py meta_check +919876543210            (the phone of an account that has connected Facebook)
    python manage.py meta_check +919876543210 --ad 12    (use this ad's picture and words)

It checks the app settings, the token and its permissions, the ad account (active, card or UPI, INR) and the Page's
WhatsApp number. Then it builds a real Click-to-WhatsApp ad on Meta with the campaign PAUSED, reads each part back,
and deletes it again. A paused campaign never runs, so nothing is spent. --keep leaves it (paused) in Ads Manager
so you can look at it there; delete it yourself afterwards.
"""
import io

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.files.base import ContentFile
from django.core.management.base import BaseCommand, CommandError

from apps.core.api import AppError
from apps.marketing import meta
from apps.marketing.models import AdCampaign, AdCreative


class Command(BaseCommand):
    help = "Check the real Meta connection with a paused test ad that is deleted again (nothing is spent)"

    def add_arguments(self, parser):
        parser.add_argument("phone")
        parser.add_argument("--ad", type=int, help="An ad id of this owner to use for the test")
        parser.add_argument("--keep", action="store_true", help="Keep the paused test campaign in Ads Manager")

    def ok(self, text):
        self.stdout.write(self.style.SUCCESS(f"  PASS  {text}"))

    def bad(self, text):
        self.failed += 1
        self.stdout.write(self.style.ERROR(f"  FAIL  {text}"))

    def handle(self, *args, **opts):
        self.failed = 0
        user = get_user_model().objects.filter(phone=opts["phone"]).first()
        if user is None:
            raise CommandError("No account with that phone number.")

        self.stdout.write("1. Settings")
        if meta.fake():
            self.stdout.write(self.style.WARNING("  META_FAKE is on: this only checks the pretend Meta. Set META_FAKE=0 for the real test."))
        elif meta.configured():
            self.ok(f"META_APP_ID and META_APP_SECRET are set, Graph API {meta.version()}")
        else:
            raise CommandError("Set META_APP_ID and META_APP_SECRET first (docs/meta-setup.md).")

        conn = getattr(user, "meta", None)
        self.stdout.write("2. Connection")
        if not conn or not conn.ready:
            raise CommandError("This account has not finished connecting Facebook (ad account and Page) in the app.")
        g = meta.graph_for(conn)
        try:
            me = g.get("me", fields="id,name")
            self.ok(f"token works (Facebook user {me.get('name', me.get('id'))}, {conn.token_kind} token)")
            granted = {p["permission"] for p in g.get("me/permissions").get("data", []) if p.get("status") == "granted"}
            missing = [s for s in meta.SCOPES if s not in granted]
            (self.bad(f"permissions not granted: {', '.join(missing)}") if missing else self.ok("all permissions granted"))
        except AppError as exc:
            self.bad(f"token: {exc.detail}")
            return self.summary()

        self.stdout.write("3. Ad account and Page")
        try:
            for key, good in meta.account_check(conn).items():
                (self.ok if good else self.bad)(f"{key.replace('_', ' ')}" + ("" if good else f"  -> fix: {meta.FIX_URLS.get(key, '')}"))
        except AppError as exc:
            self.bad(f"account check: {exc.detail}")

        self.stdout.write("4. A paused test ad on Meta")
        ad, temp = self._ad(user, opts.get("ad"))
        ids = {}
        try:
            ids = meta.create(ad, conn, active=False)
            self.ok(f"created campaign {ids['campaign_id']}, ad set {ids['adset_id']}, creative {ids['creative_id']}, ad {ids['ad_id']}")
            camp = g.get(ids["campaign_id"], fields="status,effective_status,objective")
            (self.ok if camp.get("status") == "PAUSED" else self.bad)(f"campaign is {camp.get('status')} (must be PAUSED)")
            info = g.get(ids["ad_id"], fields="effective_status")
            self.ok(f"ad reads back: {info.get('effective_status')}")
            g.get(f"{ids['campaign_id']}/insights", fields="spend,reach", date_preset="maximum")
            self.ok("results can be read (ads_read)")
        except AppError as exc:
            self.bad(f"Meta said: {exc.detail}")
        finally:
            if ids.get("campaign_id") and not opts["keep"]:
                try:
                    g.delete(ids["campaign_id"])
                    self.ok("test campaign deleted again")
                except AppError as exc:
                    self.bad(f"could not delete campaign {ids['campaign_id']}: {exc.detail}. Delete it in Ads Manager.")
            elif ids.get("campaign_id"):
                self.stdout.write(f"  Kept paused campaign {ids['campaign_id']} in Ads Manager. Delete it there when done.")
            if temp:
                for c in ad.creatives.all():
                    c.file.delete(save=False)
                ad.delete()
        return self.summary()

    def summary(self):
        if self.failed:
            self.stdout.write(self.style.ERROR(f"\n{self.failed} check(s) failed. Fix them before inviting owners."))
        else:
            self.stdout.write(self.style.SUCCESS("\nAll checks passed: real ads can be created on this account."))

    def _ad(self, user, ad_id):
        """The owner's ad (with its picture), or a temporary one with a plain test picture."""
        qs = AdCampaign.objects.filter(user=user)
        ad = qs.filter(pk=ad_id).first() if ad_id else qs.filter(creatives__isnull=False).order_by("-pk").first()
        if ad_id and ad is None:
            raise CommandError("That ad does not belong to this account.")
        if ad is not None and ad.creatives.exists():
            return ad, False
        from PIL import Image, ImageDraw
        img = Image.new("RGB", (1080, 1350), "#16163F")
        ImageDraw.Draw(img).rectangle((140, 300, 940, 1050), fill="#F5B83D")
        buf = io.BytesIO()
        img.save(buf, "JPEG", quality=85)
        biz = getattr(user, "business", None)
        ad = AdCampaign.objects.create(user=user, headline="Growth Pilot test ad", primary_text="Test ad. It is paused and deleted again.",
                                       poster_headline="Test", poster_cta="Chat on WhatsApp", whatsapp_text="Hi! Is this available?",
                                       location=(biz.city if biz else "") or "Chennai", daily_budget=100, days=1)
        c = AdCreative.objects.create(ad=ad, kind="image", chosen=True)
        c.file.save("meta-check.jpg", ContentFile(buf.getvalue()))
        return ad, True
