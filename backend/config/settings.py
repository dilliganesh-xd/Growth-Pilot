"""Growth Pilot backend settings.

Everything environment-specific comes from environment variables (see
.env.example). Local development needs nothing: SQLite, console OTP, mock LLM
and mock payments are the defaults.
"""
from pathlib import Path
import os

import dj_database_url
from django.core.exceptions import ImproperlyConfigured
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


def env_bool(name, default=False):
    return os.environ.get(name, str(default)).lower() in ("1", "true", "yes", "on")


SECRET_KEY = os.environ.get("SECRET_KEY", "dev-insecure-change-me")
DEBUG = env_bool("DEBUG", True)
if not DEBUG and SECRET_KEY in ("dev-insecure-change-me", "change-me", ""):
    raise ImproperlyConfigured("Set a real SECRET_KEY before running with DEBUG=false.")
ALLOWED_HOSTS = [h.strip() for h in os.environ.get("ALLOWED_HOSTS", "localhost,127.0.0.1").split(",") if h.strip()]
CSRF_TRUSTED_ORIGINS = [o.strip() for o in os.environ.get(
    "CSRF_TRUSTED_ORIGINS", "http://localhost:5180,http://127.0.0.1:5180").split(",") if o.strip()]

INSTALLED_APPS = [
    "modeltranslation",  # must come before django.contrib.admin
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "rest_framework",
    "apps.core",
    "apps.accounts",
    "apps.growth",
    "apps.learning",
    "apps.billing",
    "apps.coach",
    "apps.marketing",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.locale.LocaleMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [BASE_DIR / "templates"],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"

DATABASES = {
    "default": dj_database_url.config(
        default=f"sqlite:///{BASE_DIR / 'db.sqlite3'}", conn_max_age=60
    )
}

AUTH_USER_MODEL = "accounts.User"
AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
]

LANGUAGE_CODE = "en"
LANGUAGES = [("en", "English"), ("ta", "Tamil"), ("hi", "Hindi")]
MODELTRANSLATION_DEFAULT_LANGUAGE = "en"
MODELTRANSLATION_FALLBACK_LANGUAGES = ("en",)
TIME_ZONE = "Asia/Kolkata"
USE_I18N = True
USE_TZ = True

STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
MEDIA_URL = "/media/"
MEDIA_ROOT = BASE_DIR / "media"
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

SESSION_COOKIE_AGE = 60 * 60 * 24 * 60  # 60 days: owners should not log in often
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = "Lax"
CSRF_COOKIE_SAMESITE = "Lax"
SESSION_COOKIE_SECURE = not DEBUG
CSRF_COOKIE_SECURE = not DEBUG
if not DEBUG:
    # Production sits behind an HTTPS proxy (load balancer, Caddy, Render, Railway...).
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    SECURE_SSL_REDIRECT = env_bool("SECURE_SSL_REDIRECT", True)
    SECURE_REDIRECT_EXEMPT = [r"^api/health$"]  # plain-HTTP health checks from the platform
    SECURE_HSTS_SECONDS = int(os.environ.get("SECURE_HSTS_SECONDS", 60 * 60 * 24 * 30))
    SECURE_HSTS_INCLUDE_SUBDOMAINS = env_bool("SECURE_HSTS_INCLUDE_SUBDOMAINS", False)
    STORAGES = {
        "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
        "staticfiles": {"BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage"},
    }

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": ["rest_framework.authentication.SessionAuthentication"],
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.IsAuthenticated"],
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
    "EXCEPTION_HANDLER": "apps.core.api.exception_handler",
}

REDIS_URL = os.environ.get("REDIS_URL", "")
if REDIS_URL:
    CACHES = {"default": {"BACKEND": "django.core.cache.backends.redis.RedisCache", "LOCATION": REDIS_URL}}
else:
    CACHES = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}}

# Celery: without a broker, tasks run inline so local dev needs no Redis.
CELERY_BROKER_URL = REDIS_URL or "memory://"
CELERY_TASK_ALWAYS_EAGER = not bool(REDIS_URL)
CELERY_TASK_EAGER_PROPAGATES = False
CELERY_TIMEZONE = TIME_ZONE

# --- Product integrations -------------------------------------------------
# OTP delivery: "console" (logs the code, and the API returns it when DEBUG) or "msg91".
OTP_PROVIDER = os.environ.get("OTP_PROVIDER", "console")
MSG91_AUTH_KEY = os.environ.get("MSG91_AUTH_KEY", "")
MSG91_TEMPLATE_ID = os.environ.get("MSG91_TEMPLATE_ID", "")

# LLM: "mock" (template answers, no cost), "gemini" or "anthropic".
LLM_PROVIDER = os.environ.get("LLM_PROVIDER", "mock")
ANTHROPIC_API_KEY = os.environ.get("ANTHROPIC_API_KEY", "")
LLM_SMALL_MODEL = os.environ.get("LLM_SMALL_MODEL", "claude-haiku-5-5")
LLM_LARGE_MODEL = os.environ.get("LLM_LARGE_MODEL", "claude-sonnet-5-5")
USD_TO_INR = float(os.environ.get("USD_TO_INR", "88"))

