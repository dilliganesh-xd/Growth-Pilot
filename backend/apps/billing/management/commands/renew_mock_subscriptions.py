"""Test mode only: charge test subscriptions whose period ends within a day, like UPI autopay would.

    python manage.py renew_mock_subscriptions
Real subscriptions renew through Razorpay and the subscription.charged webhook.
"""
from django.core.management.base import BaseCommand
from django.utils import timezone

from apps.billing.models import Subscription
from apps.billing.views import renew_mock


class Command(BaseCommand):
    help = "Renew test (mock) subscriptions that are about to end"

    def handle(self, *args, **opts):
        soon = timezone.now() + timezone.timedelta(days=1)
        due = Subscription.objects.filter(provider="mock", status="active", cancel_at_period_end=False, current_end__lte=soon)
        n = 0
        for sub in due.select_related("plan", "user"):
            renew_mock(sub)
            n += 1
        ended = Subscription.objects.filter(status="active", cancel_at_period_end=True, current_end__lte=timezone.now())
        m = ended.update(status="cancelled")
        self.stdout.write(self.style.SUCCESS(f"Renewed {n} test subscriptions; {m} cancelled ones ended."))
