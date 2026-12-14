"""Growth Pilot v2 API: describe the business, AI ads, leads, tracked WhatsApp links and the enquiry page.

    POST   /api/describe                    one-line onboarding (fills the business profile)
    POST   /api/ads/preview                 no login: the first ad from the one line, before the phone number
    GET    /api/dashboard                   home numbers
    GET    /api/ads   POST /api/ads         list / build a new AI ad {line?, product?, offer?, objective?}
    GET    PATCH DELETE /api/ads/<id>
    POST   /api/ads/<id>/launch             guided launch: what to paste in Meta, and the ad's WhatsApp link
    POST   /api/ads/<id>/status             {status: launched|ended|draft, spent?, messages?}
    GET    /api/results/week?start=         the week's results and what to do next (apps/marketing/results.py)
    GET    /api/leads  POST /api/leads      ?status= &source= &q=   / add a lead
    PATCH  DELETE /api/leads/<id>
    GET    /api/links  POST /api/links      tracked WhatsApp links {label, channel, text?, ad?}
    GET    PATCH /api/page                  the owner's enquiry page
    GET    /api/p/<slug>   POST /api/p/<slug>/enquiry    the public page and its form (no login)
    GET    /w/<code>                        public: counts the click, opens the owner's WhatsApp
"""
import datetime
import re
from urllib.parse import quote

from django.core.cache import cache
from django.db import transaction
from django.db.models import Count, F, Q, Sum
from django.http import Http404, HttpResponseRedirect
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.text import slugify
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from apps.core.api import AppError
from apps.core.i18n import tr
from apps.core.models import track

from . import ai, meta, results
from .models import AdCampaign, EnquiryPage, Lead, LinkClick, TrackedLink

PHONE_RE = re.compile(r"^[6-9]\d{9}$")


def _plan(user):
    from apps.growth.views import require_plan
    return require_plan(user)


def _member(user):
    """After the trial or plan ends the owner keeps their leads, results, page and ads (apps/billing/allowance.py)."""
    from apps.growth.views import require_member
    return require_member(user)


def _phone(raw, required=False):
    digits = re.sub(r"\D", "", str(raw or ""))
    if len(digits) == 12 and digits.startswith("91"):
        digits = digits[2:]
    if not digits and not required:
        return ""
    if not PHONE_RE.match(digits):
        raise AppError("invalid_phone", "Enter a valid 10-digit mobile number.")
    return digits


def _date(raw):
    if raw in (None, ""):
        return None
    try:
        return datetime.date.fromisoformat(str(raw)[:10])
    except ValueError:
        raise AppError("bad_date", "Pick a valid date.") from None


def _int(raw, lo, hi, code, message):
    if raw in (None, ""):
        return None
    try:
        v = int(str(raw).replace(",", "").strip())
    except ValueError:
        raise AppError(code, message) from None
    if not lo <= v <= hi:
        raise AppError(code, message)
    return v


def _text(raw, n):
    return str(raw or "").strip()[:n]


def _rate(key, limit, seconds):
    n = cache.get(key, 0)
    if n >= limit:
        raise AppError("too_many", "Too many tries. Please try again later.", status_code=429)
    cache.set(key, n + 1, seconds)


def owner_whatsapp(user):
    biz = getattr(user, "business", None)
    return (getattr(biz, "contact_phone", "") or "") or user.phone


def wa_url(phone, text=""):
    return f"https://wa.me/91{phone}" + (f"?text={quote(text)}" if text else "")


def site_url(request, path):
    from django.conf import settings
    base = (getattr(settings, "SITE_URL", "") or "").rstrip("/")
    return f"{base}{path}" if base else request.build_absolute_uri(path)


# --- Describe your business ------------------------------------------------------------------

