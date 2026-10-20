from django.conf import settings
from django.db import models


class SiteConfig(models.Model):
    """Single row of pilot switches the team can change from the admin."""

    ARM_CHOICES = [("random", "Random split"), ("paywall", "Paywall after score"), ("free_first", "Free first")]

    experiment_mode = models.CharField(
        max_length=20, choices=ARM_CHOICES, default="random",
        help_text="How new owners are assigned to a pilot arm.")
    paywall_share = models.PositiveSmallIntegerField(
        default=50, help_text="With random split: percent of new owners who see the paywall after the score.")
    challenge_daily_unlock = models.BooleanField(
        default=True, help_text="Unlock one challenge day per calendar day. Turn off to let owners move faster.")
    refund_window_days = models.PositiveSmallIntegerField(default=7)
    support_whatsapp = models.CharField(max_length=20, blank=True, help_text="Support number shown in the app, e.g. 919876543210")
    support_email = models.EmailField(blank=True)

    class Meta:
        verbose_name = "Site settings"
        verbose_name_plural = "Site settings"

    def __str__(self):
        return "Site settings"

    @classmethod
    def get(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj


class Event(models.Model):
    """Funnel analytics, recorded server side so numbers survive ad blockers."""

    name = models.CharField(max_length=60, db_index=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.CASCADE, related_name="events")
    arm = models.CharField(max_length=20, blank=True, db_index=True)
    props = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.name} ({self.user_id})"


def track(name, user=None, **props):
    if user is None or not getattr(user, "is_authenticated", False):
        user = None
    Event.objects.create(name=name, user=user, arm=getattr(user, "arm", "") or "", props=props)
