from django.contrib import admin
from modeltranslation.admin import TranslationAdmin

import secrets

from django.contrib import messages

from .models import BetaRequest, Event, Feedback, ServiceRequest, SiteConfig, Story


@admin.register(SiteConfig)
class SiteConfigAdmin(admin.ModelAdmin):
    def has_add_permission(self, request):
        return not SiteConfig.objects.exists()

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(Event)
class EventAdmin(admin.ModelAdmin):
    list_display = ("created_at", "name", "user", "arm", "props")
    list_filter = ("name", "arm")
    search_fields = ("user__phone",)
    date_hierarchy = "created_at"


@admin.register(Story)
class StoryAdmin(TranslationAdmin):
    list_display = ("name", "kind", "business", "city", "consent", "published", "order")
    list_editable = ("published", "order")
    list_filter = ("kind", "published", "consent")
    fieldsets = (
        (None, {"fields": ("kind", "name", "business", "city", "photo", "quote"),
                "description": "Only real people, with written consent, and only true, checkable results."}),
        ("Result (owner stories)", {"fields": ("result_label", "result_before", "result_after", "result_period")}),
        ("Publish", {"fields": ("consent", "published", "order")}),
    )


@admin.register(ServiceRequest)
class ServiceRequestAdmin(admin.ModelAdmin):
    """Call the owner back, confirm, then take payment. Mark the status as you go."""
    list_display = ("created_at", "user", "kind", "status", "note")
    list_filter = ("kind", "status")
    list_editable = ("status",)
    search_fields = ("user__phone", "note")


@admin.register(BetaRequest)
class BetaRequestAdmin(admin.ModelAdmin):
    list_display = ("name", "phone", "business", "city", "created_at", "invite")
    search_fields = ("name", "phone", "business", "city")
    list_filter = ("city",)
    readonly_fields = ("created_at",)
    actions = ["give_invites"]

    @admin.action(description="Give each one a personal invite code (Growth, 60 days)")
    def give_invites(self, request, queryset):
        from apps.billing.models import InviteCode
        made = []
        for r in queryset.filter(invite__isnull=True):
            code = "GP-" + secrets.token_hex(3).upper()
            r.invite = InviteCode.objects.create(code=code, note=f"Waitlist: {r.name} {r.phone}", max_uses=1)
            r.save(update_fields=["invite"])
            made.append(f"{r.name}: {code}")
        if made:
            self.message_user(request, "Send these codes: " + "; ".join(made), messages.SUCCESS)
        else:
            self.message_user(request, "Everyone selected already has a code.", messages.WARNING)


@admin.register(Feedback)
class FeedbackAdmin(admin.ModelAdmin):
    list_display = ("created_at", "user", "rating", "short_text", "page", "language", "status")
    list_filter = ("status", "rating", "language")
    list_editable = ("status",)
    search_fields = ("text", "user__phone", "page")
    readonly_fields = ("user", "rating", "text", "page", "language", "device", "created_at")

    @admin.display(description="Feedback")
    def short_text(self, obj):
        return (obj.text[:80] + "...") if len(obj.text) > 80 else obj.text