@api_view(["POST"])
def describe(request):
    """One screen instead of the interview: a line about the business, its category, products, city and WhatsApp."""
    from apps.accounts.serializers import me_payload
    from apps.growth.models import Segment
    from apps.growth.views import get_business
    user = request.user
    line = _text(request.data.get("line"), 300)
    if len(line) < 8:
        raise AppError("line_required", "Tell us in one line what you sell, for example: I sell silk sarees in Karur.")
    biz = get_business(user)
    seg = Segment.objects.filter(slug=request.data.get("category")).first()
    if seg is None:
        raise AppError("category_required", "Pick your business type.")
    own = _text(request.data.get("business_type"), 80)
    if seg.slug == "other" and len(own) < 3:
        raise AppError("business_type_required", "Type what kind of business it is, for example: Pet shop.")
    biz.segment = seg
    biz.business_type = own if seg.slug == "other" else ""
    biz.notes = line
    biz.shop_name = _text(request.data.get("shop_name"), 120) or biz.shop_name
    biz.products = _text(request.data.get("products"), 200) or biz.products
    biz.city = _text(request.data.get("city"), 80) or biz.city
    biz.customers = _text(request.data.get("customers"), 200) or biz.customers
    wa = _phone(request.data.get("whatsapp"))
    biz.contact_phone = wa or biz.contact_phone or user.phone
    insta = _text(request.data.get("instagram"), 40).lstrip("@")
    if insta:
        if not re.fullmatch(r"[A-Za-z0-9._]{1,30}", insta):
            raise AppError("bad_handle", "Type your Instagram name, like @meenaboutique.")
        biz.instagram_handle = insta
    first = biz.interview_completed_at is None
    biz.interview_completed_at = biz.interview_completed_at or timezone.now()
    biz.save()
    lang = request.data.get("language")
    if lang in ("en", "ta", "hi") and user.language != lang:
        user.language = lang
        user.save(update_fields=["language"])
    if first:
        track("described", user, category=seg.slug)
    return Response({"me": me_payload(user)})


# --- Ads -----------------------------------------------------------------------------------

def _ads_manager_url(ad):
    from . import meta
    conn, cid = getattr(ad.user, "meta", None), (ad.meta_ids or {}).get("campaign_id")
    return meta.ads_manager_url(conn, cid) if conn and conn.ad_account_id and cid else ""


def ad_payload(ad):
    link = ad.links.first()
    return {
        "id": ad.id, "line": ad.line, "product": ad.product, "objective": ad.objective, "language": ad.language,
        "headline": ad.headline, "primary_text": ad.primary_text, "poster_headline": ad.poster_headline,
        "poster_cta": ad.poster_cta, "offer": ad.offer, "whatsapp_text": ad.whatsapp_text,
        "location": ad.location, "radius_km": ad.radius_km, "age_min": ad.age_min, "age_max": ad.age_max,
        "gender": ad.gender, "interests": ad.interests, "platforms": ad.platforms,
        "daily_budget": ad.daily_budget, "days": ad.days, "total_budget": ad.total_budget,
        "start_date": ad.start_date, "status": ad.status, "launch_mode": ad.launch_mode, "launched_at": ad.launched_at,
        "spent": ad.spent, "messages": ad.messages, "leads": ad.leads.count(), "reach": ad.reach, "impressions": ad.impressions,
        "meta_status": ad.meta_status, "review_note": ad.review_note, "synced_at": ad.synced_at,
        "on_meta": bool((ad.meta_ids or {}).get("campaign_id")),
        "insights": ad.insights or None,
        "ads_manager_url": _ads_manager_url(ad),
        "creatives": [{"id": c.id, "kind": c.kind, "url": c.file.url, "chosen": c.chosen} for c in ad.creatives.all()],
        "link": {"code": link.code, "clicks": link.clicks} if link else None,
        "created_at": ad.created_at,
    }


