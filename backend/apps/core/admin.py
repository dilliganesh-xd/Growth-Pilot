from django.contrib import admin

from .models import Event, SiteConfig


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
