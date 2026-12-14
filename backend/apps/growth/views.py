import re

from django.db import transaction
from django.utils import timezone
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from apps.billing.access import challenge_unlocked, has_plan, has_tier, trial_state
from apps.coach import llm
from apps.core.api import AppError
from apps.core.i18n import pick, tr
from apps.core.models import track
from apps.learning.models import Lesson, Week

from . import report, scoring
from .models import AREA_KEYS, Answer, Business, Option, Question, Segment

CHECKIN_EVERY_DAYS = 28  # monthly growth check-in


def get_business(user):
    biz, _ = Business.objects.get_or_create(user=user)
    return biz


def require_interview(user):
    biz = getattr(user, "business", None)
    if biz is None or not biz.interview_completed_at:
        raise AppError("interview_required", "Please finish the business interview first.", status_code=409)
    return biz


def require_member(user):
    """Paying, or had a plan or trial before: they keep their leads, results, page and running ads.
    Making new things (AI ads, creatives, launching) still needs `require_plan`."""
    from apps.billing.access import is_member
    biz = require_interview(user)
    if not is_member(user):
        raise AppError("plan_required", "Choose a plan to use this.", status_code=402)
    return biz


def _type_name(biz):
    """The business type to show: the owner's own words for Other."""
    if biz.segment and biz.segment.slug == "other" and biz.business_type:
        return biz.business_type
    return tr(biz.segment, "name") if biz.segment else None


def require_plan(user):
    """The app itself (daily tasks, lessons, coach, AI helpers, check-ins) is for owners with a paid plan."""
    biz = require_interview(user)
    if not has_plan(user):
        raise AppError("plan_required", "Choose a plan to use this.", status_code=402)
    return biz


def _question_payload(q):
    return {
        "key": q.key, "kind": q.kind, "text": tr(q, "text"), "hint": tr(q, "hint"),
        "allow_other_text": q.allow_other_text, "in_checkin": q.in_checkin,
        "options": [
            {"value": o.value, "label": tr(o, "label"), "reaction": tr(o, "reaction") if o.reaction_en else None,
             "is_open": o.is_open}
            for o in q.options.all()
        ],
    }


@api_view(["GET"])
def interview(request):
    biz = get_business(request.user)
    questions = Question.objects.filter(active=True).prefetch_related("options")
    answers = {a.question.key: {"values": a.values, "text": a.text}
               for a in biz.answers.select_related("question")}
    return Response({
        "questions": [_question_payload(q) for q in questions],
        "answers": answers,
        "followup": {"question": biz.followup_question, "answer": biz.notes},
        "completed": bool(biz.interview_completed_at),
    })


def _save_answer(user, biz, q, values, text):
    """Validates and stores one answer. Returns the reaction for the first chosen option, if any."""
    if not isinstance(values, list):
        values = [values]
    text = (text or "").strip()[:500]
    valid = {o.value: o for o in q.options.all()}
    if q.kind != "text":
        values = [v for v in values if v in valid and valid[v].is_open]
        if not values and not text:
            raise AppError("answer_required", "Please pick an answer.", question=q.key)
        if q.kind == "single":
            values = values[:1]
    elif not text:
        raise AppError("answer_required", "Please type an answer.", question=q.key)
    if "other" not in values and q.kind != "text":
        text = ""
    Answer.objects.update_or_create(business=biz, question=q, defaults={"values": values, "text": text})
    if q.key == "segment" and values:
        biz.segment = Segment.objects.filter(slug=values[0]).first()
        biz.save(update_fields=["segment"])
    if q.key == "shop" and text:
        biz.shop_name = text[:120]
        biz.save(update_fields=["shop_name"])
    if q.key == "language" and values and values[0] in ("en", "ta", "hi"):
        # The owner's language for the app and for everything AI writes.
        user.language = values[0]
        user.save(update_fields=["language"])
    if q.key == "goal" and values:
        from apps.learning.daily import set_goal_from_answer
        set_goal_from_answer(user, biz, values[0])
    for v in values:
        if valid[v].reaction_en:
            return tr(valid[v], "reaction")
    return None


@api_view(["GET"])
@permission_classes([AllowAny])
def onboarding_questions(request):
    """Public: onboarding runs before sign-up, so the questions load without an account."""
    questions = Question.objects.filter(active=True).prefetch_related("options")
    return Response({"questions": [_question_payload(q) for q in questions]})