def _preview_words(d, lang):
    """Template words for a guest's first ad (no login, so no AI cost): same builder as a real ad."""
    from types import SimpleNamespace
    from apps.growth.models import Segment
    line = _text(d.get("line"), 300)
    if len(line) < 8:
        raise AppError("line_required", "Tell us in one line what you sell, for example: I sell silk sarees in Karur.")
    seg = Segment.objects.filter(slug=d.get("category")).first()
    if seg is None:
        raise AppError("category_required", "Pick your business type.")
    own = _text(d.get("business_type"), 80)
    if seg.slug == "other" and len(own) < 3:
        raise AppError("business_type_required", "Type what kind of business it is, for example: Pet shop.")
    biz = SimpleNamespace(shop_name=_text(d.get("shop_name"), 120), city=_text(d.get("city"), 80),
                          segment=SimpleNamespace(slug=seg.slug))
    product = _text(d.get("product"), 120) or next((x.strip() for x in _text(d.get("products"), 200).split(",") if x.strip()), "")
    offer = _text(d.get("offer"), 60)
    # The AI writes the guest's first ad too (one small text call, rate-limited per IP); the template if it is off.
    details = [("Business type", own if seg.slug == "other" else seg.name), ("Business name", biz.shop_name), ("City", biz.city),
               ("Products", _text(d.get("products"), 200)), ("Customers", _text(d.get("customers"), 200)), ("Owner's own words", line)]
    context = "\n".join(f"{k}: {v}" for k, v in details if v)
    words = ai.build_ad(None, line, product, offer, lang, biz=biz, context=context)
    return {**words, "line": line, "product": product, "offer": offer, "location": biz.city, "radius_km": 10,
            "daily_budget": ai.DEFAULT_BUDGET, "days": ai.DEFAULT_DAYS, "total_budget": ai.DEFAULT_BUDGET * ai.DEFAULT_DAYS,
            "platforms": ["facebook", "instagram"], "language": lang}


@api_view(["POST"])
@permission_classes([AllowAny])
def ad_preview(request):
    """The first ad for someone who has not signed up yet: built from what they typed or said, nothing saved."""
    ip = request.META.get("HTTP_X_FORWARDED_FOR", request.META.get("REMOTE_ADDR", "")).split(",")[0].strip()
    _rate(f"adpreview:{ip}", 30, 3600)
    lang = request.data.get("language") if request.data.get("language") in ("en", "ta", "hi") else "en"
    track("ad_previewed", None)
    return Response(_preview_words(request.data, lang))


def _clean_words(w):
    """Words the owner already saw in the guest preview: kept as they were, within the usual limits."""
    if not isinstance(w, dict):
        return None
    out = {k: _text(w.get(k), n) for k, n in (("headline", 80), ("primary_text", 600), ("poster_headline", 40),
                                               ("poster_cta", 40), ("whatsapp_text", 200))}
    if not all(out.values()):
        return None
    out["interests"] = [i for i in (w.get("interests") or []) if i in ai.INTERESTS][:6]
    try:
        lo, hi = int(w.get("age_min")), int(w.get("age_max"))
    except (TypeError, ValueError):
        lo, hi = 18, 45
    out["age_min"], out["age_max"] = (lo, hi) if 18 <= lo < hi <= 65 else (18, 45)
    out["gender"] = w.get("gender") if w.get("gender") in dict(AdCampaign.GENDERS) else "all"
    return out


@api_view(["GET", "POST"])
def ads(request):
    user = request.user
    if request.method == "GET":
        _member(user)
        return Response({"ads": [ad_payload(a) for a in user.ad_campaigns.all()[:50]], "interests": ai.INTERESTS})
    # The first ad is free right after describing the business: the owner sees what the app does before paying.
    from apps.growth.views import require_interview
    biz = require_interview(user)
    from apps.billing import allowance
    from apps.billing.access import has_plan
    if not has_plan(user) and (user.ad_campaigns.exists() or user.entitlements.exists()):
        raise AppError("plan_required", "Choose a plan to make more ads.", status_code=402)
    allowance.check(user, "ad")
    from apps.coach import limits
    if has_plan(user):
        q = limits.quota(user, "ad")  # a daily safety limit on top of the monthly allowance
        if q["left"] <= 0:
            raise AppError("limit_reached", "You have made today's ads. More tomorrow.", status_code=429, quota=q)
    line = _text(request.data.get("line"), 300) or biz.notes[:300]
    product = _text(request.data.get("product"), 120) or ai.first_product(biz)
    offer = _text(request.data.get("offer"), 60)
    objective = request.data.get("objective") if request.data.get("objective") in dict(AdCampaign.OBJECTIVES) else "messages"
    lang = request.data.get("language") if request.data.get("language") in ("en", "ta", "hi") else user.language
    # After sign-up the ad the guest already saw is kept; otherwise the AI builds a new one.
    ad = create_ad(user, biz, line, product, offer, objective, lang, _clean_words(request.data.get("words")))
    return Response(ad_payload(ad), status=201)


