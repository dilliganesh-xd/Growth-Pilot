from django.contrib import admin

from .models import LLMUsage, Message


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
