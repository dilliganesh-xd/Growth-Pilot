from django.conf import settings
from django.db import models

from apps.learning.models import TIER_CHOICES


class Plan(models.Model):
    ARM_CHOICES = [("both", "Both arms"), ("paywall", "Paywall arm only"), ("free_first", "Free-first arm only")]
    BILLING_CHOICES = [("once", "One-time"), ("monthly", "Every month"), ("yearly", "Every year")]
    KIND_CHOICES = [("access", "Plan (gives a tier)"), ("pack", "Business Pack"), ("credits", "AI image credits")]

    code = models.SlugField(unique=True)
    kind = models.CharField(max_length=10, choices=KIND_CHOICES, default="access")
    tier = models.CharField(max_length=10, choices=[t for t in TIER_CHOICES if t[0] != "free"], blank=True,
                            help_text="For plans only")
    images = models.PositiveSmallIntegerField(default=0, help_text="For image credits: how many AI backgrounds")
    launch_price = models.BooleanField(default=False, help_text="Early-user price: offered instead of the normal monthly plan "
                                                                "of its tier while the launch offer is on (Site settings)")
    after_success = models.BooleanField(default=False, help_text="Offered only after the owner's first success (yearly plans)")
    name = models.CharField(max_length=80)
    tagline = models.CharField(max_length=160, blank=True)
    features = models.TextField(blank=True, help_text="One feature per line")
    badge = models.CharField(max_length=40, blank=True, help_text="e.g. Most popular")
    price_inr = models.PositiveIntegerField()
    compare_at_inr = models.PositiveIntegerField(null=True, blank=True, help_text="Optional struck-through price")
    duration_days = models.PositiveSmallIntegerField(help_text="Access per payment: 7 for the challenge, 30 monthly, 365 yearly")
    billing = models.CharField(max_length=10, choices=BILLING_CHOICES, default="once")
    razorpay_plan_id = models.CharField(
        max_length=40, blank=True,
        help_text="For monthly/yearly plans: the plan id from Razorpay Dashboard > Subscriptions > Plans (same price and period)")
    is_default = models.BooleanField(default=False, help_text="Pre-selected on the paywall")
    show_to = models.CharField(max_length=12, choices=ARM_CHOICES, default="both")
    order = models.PositiveSmallIntegerField(default=0)
    active = models.BooleanField(default=True)

    class Meta:
        ordering = ["order"]

    def __str__(self):
        return f"{self.name} (Rs {self.price_inr})"

    @property
    def per_day_inr(self):
        return round(self.price_inr / self.duration_days, 1)

    @property
    def per_month_inr(self):
        return round(self.price_inr * 30 / self.duration_days)

    @property
    def recurring(self):
        return self.billing != "once"


class Subscription(models.Model):
    """A monthly or yearly plan that renews by itself (Razorpay Subscriptions / UPI autopay) until cancelled."""

    STATUS_CHOICES = [("created", "Created"), ("active", "Active"), ("cancelled", "Cancelled"),
                      ("halted", "Payment failed"), ("completed", "Completed")]

    user = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="subscriptions")
    plan = models.ForeignKey(Plan, on_delete=models.PROTECT, related_name="subscriptions")
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default="created", db_index=True)
    provider = models.CharField(max_length=20, default="razorpay")
    provider_subscription_id = models.CharField(max_length=60, blank=True, db_index=True)
    starts_at = models.DateTimeField(null=True, blank=True, help_text="Set when it replaces another plan at that plan's period end")
    current_end = models.DateTimeField(null=True, blank=True, help_text="Paid access runs until here; it renews just before")
    cancel_at_period_end = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.plan.code} for {self.user} ({self.status})"