def create_ad(user, biz, line, product, offer="", objective="messages", lang="en", words=None):
    """Builds and saves one AI ad (the words, audience and budget) and counts it against the plan's AI ads.
    Used by "Make an ad" and by the Meta Ads Connector (apps/marketing/connector.py)."""
    from apps.billing import allowance
    words = words or ai.build_ad(user, line, product, offer, lang)
    ad = AdCampaign.objects.create(
        user=user, line=line, product=product, offer=offer, objective=objective, language=lang or "en",
        headline=words["headline"], primary_text=words["primary_text"], poster_headline=words["poster_headline"],
        poster_cta=words["poster_cta"], whatsapp_text=words["whatsapp_text"], interests=words["interests"],
        age_min=words["age_min"], age_max=words["age_max"], gender=words["gender"], location=biz.city,
        platforms=["facebook", "instagram"], daily_budget=ai.DEFAULT_BUDGET, days=ai.DEFAULT_DAYS,
        start_date=timezone.localdate() + datetime.timedelta(days=1),
    )
    allowance.spend(user, "ad", "ad", ref=f"ad:{ad.id}")
    track("ad_built", user, objective=objective)
    return ad


AD_TEXT = {"headline": 80, "primary_text": 600, "poster_headline": 40, "poster_cta": 40, "offer": 60, "whatsapp_text": 200, "location": 80}


@api_view(["GET", "PATCH", "DELETE"])
def ad_detail(request, pk):
    _member(request.user)
    ad = get_object_or_404(AdCampaign, pk=pk, user=request.user)
    if request.method == "DELETE":
        ad.delete()
        return Response({"deleted": True})
    if request.method == "PATCH":
        d = request.data
        for k, n in AD_TEXT.items():
            if k in d:
                v = _text(d[k], n)
                if not v and k in ("headline", "primary_text", "poster_headline", "whatsapp_text"):
                    raise AppError("text_required", "This cannot be empty.")
                setattr(ad, k, v)
        if "objective" in d and d["objective"] in dict(AdCampaign.OBJECTIVES):
            ad.objective = d["objective"]
        if "gender" in d and d["gender"] in dict(AdCampaign.GENDERS):
            ad.gender = d["gender"]
        if "interests" in d:
            ad.interests = [i for i in d["interests"] or [] if i in ai.INTERESTS][:6]
        if "platforms" in d:
            plats = [p for p in d["platforms"] or [] if p in ("facebook", "instagram")]
            if not plats:
                raise AppError("platform_required", "Pick Facebook, Instagram or both.")
            ad.platforms = plats
        age_min = _int(d.get("age_min"), 18, 65, "bad_age", "Ages go from 18 to 65.") if "age_min" in d else ad.age_min
        age_max = _int(d.get("age_max"), 18, 65, "bad_age", "Ages go from 18 to 65.") if "age_max" in d else ad.age_max
        if age_min is None or age_max is None or age_min >= age_max:
            raise AppError("bad_age", "The youngest age must be below the oldest.")
        ad.age_min, ad.age_max = age_min, age_max
        if "radius_km" in d:
            ad.radius_km = _int(d["radius_km"], 1, 80, "bad_radius", "Pick 1 to 80 km.") or ad.radius_km
        if "daily_budget" in d:
            ad.daily_budget = _int(d["daily_budget"], 100, 100000, "bad_budget", "Pick a daily budget from ₹100.") or ad.daily_budget
        if "days" in d:
            ad.days = _int(d["days"], 1, 60, "bad_days", "Pick 1 to 60 days.") or ad.days
        if "start_date" in d:
            ad.start_date = _date(d["start_date"])
        ad.save()
    return Response(ad_payload(ad))


def ad_link(ad):
    link = ad.links.first()
    if link is None:
        link = TrackedLink.objects.create(user=ad.user, ad=ad, label=ad.headline[:80], channel="ad", text=ad.whatsapp_text)
    return link


