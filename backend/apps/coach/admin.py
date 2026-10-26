from django.contrib import admin

from .models import ImageJob, LLMUsage, Message


@admin.register(LLMUsage)
class LLMUsageAdmin(admin.ModelAdmin):
    list_display = ("created_at", "user", "feature", "model", "input_tokens", "output_tokens", "cost_inr")
    list_filter = ("feature", "model")
    search_fields = ("user__phone",)
    date_hierarchy = "created_at"


@admin.register(Message)
class MessageAdmin(admin.ModelAdmin):
    list_display = ("created_at", "user", "role", "short")
    list_filter = ("role",)
    search_fields = ("user__phone", "content")

    @admin.display(description="Message")
    def short(self, obj):
        return obj.content[:80]


@admin.register(ImageJob)
class ImageJobAdmin(admin.ModelAdmin):
    """Every AI background: what it cost (cached ones cost nothing) and how it was paid."""
    list_display = ("created_at", "user", "style", "variant", "status", "paid_with", "provider", "cached", "cost_inr")
    list_filter = ("status", "style", "provider", "cached", "paid_with")
    search_fields = ("user__phone",)
