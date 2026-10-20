from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin

from .models import OTPCode, User


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    ordering = ("-date_joined",)
    list_display = ("phone", "name", "language", "arm", "date_joined", "last_seen_at", "is_staff")
    list_filter = ("arm", "language", "is_staff")
    search_fields = ("phone", "name")
    fieldsets = (
        (None, {"fields": ("phone", "name", "language", "arm", "password")}),
        ("Consent", {"fields": ("consent_at", "consent_version")}),
        ("Access", {"fields": ("is_active", "is_staff", "is_superuser", "groups", "user_permissions")}),
        ("Dates", {"fields": ("date_joined", "last_seen_at", "last_login")}),
    )
    add_fieldsets = ((None, {"classes": ("wide",), "fields": ("phone", "name", "password1", "password2")}),)


@admin.register(OTPCode)
class OTPCodeAdmin(admin.ModelAdmin):
    list_display = ("phone", "created_at", "expires_at", "attempts", "used_at")
    search_fields = ("phone",)
    readonly_fields = ("phone", "code_hash", "salt", "attempts", "created_at", "expires_at", "used_at")
