from django.contrib import admin, messages
from modeltranslation.admin import TranslationAdmin

from django.conf import settings
from django.utils.html import format_html

from .models import Entitlement, ImageCredit, InviteCode, Order, Plan, RefundRequest, Subscription
from .views import approve_refund


@admin.register(Plan)
class PlanAdmin(TranslationAdmin):
    list_display = ("name", "code", "kind", "tier", "billing", "price_inr", "launch_price", "after_success", "is_default", "active", "order")
    list_editable = ("price_inr", "is_default", "active", "order")
    exclude = ("show_to",)


@admin.register(Subscription)
class SubscriptionAdmin(admin.ModelAdmin):
    list_display = ("user", "plan", "status", "starts_at", "current_end", "cancel_at_period_end", "provider", "created_at")
    list_filter = ("status", "plan", "provider", "cancel_at_period_end")
    search_fields = ("user__phone", "provider_subscription_id")
    readonly_fields = [f.name for f in Subscription._meta.fields]


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ("id", "user", "plan", "amount_inr", "status", "subscription", "provider", "paid_at")
    list_filter = ("status", "plan", "arm", "provider")
    search_fields = ("user__phone", "provider_order_id", "provider_payment_id")
    readonly_fields = [f.name for f in Order._meta.fields]


@admin.register(InviteCode)
class InviteCodeAdmin(admin.ModelAdmin):
    list_display = ("code", "note", "tier", "days", "used", "active", "expires_at", "link")
    list_filter = ("active", "tier")
    search_fields = ("code", "note")
    readonly_fields = ("uses", "link", "created_at")

    @admin.display(description="Used")
    def used(self, obj):
        return f"{obj.uses} / {obj.max_uses}"

    @admin.display(description="Invite link")
    def link(self, obj):
        if not obj.pk:
            return "-"
        url = f"{settings.SITE_URL or ''}/?invite={obj.code}"
        return format_html('<a href="{}" target="_blank" rel="noopener">{}</a>', url, url)

    def save_model(self, request, obj, form, change):
        from apps.core.beta import clean_code
        obj.code = clean_code(obj.code)
        super().save_model(request, obj, form, change)


@admin.register(Entitlement)
class EntitlementAdmin(admin.ModelAdmin):
    list_display = ("user", "plan", "tier", "starts_at", "ends_at", "invite", "revoked")
    list_filter = ("tier", "revoked")
    search_fields = ("user__phone",)


@admin.register(RefundRequest)
class RefundRequestAdmin(admin.ModelAdmin):
    list_display = ("order", "user", "amount", "reason", "status", "created_at")
    list_filter = ("status",)
    readonly_fields = ("order", "user", "reason", "created_at", "decided_at", "decided_by")
    actions = ["approve", "reject"]

    @admin.display(description="Amount (Rs)")
    def amount(self, obj):
        return obj.order.amount_inr

    @admin.action(description="Approve and refund selected")
    def approve(self, request, queryset):
        done = 0
        for rr in queryset.filter(status="pending").select_related("order"):
            try:
                approve_refund(rr, request.user)
                done += 1
            except Exception as exc:  # noqa: BLE001
                self.message_user(request, f"Refund for order {rr.order_id} failed: {exc}", messages.ERROR)
        self.message_user(request, f"{done} refund(s) approved.")

    @admin.action(description="Reject selected")
    def reject(self, request, queryset):
        from django.utils import timezone
        n = queryset.filter(status="pending").update(status="rejected", decided_at=timezone.now(), decided_by=request.user)
        self.message_user(request, f"{n} request(s) rejected.")


@admin.register(ImageCredit)
class ImageCreditAdmin(admin.ModelAdmin):
    list_display = ("user", "images", "order", "created_at")
    search_fields = ("user__phone",)