@api_view(["POST"])
def ad_launch(request, pk):
    """Everything the owner pastes into Meta (guided launch), and the ad's own tracked WhatsApp link."""
    _plan(request.user)
    ad = get_object_or_404(AdCampaign, pk=pk, user=request.user)
    result = meta.launcher().launch(ad)
    link = ad_link(ad)
    ad.launch_mode = result["mode"]
    ad.save(update_fields=["launch_mode"])
    track("ad_launch_opened", request.user, mode=result["mode"])
    return Response({**result, "ad": ad_payload(ad), "whatsapp_number": owner_whatsapp(request.user),
                     "link_url": site_url(request, f"/w/{link.code}")})


@api_view(["POST"])
def ad_status(request, pk):
    _member(request.user)
    ad = get_object_or_404(AdCampaign, pk=pk, user=request.user)
    status = request.data.get("status")
    if status is not None:
        if status not in dict(AdCampaign.STATUS):
            raise AppError("bad_status", "Unknown status.")
        if status == "launched" and ad.status != "launched":
            ad.launched_at = timezone.now()
            track("ad_live", request.user, mode=ad.launch_mode)
        ad.status = status
    if "spent" in request.data:
        ad.spent = _int(request.data.get("spent"), 0, 10_000_000, "bad_number", "Type a number.")
    if "messages" in request.data:
        ad.messages = _int(request.data.get("messages"), 0, 1_000_000, "bad_number", "Type a number.")
    ad.save()
    if "spent" in request.data or "messages" in request.data:
        results.record(ad)
    return Response(ad_payload(ad))


# --- Leads -----------------------------------------------------------------------------------

def lead_payload(lead):
    return {"id": lead.id, "name": lead.name, "phone": lead.phone, "need": lead.need, "source": lead.source,
            "status": lead.status, "follow_up_on": lead.follow_up_on, "value": lead.value, "note": lead.note,
            "ad": lead.ad_id, "created_at": lead.created_at, "updated_at": lead.updated_at}


def _lead_fields(lead, d, creating=False):
    if creating or "name" in d:
        name = _text(d.get("name"), 80)
        if len(name) < 1:
            raise AppError("name_required", "Type the customer's name.")
        lead.name = name
    if "phone" in d:
        lead.phone = _phone(d.get("phone"))
    if "need" in d:
        lead.need = _text(d.get("need"), 300)
    if "note" in d:
        lead.note = _text(d.get("note"), 2000)
    if "source" in d:
        if d["source"] not in dict(Lead.SOURCES):
            raise AppError("bad_source", "Pick where the customer came from.")
        lead.source = d["source"]
    if "status" in d:
        if d["status"] not in dict(Lead.STATUS):
            raise AppError("bad_status", "Unknown status.")
        lead.status = d["status"]
    if "follow_up_on" in d:
        lead.follow_up_on = _date(d.get("follow_up_on"))
    if "value" in d:
        lead.value = _int(d.get("value"), 0, 10_000_000, "bad_value", "Type the order value in rupees.")
    if "ad" in d:
        lead.ad = AdCampaign.objects.filter(pk=d.get("ad"), user=lead.user).first() if d.get("ad") else None


def lead_counts(user):
    qs = user.leads.all()
    today = timezone.localdate()
    counts = {s: 0 for s, _ in Lead.STATUS}
    for row in qs.values("status").order_by().annotate(n=Count("id")):
        counts[row["status"]] = row["n"]
    return {
        "total": qs.count(), "by_status": counts,
        "due": qs.filter(follow_up_on__lte=today, status__in=["new", "contacted", "followup"]).count(),
    }


@api_view(["GET", "POST"])
def leads(request):
    user = request.user
    _member(user)
    if request.method == "POST":
        lead = Lead(user=user)
        _lead_fields(lead, request.data, creating=True)
        if lead.status in ("new", "contacted") and lead.follow_up_on is None:
            lead.follow_up_on = timezone.localdate() + datetime.timedelta(days=1)
        if lead.status == "converted":
            lead.converted_at = timezone.now()
        lead.save()
        track("lead_added", user, source=lead.source)
        return Response(lead_payload(lead), status=201)
    qs = user.leads.select_related(None)
    status, source, q = request.GET.get("status"), request.GET.get("source"), (request.GET.get("q") or "").strip()
    if status == "due":
        qs = qs.filter(follow_up_on__lte=timezone.localdate(), status__in=["new", "contacted", "followup"])
    elif status in dict(Lead.STATUS):
        qs = qs.filter(status=status)
    if source in dict(Lead.SOURCES):
        qs = qs.filter(source=source)
    if q:
        qs = qs.filter(Q(name__icontains=q) | Q(phone__icontains=q) | Q(need__icontains=q))
    return Response({"leads": [lead_payload(x) for x in qs[:200]], "counts": lead_counts(user)})