# AI poster backgrounds: "mock" (drawn patterns, no cost), "gemini" or "openai". The app only talks to
# apps/coach/images.py, so the provider can change without touching anything else. Check model names and
# prices before launch; IMAGE_COST_INR is the estimate logged per new image (cached ones cost nothing).
IMAGE_PROVIDER = os.environ.get("IMAGE_PROVIDER", "mock")
IMAGE_MODEL = os.environ.get("IMAGE_MODEL", "")
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "")
GEMINI_API_REVISION = os.environ.get("GEMINI_API_REVISION", "2026-05-20")
GEMINI_FAKE = os.environ.get("GEMINI_FAKE", "") == "1"  # laptop only: pretend pictures that say TEST, no key, no cost
GEMINI_TEXT_MODEL = os.environ.get("GEMINI_TEXT_MODEL", "gemini-3.5-flash-lite")  # ad words, captions, plans
GEMINI_LARGE_MODEL = os.environ.get("GEMINI_LARGE_MODEL", "gemini-3.6-flash")  # the AI assistant chat

# AI Studio (apps/marketing/studio.py): posters and short videos made from the owner's own photos, logo and
# business. STUDIO_PROVIDER "gemini" turns it on; "mock" keeps the posters drawn on the phone (no AI cost).
STUDIO_PROVIDER = os.environ.get("STUDIO_PROVIDER", "mock")
STUDIO_IMAGE_MODEL = os.environ.get("STUDIO_IMAGE_MODEL", "gemini-nano-banana-3")  # gemini-3-pro-image: best text, 4x the price
STUDIO_IMAGE_SIZE = os.environ.get("STUDIO_IMAGE_SIZE", "2K")
STUDIO_VIDEO_MODEL = os.environ.get("STUDIO_VIDEO_MODEL", "gemini-omni-1.2-flash")  # "" turns AI video off
STUDIO_VIDEO_SECONDS = int(os.environ.get("STUDIO_VIDEO_SECONDS", "8"))
STUDIO_VIDEO_RESOLUTION = os.environ.get("STUDIO_VIDEO_RESOLUTION", "720p")
STUDIO_VIDEO_CREATIVES = int(os.environ.get("STUDIO_VIDEO_CREATIVES", "5"))  # one AI video uses this many AI creatives
STUDIO_VIDEOS_PER_DAY = int(os.environ.get("STUDIO_VIDEOS_PER_DAY", "3"))
STUDIO_POSTERS_PER_DAY = int(os.environ.get("STUDIO_POSTERS_PER_DAY", "30"))
OPENAI_API_KEY = os.environ.get("OPENAI_API_KEY", "")
IMAGE_COST_INR = float(os.environ.get("IMAGE_COST_INR", "4"))

# Payments: with no keys, checkout runs in mock mode (no money moves).
RAZORPAY_KEY_ID = os.environ.get("RAZORPAY_KEY_ID", "")
RAZORPAY_KEY_SECRET = os.environ.get("RAZORPAY_KEY_SECRET", "")
RAZORPAY_WEBHOOK_SECRET = os.environ.get("RAZORPAY_WEBHOOK_SECRET", "")

FRONTEND_DIST = Path(os.environ.get("FRONTEND_DIST", BASE_DIR.parent / "frontend" / "dist"))
if FRONTEND_DIST.exists():
    # The built app is served by WhiteNoise: compressed, and hashed /assets/ files cached for a year.
    WHITENOISE_ROOT = FRONTEND_DIST
    WHITENOISE_IMMUTABLE_FILE_TEST = lambda path, url: url.startswith("/assets/")  # noqa: E731

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "handlers": {"console": {"class": "logging.StreamHandler"}},
    "loggers": {
        "growthpilot": {"handlers": ["console"], "level": "INFO"},
        "django.request": {"handlers": ["console"], "level": "WARNING", "propagate": False},
    },
}

# Phone notifications (Web Push). Generate keys once: see README, "Phone notifications".
WEBPUSH_PUBLIC_KEY = os.environ.get("WEBPUSH_PUBLIC_KEY", "")
WEBPUSH_PRIVATE_KEY = os.environ.get("WEBPUSH_PRIVATE_KEY", "")
WEBPUSH_SUBJECT = os.environ.get("WEBPUSH_SUBJECT", "mailto:support@example.com")

# Beta: new sign-ups need an invite code (can also be switched on in the admin, Site settings).
BETA_INVITE_ONLY = env_bool("BETA_INVITE_ONLY", False)
# The address owners open, used for invite links in the admin, e.g. https://app.growthpilot.in
SITE_URL = os.environ.get("SITE_URL", "").rstrip("/")

# Ads through Meta (apps/marketing/meta.py). With an app id and secret, owners can connect Facebook and the
# app runs their Click-to-WhatsApp ads. Until Meta's app review passes, only the app's admins and testers can connect.
META_APP_ID = os.environ.get("META_APP_ID", "")
META_APP_SECRET = os.environ.get("META_APP_SECRET", "")
META_LOGIN_CONFIG_ID = os.environ.get("META_LOGIN_CONFIG_ID", "")  # Facebook Login for Business configuration (optional)
META_GRAPH_VERSION = os.environ.get("META_GRAPH_VERSION", "v27.0")
META_TOKEN_KIND = os.environ.get("META_TOKEN_KIND", "user")  # "system": Login for Business gives a business system-user token
META_FAKE = os.environ.get("META_FAKE", "") in ("1", "true", "yes")  # a pretend Meta for trying the whole flow locally
META_FAKE_SAMPLE = os.environ.get("META_FAKE_SAMPLE", "") in ("1", "true", "yes")  # pretend Meta answers with sample results
# "Autopilot within my limit" (the AI and team may launch without asking). Off until Meta's App Review is done: while off,
# owners are not offered it and every launch and budget rise by the AI or the team waits for the owner.
META_AUTOPILOT = os.environ.get("META_AUTOPILOT", "") in ("1", "true", "yes")
META_MAX_DAILY = int(os.environ.get("META_MAX_DAILY", "1000"))  # the most one ad may spend a day, in rupees