@api_view(["POST"])
@permission_classes([AllowAny])
def onboarding_score(request):
    """Public: the Growth Score, area marks and lost-sales estimate from answers given before sign-up.
    Nothing is saved; after the OTP the same answers are stored and scored on the account."""
    data = request.data.get("answers") or {}
    if not isinstance(data, dict):
        raise AppError("bad_answers", "Answers must be an object.")
    questions = Question.objects.filter(active=True).prefetch_related("options")
    answer_map, first = {}, {}
    for q in questions:
        item = data.get(q.key)
        if not isinstance(item, dict):
            continue
        valid = {o.value for o in q.options.all()}
        values = [str(v) for v in (item.get("values") or []) if str(v) in valid][:20]
        if not values:
            continue
        first[q.key] = values[0]
        if q.is_scored:
            answer_map[q.id] = values
    if not answer_map:
        raise AppError("interview_incomplete", "A few questions are still unanswered.")
    overall, areas = scoring.compute_areas(answer_map)
    return Response({
        "score": {"overall": overall, "areas": areas, "label": scoring.score_label(overall)},
        "opportunity": report.opportunities(first, first.get("segment", ""), areas),
    })


@api_view(["POST"])
def save_answer(request):
    biz = get_business(request.user)
    q = Question.objects.filter(key=request.data.get("key"), active=True).prefetch_related("options").first()
    if q is None:
        raise AppError("unknown_question", "Unknown question.")
    reaction = _save_answer(request.user, biz, q, request.data.get("values") or [], request.data.get("text"))
    if q.order == 1 and not biz.interview_completed_at:
        track("interview_started", request.user)
    return Response({"saved": True, "reaction": reaction})


@api_view(["POST"])
def bulk_answers(request):
    """Saves all onboarding answers at once, right after sign-up."""
    biz = get_business(request.user)
    data = request.data.get("answers") or {}
    if not isinstance(data, dict):
        raise AppError("bad_answers", "Answers must be an object.")
    questions = {q.key: q for q in Question.objects.filter(active=True).prefetch_related("options")}
    with transaction.atomic():
        # Segment first so the rest of the profile attaches to it.
        for key in sorted(data, key=lambda k: 0 if k == "segment" else 1):
            q = questions.get(key)
            item = data[key] or {}
            if q is None or not isinstance(item, dict):
                continue
            _save_answer(request.user, biz, q, item.get("values") or [], item.get("text"))
    if not biz.interview_completed_at:
        track("interview_started", request.user, source="onboarding")
    missing = [k for k, q in questions.items() if q.kind != "text" and not biz.answers.filter(question=q).exists()]
    return Response({"saved": True, "missing": missing})


@api_view(["POST"])
def followup(request):
    """One LLM follow-up question about the owner's biggest challenge."""
    biz = get_business(request.user)
    if not biz.followup_question:
        biz.followup_question = llm.followup_question(request.user, request.user.language)[:300]
        biz.save(update_fields=["followup_question"])
    return Response({"question": biz.followup_question})


@api_view(["POST"])
def followup_answer(request):
    biz = get_business(request.user)
    biz.notes = (request.data.get("text") or "").strip()[:1000]
    biz.save(update_fields=["notes"])
    return Response({"saved": True})


def _labels(q_key, values, lang, text="", limit=200):
    """Option labels joined for the profile. Multi-select answers can be long, so cap at the column size."""
    opts = {o.value: o for o in Option.objects.filter(question__key=q_key, value__in=values)}
    labels = [pick(tr(opts[v], "label"), lang) for v in values if v in opts and v != "other"]
    if text:
        labels.append(text)
    joined = ", ".join(labels)
    return joined if len(joined) <= limit else joined[: limit - 1].rstrip(", ") + "…"


def fill_profile(biz, lang):
    answers = {a.question.key: a for a in biz.answers.select_related("question")}

    def lab(key, field):
        a = answers.get(key)
        limit = type(biz)._meta.get_field(field).max_length
        return _labels(key, a.values, lang, a.text, limit) if a else ""

    biz.products = biz.products or lab("products", "products")
    biz.customers = biz.customers or lab("customers", "customers")
    biz.channels = lab("channels", "channels") or biz.channels
    biz.posting_frequency = lab("posting", "posting_frequency") or biz.posting_frequency
    biz.goal = biz.goal or lab("challenge", "goal")
    biz.city = lab("city", "city") or biz.city
    biz.stage = lab("stage", "stage") or biz.stage
    biz.skill_level = lab("skill", "skill_level") or biz.skill_level
    biz.interests = lab("interests", "interests") or biz.interests
    shop = answers.get("shop")
    biz.shop_name = biz.shop_name or (shop.text[:120] if shop else "")


