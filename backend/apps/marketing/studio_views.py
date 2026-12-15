"""AI Studio endpoints (the work itself is in apps/marketing/studio.py).

    GET  /api/studio                 is AI on, what a video costs, the owner's AI creatives left
    POST /api/studio/posters         {ad?, product, headline, offer, cta, language, count 1-3, look?, occasion?, photo_id?}
                                     (+ multipart "photo") -> {"jobs": [...]}
    POST /api/studio/video           {ad?, product, occasion?, photo_ids?} (+ multipart "photos") -> {"job": {...}}
    GET  /api/studio/jobs/<id>       one job; the phone asks every few seconds until it is done
"""
from django.conf import settings
from django.shortcuts import get_object_or_404
from rest_framework.decorators import api_view
from rest_framework.response import Response

from apps.billing import allowance
from apps.core.api import AppError

from . import studio
from .models import AdCampaign, StudioJob


def _plan(user):
    from apps.growth.views import require_plan
    return require_plan(user)


def _t(raw, n):
    return " ".join(str(raw or "").split())[:n]


def _ad(user, raw):
    if raw in (None, "", "null"):
        return None
    return get_object_or_404(AdCampaign, pk=int(raw), user=user)


def _ids(raw):
    if isinstance(raw, list):
        vals = raw
    else:
        vals = str(raw or "").split(",")
    return [int(v) for v in vals if str(v).strip().isdigit()][:3]


@api_view(["GET"])
def status(request):
    return Response({"ai": studio.on(), "video": studio.video_on(), "video_units": settings.STUDIO_VIDEO_CREATIVES,
                     "video_seconds": settings.STUDIO_VIDEO_SECONDS, "videos": allowance.videos(request.user), "usage": allowance.usage_json(request.user)})


@api_view(["POST"])
def posters(request):
    _plan(request.user)
    d = request.data
    ad = _ad(request.user, d.get("ad"))
    headline = _t(d.get("headline") or (ad.poster_headline if ad else ""), 60)
    if not headline:
        raise AppError("headline_required", "Write the headline for the poster.")
    spec = {
        "product": _t(d.get("product") or (ad.product if ad else ""), 80), "headline": headline,
        "offer": _t(d.get("offer") if "offer" in d else (ad.offer if ad else ""), 60),
        "cta": _t(d.get("cta") or (ad.poster_cta if ad else ""), 40), "lang": str(d.get("language") or "en")[:2],
        "occasion": _t(d.get("occasion"), 60), "look": int(d.get("look") or 0) % 3,
        "theme": d.get("theme") if d.get("theme") in studio.THEMES else "", "photo_ids": _ids(d.get("photo_ids") or d.get("photo_id")),
        "no_photo": str(d.get("no_photo")) in ("1", "true"), "chosen": str(d.get("chosen")) in ("1", "true"),
    }
    count = max(1, min(3, int(d.get("count") or 1)))
    jobs = studio.start(request.user, "poster", spec, ad=ad, uploads=request.FILES.getlist("photo")[:1], count=count)
    return Response({"jobs": [studio.job_row(j) for j in jobs], "usage": allowance.usage_json(request.user)}, status=201)


@api_view(["POST"])
def video(request):
    _plan(request.user)
    d = request.data
    ad = _ad(request.user, d.get("ad"))
    spec = {"product": _t(d.get("product") or (ad.product if ad else ""), 80), "occasion": _t(d.get("occasion"), 60),
            "photo_ids": _ids(d.get("photo_ids")), "lang": str(d.get("language") or "en")[:2]}
    job = studio.start(request.user, "video", spec, ad=ad, uploads=request.FILES.getlist("photos")[:3])[0]
    return Response({"job": studio.job_row(job), "usage": allowance.usage_json(request.user)}, status=201)


@api_view(["GET"])
def job_detail(request, pk):
    return Response(studio.job_row(get_object_or_404(StudioJob, pk=pk, user=request.user)))
