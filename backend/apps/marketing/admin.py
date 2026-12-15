from django.contrib import admin

from .models import AdCampaign, AdCreative, EnquiryPage, Lead, MetaConnection, ProductPhoto, TrackedLink


@admin.register(AdCampaign)
class AdCampaignAdmin(admin.ModelAdmin):
    list_display = ("user", "headline", "status", "launch_mode", "daily_budget", "days", "created_at")
    list_filter = ("status", "launch_mode", "objective")
    search_fields = ("user__phone", "headline", "product")


@admin.register(Lead)
class LeadAdmin(admin.ModelAdmin):
    list_display = ("name", "user", "source", "status", "follow_up_on", "value", "created_at")
    list_filter = ("status", "source")
    search_fields = ("name", "phone", "user__phone", "need")


@admin.register(TrackedLink)
class TrackedLinkAdmin(admin.ModelAdmin):
    list_display = ("code", "user", "label", "channel", "clicks", "created_at")
    list_filter = ("channel",)
    search_fields = ("code", "label", "user__phone")


@admin.register(EnquiryPage)
class EnquiryPageAdmin(admin.ModelAdmin):
    list_display = ("slug", "user", "enabled", "views", "created_at")
    search_fields = ("slug", "user__phone")


@admin.register(MetaConnection)
class MetaConnectionAdmin(admin.ModelAdmin):
    list_display = ("user", "fb_name", "ad_account_name", "page_name", "whatsapp_number", "token_expires_at", "updated_at")
    search_fields = ("user__phone", "fb_name", "page_name")
    exclude = ("token_enc",)
    readonly_fields = ("fb_user_id", "fb_name", "token_expires_at", "ad_account_id", "ad_account_name", "currency", "page_id", "page_name", "whatsapp_number")


admin.site.register(ProductPhoto)
admin.site.register(AdCreative)
