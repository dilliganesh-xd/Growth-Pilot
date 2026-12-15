"""The scheduler: runs Growth Pilot's timed jobs in one long-running process (the `scheduler` service in
docker-compose.yml, or any platform's worker). Times are India time (settings.TIME_ZONE).

    every 15 minutes   send_daily_reminders     morning post, evening nudge, Monday results, trial ending...
    every hour         sync_meta_ads            spend, chats and Meta's review status of running ads
    daily at 08:30     ads_morning_check        the AI ad manager: account check, waste, limits, alerts

    python manage.py run_schedule            # forever
    python manage.py run_schedule --once     # run whatever is due now, then stop (for cron or a test)

A job that fails is logged and tried again at its next turn; it never stops the others. Run only one scheduler.
"""
import logging
import time

from django.core.management import call_command
from django.core.management.base import BaseCommand
from django.db import close_old_connections
from django.utils import timezone

log = logging.getLogger("growthpilot")

# (name, command, every N minutes, or a daily "HH:MM")
JOBS = [
    ("reminders", "send_daily_reminders", 15, None),
    ("meta sync", "sync_meta_ads", 60, None),
    ("morning check", "ads_morning_check", None, "08:30"),
]


def due(job, now, last):
    name, _cmd, every, at = job
    if every:
        return last.get(name) is None or (now - last[name]).total_seconds() >= every * 60 - 5
    hh, mm = (int(x) for x in at.split(":"))
    today_at = now.replace(hour=hh, minute=mm, second=0, microsecond=0)
    ran = last.get(name)
    return now >= today_at and (ran is None or ran < today_at)


class Command(BaseCommand):
    help = "Run Growth Pilot's timed jobs (reminders, Meta sync, morning ad check)"

    def add_arguments(self, parser):
        parser.add_argument("--once", action="store_true", help="Run what is due now and stop")
        parser.add_argument("--tick", type=int, default=30, help="Seconds between checks")

    def handle(self, *args, once=False, tick=30, **opts):
        last = {}
        if not once:
            # The daily check is not run on start-up after its time; it waits for tomorrow unless it never ran today.
            self.stdout.write("Scheduler started: " + ", ".join(j[0] for j in JOBS))
        while True:
            now = timezone.localtime()
            for job in JOBS:
                if not due(job, now, last):
                    continue
                name, cmd = job[0], job[1]
                close_old_connections()
                try:
                    call_command(cmd, stdout=self.stdout, stderr=self.stderr)
                except Exception:  # noqa: BLE001 - one failed job must not stop the others
                    log.exception("scheduled job %s failed", name)
                last[name] = now
            if once:
                return
            time.sleep(max(5, tick))
