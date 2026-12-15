from django.conf import settings
from django.db import models


class SiteConfig(models.Model):
    """Single row of pilot switches the team can change from the admin."""

    meta_emergency_stop = models.BooleanField(
        default=False, help_text="On: every ad Growth Pilot runs on Meta is paused and nothing can launch or resume "
                                 "(apps/marketing/connector.py). Turn it on from the ops page or here.")

    challenge_daily_unlock = models.BooleanField(
        default=False, help_text="Off: the next day opens as soon as the owner finishes one (no waiting). "
                                 "On: one day per calendar day.")
    refund_window_days = models.PositiveSmallIntegerField(default=7)
    support_whatsapp = models.CharField(max_length=20, blank=True, help_text="Support number shown in the app, e.g. 919876543210")
    support_email = models.EmailField(blank=True)
    launch_offer = models.BooleanField(default=True, help_text="Early users get the launch price (e.g. Growth at Rs 499/month) "
                                                              "for as long as they stay subscribed")
    launch_offer_ends = models.DateField(null=True, blank=True, help_text="Optional last day of the launch offer")
    trial_days = models.PositiveSmallIntegerField(default=7, help_text="Length of the free skilling trial, in days")
    trial_ai_per_day = models.PositiveSmallIntegerField(
        default=3, help_text="Free trial: AI creations a day in the Creative and Marketing studios (0 locks them)")
    trial_coach_per_day = models.PositiveSmallIntegerField(
        default=5, help_text="Free trial: AI Business Assistant questions a day (0 locks it)")
    beta_invite_only = models.BooleanField(
        default=False, help_text="Beta: new owners need an invite code (Billing > Invite codes) to sign up. "
                                 "Owners who already have an account can always log in.")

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


class Story(models.Model):
    """Real owner stories and the founder note for the landing page.

    Only real people, with their written consent, and only results that are true and checkable
    (screenshots, order books). Nothing shows until both `consent` and `published` are ticked.
    """

    KIND_CHOICES = [("owner", "Owner story"), ("founder", "Founder note")]

    kind = models.CharField(max_length=10, choices=KIND_CHOICES, default="owner")
    name = models.CharField(max_length=80)
    business = models.CharField(max_length=120, help_text="Owner: business type and name. Founder: role, e.g. Founder, Growth Pilot")
    city = models.CharField(max_length=60, blank=True)
    photo = models.FileField(upload_to="stories/", blank=True, help_text="A real photo, used with permission")
    quote = models.TextField(help_text="In their own words")
    result_label = models.CharField(max_length=80, blank=True, help_text="Owner stories: what changed, e.g. WhatsApp orders a week")
    result_before = models.CharField(max_length=20, blank=True, help_text="e.g. 6")
    result_after = models.CharField(max_length=20, blank=True, help_text="e.g. 15")
    result_period = models.CharField(max_length=60, blank=True, help_text="e.g. after 4 weeks")
    consent = models.BooleanField(default=False, help_text="The person agreed in writing to be shown on the website")
    published = models.BooleanField(default=False)
    order = models.PositiveSmallIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["order", "-created_at"]
        verbose_name_plural = "Stories"

    def __str__(self):
        return f"{self.name} ({self.get_kind_display()})"


class ServiceRequest(models.Model):
    """Expert help and Do-it-for-me: the team calls the owner back to confirm, then takes payment."""

    KIND_CHOICES = [("expert_review", "Expert review of my campaign"), ("expert_call", "1-hour call with an expert"),
                    ("expert_setup", "Expert sets up my profiles"), ("difm", "Do-it-for-me waitlist")]
    STATUS_CHOICES = [("new", "New"), ("contacted", "Contacted"), ("booked", "Booked"), ("done", "Done"), ("closed", "Closed")]

    user = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL, related_name="service_requests")
    kind = models.CharField(max_length=20, choices=KIND_CHOICES)
    note = models.CharField(max_length=500, blank=True)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default="new", db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.get_kind_display()} ({self.status})"


class BetaRequest(models.Model):
    """Waitlist: someone without an invite code asked to join the beta."""

    name = models.CharField(max_length=80)
    phone = models.CharField(max_length=10, unique=True)
    business = models.CharField(max_length=120, blank=True)
    city = models.CharField(max_length=60, blank=True)
    note = models.CharField(max_length=300, blank=True)
    invite = models.ForeignKey("billing.InviteCode", null=True, blank=True, on_delete=models.SET_NULL, related_name="requests")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "Waitlist request"

    def __str__(self):
        return f"{self.name} ({self.phone})"


class Feedback(models.Model):
    """In-app feedback from beta owners: what they were doing, how it felt, what to fix."""

    STATUS_CHOICES = [("new", "New"), ("seen", "Seen"), ("planned", "Planned"), ("fixed", "Fixed"), ("closed", "Closed")]

    user = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL, related_name="feedback")
    rating = models.PositiveSmallIntegerField(null=True, blank=True, help_text="1 (bad) to 5 (great)")
    text = models.TextField(blank=True)
    page = models.CharField(max_length=200, blank=True, help_text="The screen they were on")
    language = models.CharField(max_length=5, blank=True)
    device = models.CharField(max_length=200, blank=True)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default="new", db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name_plural = "Feedback"

    def __str__(self):
        return f"{self.rating or '-'} from {self.user} on {self.page}"