@api_view(["POST"])
def complete(request):
    user = request.user
    biz = get_business(user)
    required = Question.objects.filter(active=True).exclude(kind="text").values_list("id", flat=True)
    answered = set(biz.answers.values_list("question_id", flat=True))
    missing = [qid for qid in required if qid not in answered]
    if missing:
        raise AppError("interview_incomplete", "A few questions are still unanswered.", missing=len(missing))
    with transaction.atomic():
        fill_profile(biz, user.language)
        first = biz.interview_completed_at is None
        biz.interview_completed_at = biz.interview_completed_at or timezone.now()
        biz.save()
        snap = scoring.snapshot(biz, "interview") if first or not biz.scores.exists() else biz.scores.first()
    if first:
        track("interview_completed", user, score=snap.overall)
    return Response(results_payload(user))


def score_payload(biz):
    snaps = list(biz.scores.all()[:12])
    if not snaps:
        return None
    cur = snaps[0]
    prev = snaps[1] if len(snaps) > 1 else None
    return {
        "overall": cur.overall, "areas": cur.areas, "label": scoring.score_label(cur.overall),
        "created_at": cur.created_at,
        "previous": {"overall": prev.overall, "areas": prev.areas, "created_at": prev.created_at} if prev else None,
        "history": [{"overall": s.overall, "date": s.created_at.date()} for s in reversed(snaps)],
    }


def lesson_rows(user, segment):
    """Lessons with their day in the path. `lock` says why one is closed: "plan" or "day" (not reached yet)."""
    from apps.learning.models import LessonProgress
    from apps.learning.views import lesson_access, path_days
    done = {p.lesson_id: p for p in LessonProgress.objects.filter(user=user)}
    days = path_days(user, segment) if has_tier(user, "sprint") else []
    rows = []
    for les in Lesson.objects.filter(segment=segment, published=True).prefetch_related("days"):
        prog = done.get(les.id)
        state, day = lesson_access(user, les, days)
        rows.append({
            "slug": les.slug, "order": les.order, "title": tr(les, "title"), "summary": tr(les, "summary"),
            "minutes": les.minutes, "min_tier": les.min_tier, "week": les.week.number if les.week else None,
            "day": day, "locked": state != "open", "lock": None if state == "open" else state,
            "completed": bool(prog and prog.completed_at), "started": bool(prog),
        })
    return rows


def _filled(values, biz):
    from apps.learning.missions import fill_tr  # local: keeps the import order simple
    return fill_tr(values, biz)


def first_week(user, biz):
    """The first 7 days of the owner's own path (the free trial week)."""
    from apps.learning.daily import path_topics
    days, _ = path_topics(user, biz)
    return [{"day": d, "title": _filled(tr(t, "title"), biz)} for d, t in days[:7]]


def daily_goal_payload(user, biz):
    from apps.learning.daily import goal_payload  # local: daily.py imports this module
    return goal_payload(user, biz)


def gap_days(user, biz):
    """{dimension: (day, title)}: the first day in the owner's own plan that works on each dimension."""
    from apps.learning.daily import path_topics  # local: daily.py imports this module
    out = {}
    try:
        days, _ = path_topics(user, biz)
    except Exception:  # no plan yet (no goal): the actions show without day numbers
        return out
    for day, topic in days:
        if topic.area and topic.area not in out:
            out[topic.area] = {"day": day, "title": _filled(tr(topic, "title"), biz)}
    return out


def opportunity_payload(user, biz, areas):
    """The Revenue Opportunity Map, with each gap linked to the day in the plan that starts on it (spec 12, P2)."""
    opp = report.opportunity(biz, areas, user)
    days = gap_days(user, biz)
    for it in opp["items"]:
        it["day"] = days.get(it["key"])
    opp["priority_days"] = {k: days.get(k) for k in opp["priorities"]}
    return opp


