"""Sends the daily reminders that are due. Run every 15 minutes, e.g. cron:

    */15 * * * * cd /srv/growthpilot/backend && .venv/bin/python manage.py send_daily_reminders
"""
from django.core.management.base import BaseCommand

from apps.learning.reminders import send_due


class Command(BaseCommand):
    help = "Send the daily reminders (morning at each owner's time, evening at 8 pm) that are due now."

    def add_arguments(self, parser):
        parser.add_argument("--dry-run", action="store_true", help="Show what would be sent; send nothing.")

    def handle(self, *args, **opts):
        sent = send_due(dry_run=opts["dry_run"])
        for phone, kind, text in sent:
            self.stdout.write(f"{kind:8} {phone}  {text}")
        self.stdout.write(self.style.SUCCESS(f"{len(sent)} reminder(s) {'due' if opts['dry_run'] else 'sent'}."))