@api_view(["PATCH", "DELETE"])
def lead_detail(request, pk):
    _member(request.user)
    lead = get_object_or_404(Lead, pk=pk, user=request.user)
    if request.method == "DELETE":
        lead.delete()
        return Response({"deleted": True})
    before = lead.status
    _lead_fields(lead, request.data)
    if lead.status in ("converted", "closed"):
        lead.follow_up_on = None if "follow_up_on" not in request.data else lead.follow_up_on
    if before != lead.status:
        lead.converted_at = timezone.now() if lead.status == "converted" else None
    lead.save()
    if before != lead.status and lead.status == "converted":
        track("lead_converted", request.user, source=lead.source)
    return Response(lead_payload(lead))


# --- Tracked WhatsApp links ----------------------------------------------------------------------

def link_payload(request, link):
    return {"id": link.id, "code": link.code, "label": link.label, "channel": link.channel, "text": link.text,
            "ad": link.ad_id, "clicks": link.clicks, "url": site_url(request, f"/w/{link.code}"), "created_at": link.created_at}


@api_view(["GET", "POST"])
def links(request):
    user = request.user
    _member(user)
    if request.method == "POST":
        label = _text(request.data.get("label"), 80)
        if not label:
            raise AppError("label_required", "Give the link a name, for example: Instagram bio.")
        channel = request.data.get("channel") if request.data.get("channel") in dict(TrackedLink.CHANNELS) else "other"
        if user.tracked_links.count() >= 200:
            raise AppError("too_many_links", "You have 200 links. Delete some first.")
        link = TrackedLink.objects.create(user=user, label=label, channel=channel, text=_text(request.data.get("text"), 200))
        track("link_made", user, channel=channel)
        return Response(link_payload(request, link), status=201)
    return Response({"links": [link_payload(request, x) for x in user.tracked_links.all()[:200]]})


def go(request, code):
    """Public short link: count the click, then open the owner's WhatsApp chat with the link's message."""
    link = TrackedLink.objects.select_related("user", "user__business").filter(code=code).first()
    if link is None:
        raise Http404("Link not found")
    TrackedLink.objects.filter(pk=link.pk).update(clicks=F("clicks") + 1)
    LinkClick.objects.create(link=link)
    return HttpResponseRedirect(wa_url(owner_whatsapp(link.user), link.text))


# --- Enquiry page -----------------------------------------------------------------------------

def _new_slug(user):
    biz = getattr(user, "business", None)
    base = slugify(getattr(biz, "shop_name", "") or "")[:30].strip("-") or "shop"
    slug = base
    while EnquiryPage.objects.filter(slug=slug).exists():
        slug = f"{base}-{ai_suffix()}"
    return slug


def ai_suffix():
    from .models import new_code
    return new_code(4)


def get_page(user):
    page = getattr(user, "enquiry_page", None)
    if page is None:
        page = EnquiryPage.objects.create(user=user, slug=_new_slug(user))
    return page


def page_owner_payload(request, page):
    return {"slug": page.slug, "enabled": page.enabled, "headline": page.headline, "about": page.about,
            "offer": page.offer, "views": page.views, "url": site_url(request, f"/p/{page.slug}"),
            "leads": page.user.leads.filter(source="page").count()}


@api_view(["GET", "PATCH"])
def page(request):
    user = request.user
    _member(user)
    p = get_page(user)
    if request.method == "PATCH":
        d = request.data
        for k, n in (("headline", 80), ("about", 400), ("offer", 80)):
            if k in d:
                setattr(p, k, _text(d[k], n))
        if "enabled" in d:
            p.enabled = bool(d["enabled"])
        if "slug" in d:
            slug = slugify(_text(d["slug"], 40))[:40].strip("-")
            if len(slug) < 3:
                raise AppError("bad_slug", "Use at least 3 letters or numbers.")
            if EnquiryPage.objects.filter(slug=slug).exclude(pk=p.pk).exists():
                raise AppError("slug_taken", "That page name is taken. Try another.")
            p.slug = slug
        p.save()
    return Response(page_owner_payload(request, p))


