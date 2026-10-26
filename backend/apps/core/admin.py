from django.contrib import admin
from modeltranslation.admin import TranslationAdmin

from .models import Event, ServiceRequest, SiteConfig, Story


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
