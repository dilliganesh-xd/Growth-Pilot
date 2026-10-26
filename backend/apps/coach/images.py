"""AI poster backgrounds through one gateway.

The app asks for a background *style* (festive lights, wedding flowers, ...), never free text, so every
image is safe, has no words in it, and can be shared between owners. A style has a few variants; once a
variant exists it is reused for everyone at no cost. Every request still uses one image from the owner's
allowance (20 a month on Growth, 75 on Growth Pro, plus bought credits), so the rule stays simple.

Providers: "mock" (a drawn pattern, no cost), "gemini" or "openai". Keys stay on the server.
"""
import base64
import json
import logging
import urllib.request
from decimal import Decimal

from django.conf import settings
from django.core.files.base import ContentFile
from django.db.models import Sum
from django.utils import timezone

from apps.billing.access import tier

from .models import ImageJob

log = logging.getLogger("ingage")

ALLOWANCE = {"growth": 20, "pro": 75}
VARIANTS = 4
COMMON = ("Background only, for a product poster for a small shop in India. Keep the centre calm and simple so a product "
          "photo and big text can sit on top. No text, no letters, no numbers, no logos, no people, no faces. Portrait 4:5.")

# key: (prompt, mock colours: background top, background bottom, accent)
STYLES = {
    "festive_lights": ("Warm festive background with glowing clay oil lamps (diyas) and soft golden bokeh lights, deep maroon and gold.",
                       ("#5A0F2E", "#2A0716", "#F5B83D")),
    "wedding_floral": ("Elegant wedding backdrop with marigold and jasmine garlands, soft cream, gold and orange.",
                       ("#FFF1DC", "#F6D7A7", "#E8792B")),
    "soft_studio": ("Minimal soft studio backdrop, smooth pastel gradient with a gentle shadow on the floor.",
                    ("#F3EEFF", "#DCD3F7", "#7C5CFF")),
    "pastel_flowers": ("Soft pastel flowers and leaves around the edges of a light background, airy and fresh.",
                       ("#FFF0F4", "#FFD9E4", "#E8457A")),
    "temple_gold": ("Rich South Indian temple-inspired border pattern in gold and deep red, elegant and calm in the middle.",
                    ("#7A1020", "#3D0810", "#E9B949")),
    "kolam_pongal": ("Pongal festival morning with a colourful kolam rangoli, sugarcane and clay pots at the edges, bright light.",
                     ("#FFF7E0", "#FFE3A3", "#D9480F")),
    "summer_bright": ("Bright summer background, sunny yellow and turquoise with playful soft shapes at the edges.",
                      ("#FFF6C7", "#9FE6E0", "#0FA3A3")),
    "monsoon_green": ("Fresh monsoon greenery with soft raindrops on leaves at the edges, calm green tones.",
                      ("#E4F6EA", "#9ED3B0", "#1C7550")),
}


class ImageUnavailable(Exception):
    pass


# --- Allowance ----------------------------------------------------------------------

def _counted(user):
    return ImageJob.objects.filter(user=user).exclude(status="failed")


def quota(user):
    """Monthly allowance first, then bought credits. Warn at 80% of the allowance."""
    allowance = ALLOWANCE.get(tier(user), 0)
    month_start = timezone.localtime().replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    used = _counted(user).filter(paid_with="allowance", created_at__gte=month_start).count()
    bought = user.image_credits.aggregate(n=Sum("images"))["n"] or 0
    credits_left = max(0, bought - _counted(user).filter(paid_with="credit").count())
    left = max(0, allowance - used) + credits_left
    return {"allowance": allowance, "used": used, "credits": credits_left, "left": left,
            "warn": bool(allowance) and used >= allowance * 0.8 and left > 0}


# --- Providers ------------------------------------------------------------------------

def _post_json(url, body, headers):
    req = urllib.request.Request(url, data=json.dumps(body).encode(), headers={"Content-Type": "application/json", **headers})
    with urllib.request.urlopen(req, timeout=90) as resp:  # noqa: S310 - fixed provider URLs
        return json.loads(resp.read())