def _public_page(slug):
    p = EnquiryPage.objects.select_related("user", "user__business", "user__business__segment").filter(slug=slug, enabled=True).first()
    if p is None or not p.user.is_active:
        raise AppError("not_found", "This page is not available.", status_code=404)
    return p


@api_view(["GET"])
@permission_classes([AllowAny])
def public_page(request, slug):
    p = _public_page(slug)
    biz = getattr(p.user, "business", None)
    EnquiryPage.objects.filter(pk=p.pk).update(views=F("views") + 1)
    shop = getattr(biz, "shop_name", "") or p.user.first_name
    products = [x.strip() for x in str(getattr(biz, "products", "") or "").split(",") if x.strip()][:8]
    return Response({
        "slug": p.slug, "shop": shop, "headline": p.headline, "about": p.about or getattr(biz, "notes", ""),
        "offer": p.offer, "city": getattr(biz, "city", ""), "products": products,
        "category": tr(biz.segment, "name") if biz and biz.segment else None,
        "logo": biz.brand_logo.url if biz and biz.brand_logo else "", "tagline": getattr(biz, "brand_tagline", ""),
        "colors": {"primary": getattr(biz, "brand_primary", ""), "secondary": getattr(biz, "brand_secondary", "")},
        "instagram": getattr(biz, "instagram_handle", ""),
        "whatsapp_url": wa_url(owner_whatsapp(p.user), f"Hi {shop}! I saw your page."),
        "language": p.user.language,
    })


@api_view(["POST"])
@permission_classes([AllowAny])
def public_enquiry(request, slug):
    p = _public_page(slug)
    if request.data.get("website"):  # a field people do not see: only bots fill it
        return Response({"ok": True}, status=201)
    ip = request.META.get("HTTP_X_FORWARDED_FOR", request.META.get("REMOTE_ADDR", "")).split(",")[0].strip()
    _rate(f"enquiry:{slug}:{ip}", 5, 3600)
    name = _text(request.data.get("name"), 80)
    if len(name) < 2:
        raise AppError("name_required", "Please tell us your name.")
    phone = _phone(request.data.get("phone"), required=True)
    need = _text(request.data.get("need"), 300)
    with transaction.atomic():
        lead = Lead.objects.create(user=p.user, name=name, phone=phone, need=need, source="page", status="new",
                                   follow_up_on=timezone.localdate())
    track("lead_from_page", p.user)
    try:
        from apps.learning.push import send
        send(p.user, "New enquiry", f"{name}: {need or 'wants to talk to you'}"[:140], "/app/leads")
    except Exception:  # noqa: BLE001 - the lead is saved; the phone ping is a bonus
        pass
    return Response({"ok": True, "id": lead.id}, status=201)


# --- Home -------------------------------------------------------------------------------------

@api_view(["GET"])
def dashboard(request):
    user = request.user
    _member(user)
    today = timezone.localdate()
    week_ago = timezone.now() - datetime.timedelta(days=7)
    month_start = today.replace(day=1)
    bought = user.leads.filter(status="converted", updated_at__date__gte=month_start)
    page_obj = getattr(user, "enquiry_page", None)
    return Response({
        "leads": lead_counts(user),
        "leads_week": user.leads.filter(created_at__gte=week_ago).count(),
        "bought_month": bought.count(),
        "bought_value_month": bought.aggregate(v=Sum("value"))["v"] or 0,
        "clicks_week": LinkClick.objects.filter(link__user=user, at__gte=week_ago).count(),
        "ads_running": user.ad_campaigns.filter(status="launched").count(),
        "ads_total": user.ad_campaigns.count(),
        "page": {"slug": page_obj.slug, "views": page_obj.views} if page_obj else None,
    })


@api_view(["GET"])
def results_week(request):
    """One week's results (Monday to Sunday) and the next steps. ?start= any day of that week."""
    _member(request.user)
    return Response(results.week(request.user, _date(request.GET.get("start"))))
