"""Brings spend, reach, WhatsApp chats and review status from Meta for every running ad. Run hourly:

    0 * * * * cd /srv/growthpilot/backend && .venv/bin/python manage.py sync_meta_ads
"""
from django.core.management.base import BaseCommand

from apps.core.api import AppError
from apps.marketing import connector, meta
from apps.marketing.connector_text import say
from apps.marketing.models import AdCampaign


class Command(BaseCommand):
    help = "Sync results and review status of running Meta ads"

    def handle(self, *args, **opts):
        n = failed = 0
        for ad in AdCampaign.objects.filter(launch_mode="meta", status__in=["launched", "paused"]).select_related("user"):
            try:
                meta.sync(ad, getattr(ad.user, "meta", None))
                n += 1
                if ad.meta_status in ("DISAPPROVED", "WITH_ISSUES"):  # tell the owner within the hour, not next morning
                    connector.alert(ad.user, "rejected", say(ad.user, "alert_rejected", ad=ad.headline, note=ad.review_note or ""), ad=ad)
            except AppError as exc:
                failed += 1
                self.stderr.write(f"ad {ad.pk}: {exc.detail}")
                if exc.code == "meta_reconnect":
                    connector.alert(ad.user, "connection_lost", say(ad.user, "alert_connection_lost"))
        self.stdout.write(f"Synced {n} ads, {failed} failed.")
