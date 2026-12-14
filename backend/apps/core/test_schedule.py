"""The scheduler's timing: every-N-minutes jobs and the daily 08:30 job."""
import datetime

from django.test import SimpleTestCase
from django.utils import timezone

from apps.core.management.commands.run_schedule import JOBS, due

REMIND, SYNC, MORNING = JOBS


def at(h, m=0, day=1):
    return timezone.make_aware(datetime.datetime(2026, 12, day, h, m))


class ScheduleTest(SimpleTestCase):
    def test_every_n_minutes(self):
        self.assertTrue(due(REMIND, at(9), {}))
        self.assertFalse(due(REMIND, at(9, 10), {"reminders": at(9)}))
        self.assertTrue(due(REMIND, at(9, 15), {"reminders": at(9)}))
        self.assertFalse(due(SYNC, at(9, 45), {"meta sync": at(9)}))
        self.assertTrue(due(SYNC, at(10), {"meta sync": at(9)}))

    def test_daily_once_after_its_time(self):
        self.assertFalse(due(MORNING, at(8, 29), {}))
        self.assertTrue(due(MORNING, at(8, 30), {}))
        self.assertFalse(due(MORNING, at(15), {"morning check": at(8, 31)}))
        self.assertTrue(due(MORNING, at(8, 31, day=2), {"morning check": at(8, 31)}))
