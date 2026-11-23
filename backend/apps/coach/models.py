from django.conf import settings
from django.db import models


class Message(models.Model):
    ROLE_CHOICES = [("user", "Owner"), ("assistant", "Coach")]

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="coach_messages")
    role = models.CharField(max_length=10, choices=ROLE_CHOICES)
    content = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at"]


class LLMUsage(models.Model):
    """One row per model call: the basis of the cost-per-user cap."""

    FEATURE_CHOICES = [
        ("coach", "Coach chat"), ("generate", "Content generation"), ("daily", "Daily plan words"),
        ("followup_q", "Interview follow-up"), ("memory", "Memory summary"),
    ]

    user = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL, related_name="llm_usage")
    feature = models.CharField(max_length=20, choices=FEATURE_CHOICES, db_index=True)
    model = models.CharField(max_length=60)
    input_tokens = models.PositiveIntegerField(default=0)
    output_tokens = models.PositiveIntegerField(default=0)
    cost_inr = models.DecimalField(max_digits=10, decimal_places=4, default=0)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "LLM usage"
        verbose_name_plural = "LLM usage"


class ImageJob(models.Model):
    """One AI background. A style and variant are the same for every owner (no text, nothing personal),
    so a cached one costs nothing; every request still counts against the owner's allowance."""

    STATUS_CHOICES = [("queued", "Queued"), ("done", "Done"), ("failed", "Failed")]
    PAID_CHOICES = [("allowance", "Monthly allowance"), ("credit", "Bought credits")]

    user = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL, related_name="image_jobs")
    style = models.CharField(max_length=30)
    variant = models.PositiveSmallIntegerField(default=1)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default="queued")
    paid_with = models.CharField(max_length=10, choices=PAID_CHOICES, default="allowance")
    provider = models.CharField(max_length=20, blank=True)
    cached = models.BooleanField(default=False)
    cost_inr = models.DecimalField(max_digits=8, decimal_places=2, default=0)
    file = models.FileField(upload_to="backgrounds/", blank=True)
    error = models.CharField(max_length=200, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