class Order(models.Model):
    STATUS_CHOICES = [("created", "Created"), ("paid", "Paid"), ("failed", "Failed"), ("refunded", "Refunded")]

    user = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="orders")
    phone_last4 = models.CharField(max_length=4, blank=True, help_text="Kept after account deletion for accounting")
    plan = models.ForeignKey(Plan, on_delete=models.PROTECT, related_name="orders")
    subscription = models.ForeignKey(Subscription, null=True, blank=True, on_delete=models.SET_NULL, related_name="orders",
                                     help_text="Set for monthly/yearly payments: one order per charge")
    amount_inr = models.PositiveIntegerField()
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default="created", db_index=True)
    provider = models.CharField(max_length=20, default="razorpay")
    provider_order_id = models.CharField(max_length=60, blank=True, db_index=True)
    provider_payment_id = models.CharField(max_length=60, blank=True)
    provider_refund_id = models.CharField(max_length=60, blank=True)
    arm = models.CharField(max_length=20, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    paid_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"Order {self.pk} {self.plan.code} {self.status}"


class InviteCode(models.Model):
    """Beta access: an owner who signs up with this code gets the plan free for `days` days. No payment."""

    code = models.CharField(max_length=20, unique=True, help_text="Letters and numbers, e.g. BOUTIQUE50. Owners type it, or open /?invite=CODE")
    note = models.CharField(max_length=120, blank=True, help_text="Who it is for, e.g. Chennai boutique group")
    tier = models.CharField(max_length=10, choices=[t for t in TIER_CHOICES if t[0] in ("growth", "pro")], default="growth")
    days = models.PositiveSmallIntegerField(default=60, help_text="Free days from sign-up")
    max_uses = models.PositiveIntegerField(default=1, help_text="How many owners can sign up with it")
    uses = models.PositiveIntegerField(default=0, editable=False)
    active = models.BooleanField(default=True)
    expires_at = models.DateTimeField(null=True, blank=True, help_text="Optional: the code stops working after this")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.code} ({self.uses}/{self.max_uses})"

    @property
    def usable(self):
        from django.utils import timezone
        return self.active and self.uses < self.max_uses and (self.expires_at is None or self.expires_at > timezone.now())


class Entitlement(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="entitlements")
    plan = models.ForeignKey(Plan, on_delete=models.PROTECT, related_name="entitlements")
    order = models.OneToOneField(Order, null=True, blank=True, on_delete=models.SET_NULL, related_name="entitlement")
    invite = models.ForeignKey(InviteCode, null=True, blank=True, on_delete=models.SET_NULL, related_name="entitlements")
    tier = models.CharField(max_length=10, choices=TIER_CHOICES)
    starts_at = models.DateTimeField()
    ends_at = models.DateTimeField()
    revoked = models.BooleanField(default=False)

    class Meta:
        ordering = ["-ends_at"]


class RefundRequest(models.Model):
    STATUS_CHOICES = [("pending", "Pending"), ("approved", "Approved"), ("rejected", "Rejected")]

    user = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL, related_name="refund_requests")
    order = models.OneToOneField(Order, on_delete=models.CASCADE, related_name="refund_request")
    reason = models.CharField(max_length=300, blank=True)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default="pending", db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    decided_at = models.DateTimeField(null=True, blank=True)
    decided_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    note = models.CharField(max_length=300, blank=True)

    class Meta:
        ordering = ["-created_at"]


class ImageCredit(models.Model):
    """Extra AI backgrounds bought on top of the monthly allowance. They do not expire."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="image_credits")
    order = models.OneToOneField(Order, null=True, blank=True, on_delete=models.SET_NULL, related_name="image_credit")
    images = models.PositiveSmallIntegerField()
    created_at = models.DateTimeField(auto_now_add=True)


class CreativeUse(models.Model):
    """One AI ad or one AI creative an owner made, counted against the plan's monthly allowance
    (apps/billing/allowance.py) or, when that is used up, paid from bought credits."""
    KINDS = [("ad", "AI ad"), ("creative", "AI creative")]
    PAID = [("allowance", "Monthly allowance"), ("credit", "Bought credits")]

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="creative_uses")
    kind = models.CharField(max_length=10, choices=KINDS)
    paid_with = models.CharField(max_length=10, choices=PAID, default="allowance")
    units = models.PositiveSmallIntegerField(default=1, help_text="Credits used when paid with credits")
    feature = models.CharField(max_length=30, blank=True, help_text="ad, posts, posters, pack, photo, background...")
    ref = models.CharField(max_length=40, blank=True, help_text="e.g. image:12, to give it back if the job fails")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["user", "kind", "created_at"])]