def results_payload(user):
    biz = require_interview(user)
    score = score_payload(biz)
    areas = score["areas"] if score else {}
    focus = scoring.focus_items(biz, areas)
    ranked = sorted(AREA_KEYS, key=lambda a: areas.get(a, 0))
    seg = biz.segment
    return {
        "profile": {
            "name": user.first_name, "segment": _type_name(biz), "city": biz.city,
            "products": biz.products, "customers": biz.customers, "channels": biz.channels,
            "posting_frequency": biz.posting_frequency, "goal": biz.goal,
            "shop_name": biz.shop_name, "stage": biz.stage, "skill_level": biz.skill_level, "interests": biz.interests,
            "language": user.language,
            "strength": ranked[-1] if ranked else None, "weakness": ranked[0] if ranked else None,
            "opportunity": focus[0]["title"] if focus else None,
        },
        "score": score,
        "level": scoring.owner_level(biz),
        "focus": focus,
        "avoid_ads": scoring.avoid_ads(biz, areas),
        "tools": scoring.tools_for(biz, areas),
        "plan": {
            "weeks": [{"number": w.number, "title": tr(w, "title"), "goal": tr(w, "goal")}
                      for w in Week.objects.filter(segment=seg)] if seg else [],
            "lessons": lesson_rows(user, seg) if seg else [],
        },
        "challenge_days": first_week(user, biz),
        "trial": trial_state(user),
        "daily_goal": daily_goal_payload(user, biz),
        "challenge_unlocked": challenge_unlocked(user),
        "benchmark": report.benchmark(biz),
        "projection": report.projection(areas, {f["area"] for f in focus}),
        "tiles": report.tiles(biz),
        "opportunity": opportunity_payload(user, biz, areas),
        "progress": report.progress(user, biz),
        "generated_at": timezone.now(),
        "phone_last4": user.phone[-4:],
    }


@api_view(["GET"])
def results(request):
    payload = results_payload(request.user)
    track("score_viewed", request.user)
    return Response(payload)


def checkin_due(biz):
    last = biz.scores.first()
    return bool(last) and (timezone.now() - last.created_at).days >= CHECKIN_EVERY_DAYS


@api_view(["GET", "POST"])
def checkin(request):
    biz = require_plan(request.user)
    questions = Question.objects.filter(active=True, in_checkin=True).prefetch_related("options")
    if request.method == "GET":
        answers = {a.question.key: a.values for a in biz.answers.select_related("question")}
        return Response({"due": checkin_due(biz), "questions": [_question_payload(q) for q in questions], "answers": answers})
    data = request.data.get("answers") or {}
    for q in questions:
        vals = data.get(q.key)
        if not vals:
            continue
        vals = vals if isinstance(vals, list) else [vals]
        valid = set(q.options.values_list("value", flat=True))
        vals = [v for v in vals if v in valid][: (1 if q.kind == "single" else None)]
        if vals:
            Answer.objects.update_or_create(business=biz, question=q, defaults={"values": vals})
    fill_profile(biz, request.user.language)
    biz.save()
    scoring.snapshot(biz, "checkin")
    if isinstance(request.data.get("numbers"), dict):
        from apps.learning.weekly import save_numbers
        save_numbers(request.user, request.data["numbers"])
    track("checkin_completed", request.user)
    return Response(score_payload(biz))


@api_view(["GET", "PATCH"])
def business(request):
    biz = require_interview(request.user)
    if request.method == "PATCH":
        for field in Business.EDITABLE_FIELDS:
            if field in request.data:
                max_len = Business._meta.get_field(field).max_length or 1000
                setattr(biz, field, str(request.data.get(field) or "").strip()[:max_len])
        for field in Business.BRAND_FIELDS:
            if field in request.data:
                setattr(biz, field, _brand_value(field, request.data.get(field)))
        if "order_value" in request.data:
            raw = str(request.data.get("order_value") or "").replace(",", "").strip()
            if raw and not (raw.isdigit() and 10 <= int(raw) <= 1_000_000):
                raise AppError("bad_order_value", "Type your usual order in rupees, like 1500.")
            biz.order_value = int(raw) if raw else None
        if request.data.get("level") in ("", "beginner", "intermediate"):
            biz.level = request.data["level"]
            track("level_changed", request.user, level=biz.level or "auto")
        biz.save()
    return Response({
        "fields": {f: getattr(biz, f) for f in Business.EDITABLE_FIELDS},
        "segment": _type_name(biz),
        "memory_summary": biz.memory_summary,
        "brand": brand_payload(biz),
        "level": scoring.owner_level(biz), "level_choice": biz.level,
        "score": score_payload(biz),
        "checkin_due": checkin_due(biz),
    })


