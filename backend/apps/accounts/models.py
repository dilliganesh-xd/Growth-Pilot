import hashlib
import random
import secrets

from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models
from django.utils import timezone

LANGUAGE_CHOICES = [("en", "English"), ("ta", "Tamil"), ("hi", "Hindi")]
ARM_CHOICES = [("paywall", "Paywall after score"), ("free_first", "Free first")]
CONSENT_VERSION = "2026-10"


class UserManager(BaseUserManager):
    def create_user(self, phone, name="", password=None, **extra):
        if not phone:
            raise ValueError("Phone is required")
        user = self.model(phone=phone, name=name, **extra)
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save(using=self._db)
        return user

    def create_superuser(self, phone, password=None, **extra):
        extra.setdefault("is_staff", True)
        extra.setdefault("is_superuser", True)
        extra.setdefault("name", "Admin")
        return self.create_user(phone, password=password, **extra)


class User(AbstractBaseUser, PermissionsMixin):
    """An owner signs in with a mobile number; staff also get a password for the admin."""

    phone = models.CharField(max_length=15, unique=True, help_text="10-digit Indian mobile number")
    name = models.CharField(max_length=80, blank=True)
    language = models.CharField(max_length=5, choices=LANGUAGE_CHOICES, default="en")
    arm = models.CharField(max_length=20, choices=ARM_CHOICES, blank=True, db_index=True)
    consent_at = models.DateTimeField(null=True, blank=True)
    consent_version = models.CharField(max_length=20, blank=True)
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    date_joined = models.DateTimeField(default=timezone.now)
    last_seen_at = models.DateTimeField(null=True, blank=True)

    objects = UserManager()

    USERNAME_FIELD = "phone"
    REQUIRED_FIELDS = []

    def __str__(self):
        return f"{self.name or 'Owner'} ({self.phone})"

    @property
    def first_name(self):
        return (self.name or "").split(" ")[0]


def _hash(code, salt):
    return hashlib.sha256(f"{salt}:{code}".encode()).hexdigest()


class OTPCode(models.Model):
    """One-time sign-in code. Only a salted hash is stored."""

    phone = models.CharField(max_length=15, db_index=True)
    code_hash = models.CharField(max_length=64)
    salt = models.CharField(max_length=32)
    attempts = models.PositiveSmallIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()
    used_at = models.DateTimeField(null=True, blank=True)

    MAX_ATTEMPTS = 5
    TTL_SECONDS = 300

    class Meta:
        ordering = ["-created_at"]

    @classmethod
    def issue(cls, phone):
        code = f"{random.SystemRandom().randint(0, 999999):06d}"
        salt = secrets.token_hex(8)
        cls.objects.filter(phone=phone, used_at__isnull=True).update(used_at=timezone.now())
        otp = cls.objects.create(
            phone=phone, code_hash=_hash(code, salt), salt=salt,
            expires_at=timezone.now() + timezone.timedelta(seconds=cls.TTL_SECONDS))
        return otp, code

    def verify(self, code):
        self.attempts += 1
        ok = secrets.compare_digest(self.code_hash, _hash(code, self.salt))
        if ok:
            self.used_at = timezone.now()
        self.save(update_fields=["attempts", "used_at"])
        return ok

    @property
    def is_usable(self):
        return self.used_at is None and self.attempts < self.MAX_ATTEMPTS and timezone.now() < self.expires_at
