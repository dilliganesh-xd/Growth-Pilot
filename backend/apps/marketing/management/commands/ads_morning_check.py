"""The AI ad manager's morning check, for every owner who allowed Growth Pilot to run their ads. Run once a day:

    30 8 * * * cd /srv/growthpilot/backend && .venv/bin/python manage.py ads_morning_check

For each owner: account check, fresh numbers for running ads, then simple rules (apps/marketing/connector.py does
the acting, so the money rules and the activity log apply):
    - Meta rejected an ad                         -> alert with Meta's reason
    - ₹500+ spent and no WhatsApp chats           -> pause it (always allowed) and tell the owner
    - cost per chat up 40% on the week before     -> alert with a suggestion (nothing changes)
    - 80% of the monthly limit spent              -> alert, once a month
    - the monthly limit spent                     -> pause every ad, alert
Old approval requests expire. Nothing here spends money.
"""
import datetime

from django.core.management.base import BaseCommand
from django.utils import timezone

from apps.core.api import AppError
from apps.marketing import connector, results
from apps.marketing.connector import AI
from apps.marketing.connector_text import say
from apps.marketing.models import MetaConnection

NO_CHATS_SPEND = 500
RISE = 1.4


def check_owner(conn):
    owner = conn.user
    done = []
    try:
        conn = connector.check_account(owner, AI)
    except AppError as exc:
        if exc.code == "meta_reconnect":
            connector.alert(owner, "connection_lost", say(owner, "alert_connection_lost"))
            return ["connection lost"]
        raise
    if not conn.checks_ok:
        failed = ", ".join(k.replace("_", " ") for k, ok in conn.checks.items() if not ok)
        connector.alert(owner, "account", say(owner, "alert_account", what=failed))
        done.append(f"account: {failed}")

    today = timezone.localdate()
    now_w = results._ad_weeks(owner, today - datetime.timedelta(days=6), today)
    before_w = results._ad_weeks(owner, today - datetime.timedelta(days=13), today - datetime.timedelta(days=7))
    for ad in owner.ad_campaigns.filter(status="launched", launch_mode="meta"):
        connector.results(owner, AI, ad)
        if ad.meta_status in ("DISAPPROVED", "WITH_ISSUES"):
            connector.alert(owner, "rejected", say(owner, "alert_rejected", ad=ad.headline, note=ad.review_note or ""), ad=ad)
            done.append(f"rejected {ad.id}")
            continue
        if (ad.spent or 0) >= NO_CHATS_SPEND and not ad.messages:
            connector.pause(owner, AI, ad)
            connector.alert(owner, "no_chats", say(owner, "alert_no_chats", ad=ad.headline, spent=ad.spent or 0), ad=ad)
            done.append(f"paused {ad.id}: no chats")
            continue
        s1, c1, _ = now_w.get(ad.id, (0, 0, 0))
        s0, c0, _ = before_w.get(ad.id, (0, 0, 0))
        if c1 and c0 and (s1 / c1) >= RISE * (s0 / c0):
            connector.alert(owner, "cost_rising", say(owner, "alert_cost_rising", ad=ad.headline, now=round(s1 / c1), before=round(s0 / c0)), ad=ad)
            done.append(f"cost rising {ad.id}")

    m = connector.money(owner, conn)
    if m["limit"] and m["spent"] >= m["limit"]:
        stopped = connector.stop_all(owner, AI, "Monthly limit reached")
        connector.alert(owner, "limit_reached", say(owner, "alert_limit_reached", limit=m["limit"]), dedupe_days=28)
        done.append(f"limit reached, paused {stopped['paused']}")
    elif m["limit"] and m["spent"] >= 0.8 * m["limit"]:
        connector.alert(owner, "limit_near", say(owner, "alert_limit_near", spent=m["spent"], limit=m["limit"]), dedupe_days=28)
        done.append("limit near")
    return done


class Command(BaseCommand):
    help = "The AI ad manager's morning check of every connected owner's Meta ads"

    def handle(self, *args, **opts):
        expired = connector.expire_old()
        n = 0
        for conn in MetaConnection.objects.exclude(token_enc="").filter(consent_at__isnull=False).select_related("user"):
            try:
                done = check_owner(conn)
            except AppError as exc:
                self.stderr.write(f"owner {conn.user_id}: {exc.detail}")
                continue
            n += 1
            if done:
                self.stdout.write(f"owner {conn.user_id}: " + "; ".join(done))
        self.stdout.write(f"Checked {n} owners, {expired} approvals expired.")