def _brand_value(field, raw):
    """One brand kit field, checked. Empty clears it."""
    value = str(raw or "").strip()
    if not value:
        return ""
    if field in ("brand_primary", "brand_secondary"):
        if not re.fullmatch(r"#[0-9a-fA-F]{6}", value):
            raise AppError("bad_colour", "Pick a colour.")
        return value.upper()
    if field == "brand_theme":
        if value not in Business.BRAND_THEMES:
            raise AppError("bad_theme", "Pick a style.")
        return value
    if field == "contact_phone":
        digits = re.sub(r"[^0-9]", "", value)
        if len(digits) == 12 and digits.startswith("91"):
            digits = digits[2:]
        if not re.fullmatch(r"[6-9][0-9]{9}", digits):
            raise AppError("bad_phone", "Type a 10-digit mobile number.")
        return digits
    if field == "contact_email":
        from django.core.exceptions import ValidationError
        from django.core.validators import validate_email
        try:
            validate_email(value)
        except ValidationError:
            raise AppError("bad_email", "Type a valid email.") from None
        return value.lower()[:120]
    if field == "instagram_handle":
        handle = value.lstrip("@").split("/")[-1] if "instagram.com" not in value else value.rstrip("/").split("/")[-1]
        if not re.fullmatch(r"[A-Za-z0-9._]{1,30}", handle):
            raise AppError("bad_handle", "Type your Instagram name, like @meenaboutique.")
        return handle
    return value[:80]


def brand_payload(biz):
    """The brand kit: everything a poster needs. `complete` gates the poster and video makers."""
    data = {"primary": biz.brand_primary, "secondary": biz.brand_secondary, "tagline": biz.brand_tagline,
            "logo": biz.brand_logo.url if biz.brand_logo else "", "theme": biz.brand_theme,
            "phone": biz.contact_phone, "email": biz.contact_email, "instagram": biz.instagram_handle,
            "account_phone": getattr(biz.user, "phone", "") or ""}
    # The poster style sets the colours, so the kit is logo + mobile + email; the style starts as Royal silk.
    data["theme"] = data["theme"] or "elegant"
    data["complete"] = all(data[k] for k in ("logo", "phone", "email"))
    return data


@api_view(["POST", "DELETE"])
def business_logo(request):
    """The owner's logo for posters and videos: PNG, JPG or WebP, up to 2 MB."""
    biz = require_interview(request.user)
    if request.method == "DELETE":
        if biz.brand_logo:
            biz.brand_logo.delete(save=False)
        biz.brand_logo = ""
        biz.save(update_fields=["brand_logo"])
        return Response(brand_payload(biz))
    f = request.FILES.get("logo")
    data_url = request.data.get("data_url") if f is None else None
    if f is None and isinstance(data_url, str) and data_url.startswith("data:image/"):
        # The app sends the picture as a data URL (the same call works in the static demo).
        import base64
        from django.core.files.base import ContentFile
        head, _, b64 = data_url.partition(",")
        ext = {"image/png": "png", "image/jpeg": "jpg", "image/webp": "webp"}.get(head[5:].split(";")[0], "")
        try:
            raw = base64.b64decode(b64, validate=True)
        except ValueError as exc:
            raise AppError("bad_logo", "Use a PNG, JPG or WebP picture under 2 MB.") from exc
        f = ContentFile(raw, name=f"logo.{ext or 'bin'}")
    if f is None:
        raise AppError("logo_required", "Choose a logo picture.")
    ext = f.name.rsplit(".", 1)[-1].lower() if "." in f.name else ""
    if ext not in ("png", "jpg", "jpeg", "webp") or f.size > 2 * 1024 * 1024:
        raise AppError("bad_logo", "Use a PNG, JPG or WebP picture under 2 MB.")
    if biz.brand_logo:
        biz.brand_logo.delete(save=False)
    biz.brand_logo.save(f"logo-{biz.pk}.{ext}", f, save=True)
    track("brand_logo_set", request.user)
    return Response(brand_payload(biz))
