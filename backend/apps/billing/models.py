from django.conf import settings
from django.db import models

from apps.learning.models import TIER_CHOICES


class Plan(models.Model):
    ARM_CHOICES = [("both", "Both arms"), ("paywall", "Paywall arm only"), ("free_first", "Free-first arm only")]

    code = models.SlugField(unique=True)
    tier = models.CharField(max_length=10, choices=[t for t in TIER_CHOICES if t[0] != "free"])
    name = models.CharField(max_length=80)
    tagline = models.CharField(max_length=160, blank=True)
    features = models.TextField(blank=True, help_text="One feature per line")
    badge = models.CharField(max_length=40, blank=True, help_text="e.g. Most popular")
    price_inr = models.PositiveIntegerField()
    compare_at_inr = models.PositiveIntegerField(null=True, blank=True, help_text="Optional struck-through price")
    duration_days = models.PositiveSmallIntegerField()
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


class Order(models.Model):
    STATUS_CHOICES = [("created", "Created"), ("paid", "Paid"), ("failed", "Failed"), ("refunded", "Refunded")]

    user = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="orders")
    phone_last4 = models.CharField(max_length=4, blank=True, help_text="Kept after account deletion for accounting")
    plan = models.ForeignKey(Plan, on_delete=models.PROTECT, related_name="orders")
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


class Entitlement(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="entitlements")
    plan = models.ForeignKey(Plan, on_delete=models.PROTECT, related_name="entitlements")
    order = models.OneToOneField(Order, null=True, blank=True, on_delete=models.SET_NULL, related_name="entitlement")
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