def _gemini(prompt):
    if not settings.GEMINI_API_KEY:
        raise ImageUnavailable("GEMINI_API_KEY is not set")
    model = settings.IMAGE_MODEL or "gemini-2.5-flash-image"
    data = _post_json(
        f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
        {"contents": [{"parts": [{"text": prompt}]}],
         "generationConfig": {"responseModalities": ["IMAGE"], "imageConfig": {"aspectRatio": "4:5"}}},
        {"x-goog-api-key": settings.GEMINI_API_KEY})
    for part in data["candidates"][0]["content"]["parts"]:
        inline = part.get("inlineData") or part.get("inline_data")
        if inline:
            return base64.b64decode(inline["data"]), "png"
    raise ImageUnavailable("no image in the reply")


def _openai(prompt):
    if not settings.OPENAI_API_KEY:
        raise ImageUnavailable("OPENAI_API_KEY is not set")
    data = _post_json(
        "https://api.openai.com/v1/images/generations",
        {"model": settings.IMAGE_MODEL or "gpt-image-1.5", "prompt": prompt, "size": "1024x1536", "quality": "medium", "n": 1},
        {"Authorization": f"Bearer {settings.OPENAI_API_KEY}"})
    return base64.b64decode(data["data"][0]["b64_json"]), "png"


def mock_svg(style, variant):
    """A calm drawn pattern in the style's colours, so posters can be tried with no AI cost."""
    top, bottom, accent = STYLES[style][1]
    spots = [(140, 160), (930, 220), (120, 1180), (960, 1200), (540, 90), (540, 1290)]
    rings = "".join(
        f'<circle cx="{x}" cy="{y}" r="{60 + ((i + variant) % 4) * 45}" fill="{accent}" opacity="{0.10 + 0.05 * ((i + variant) % 3)}"/>'
        for i, (x, y) in enumerate(spots))
    glow = f'<circle cx="{300 + variant * 120}" cy="{420 + variant * 90}" r="420" fill="url(#g)" opacity="0.35"/>'
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350">'
           f'<defs><linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{top}"/>'
           f'<stop offset="1" stop-color="{bottom}"/></linearGradient>'
           f'<radialGradient id="g"><stop offset="0" stop-color="{accent}"/><stop offset="1" stop-color="{accent}" stop-opacity="0"/></radialGradient></defs>'
           f'<rect width="1080" height="1350" fill="url(#b)"/>{glow}{rings}</svg>')
    return svg.encode(), "svg"


def _generate(style):
    prompt = f"{STYLES[style][0]} {COMMON}"
    provider = settings.IMAGE_PROVIDER
    if provider == "gemini":
        return _gemini(prompt)
    if provider == "openai":
        return _openai(prompt)
    return None


# --- Jobs -------------------------------------------------------------------------------

def start(user, style):
    """Creates the job and charges one image. The picture is made by `make(job)` (a background task)."""
    q = quota(user)
    allowance_left = q["allowance"] - q["used"]
    paid_with = "allowance" if allowance_left > 0 else "credit"
    variant = _counted(user).filter(style=style).count() % VARIANTS + 1
    return ImageJob.objects.create(user=user, style=style, variant=variant, paid_with=paid_with)


def make(job):
    provider = settings.IMAGE_PROVIDER
    cached = ImageJob.objects.filter(style=job.style, variant=job.variant, status="done", provider=provider).exclude(file="").first()
    try:
        if cached:
            job.file.name = cached.file.name
            job.cached = True
        else:
            out = _generate(job.style)
            data, ext = out if out else mock_svg(job.style, job.variant)
            job.file.save(f"{job.style}-{job.variant}-{provider}.{ext}", ContentFile(data), save=False)
            if out:
                job.cost_inr = Decimal(str(settings.IMAGE_COST_INR))
        job.provider = provider
        job.status = "done"
    except Exception as exc:  # noqa: BLE001 - a failed image is not charged
        log.exception("image job %s failed", job.pk)
        job.status = "failed"
        job.error = str(exc)[:200]
    job.save()
    return job


def job_row(job):
    return {"id": job.pk, "style": job.style, "status": job.status, "url": job.file.url if job.status == "done" and job.file else ""}
