"""Weekly Missions: 8 weeks, each ending in one finished result and an asset pack (Growth).

Learn, Do, Run, and the pack to keep. Mission 1 opens with the plan; each next mission opens when the one
before it is finished. Beginners read the Learn points before the steps open. Intermediate owners answer
a short check first ("I already have ..."), which skips what they have; the lesson is optional for them
and they get extra Run steps. Asset texts are templates filled from the business profile: no AI cost.
"""
import datetime

from django.utils import timezone
from rest_framework.decorators import api_view
from rest_framework.response import Response

from apps.billing.access import has_tier
from apps.core.api import AppError
from apps.core.i18n import LANGS, tr, tr_lines
from apps.core.models import track
from apps.growth.scoring import owner_level

from . import campaign
from .models import Festival, LessonProgress, Mission, MissionProgress, WeekResult
from .weekly import monday

FALLBACK = {
    "shop": {"en": "your boutique", "ta": "உங்கள் boutique", "hi": "आपका boutique"},
    "city": {"en": "your town", "ta": "உங்கள் ஊர்", "hi": "आपका शहर"},
    "products": {"en": "sarees, kurtis and blouses", "ta": "சேலைகள், குர்திகள், blouses", "hi": "साड़ियाँ, कुर्तियाँ और ब्लाउज़"},
    "best": {"en": "your best-selling piece", "ta": "அதிகம் விற்கும் உங்கள் பொருள்", "hi": "आपकी सबसे ज़्यादा बिकने वाली चीज़"},
    "slow": {"en": "pieces that are not selling", "ta": "விற்காத பொருட்கள்", "hi": "न बिकने वाली चीज़ें"},
    "customers": {"en": "women who love good clothes", "ta": "நல்ல ஆடைகளை விரும்பும் பெண்கள்", "hi": "अच्छे कपड़े पसंद करने वाली महिलाएँ"},
    "price": {"en": "your usual prices", "ta": "உங்கள் வழக்கமான விலைகள்", "hi": "आपकी आम कीमतें"},
    "voice": {"en": "warm, friendly and honest", "ta": "அன்பான, நட்பான, நேர்மையான", "hi": "गर्मजोशी भरी, दोस्ताना और ईमानदार"},
}
FIELDS = {"shop": "shop_name", "city": "city", "products": "products", "best": "best_sellers", "slow": "slow_movers",
          "customers": "customers", "price": "price_range", "voice": "brand_voice"}
FIRST_ONLY = {"best", "slow"}


def fill(text, biz, lang):
    """[shop], [best] ... from the profile; the owner's own words, else a plain stand-in."""
    for key, field in FIELDS.items():
        tag = f"[{key}]"
        if tag not in text:
            continue
        value = (getattr(biz, field, "") or "").strip() if biz else ""
        if key in FIRST_ONLY:
            value = value.split(",")[0].strip() or ((getattr(biz, "products", "") or "").split(",")[0].strip() if biz else "")
        text = text.replace(tag, value or FALLBACK[key][lang])
    return text


def fill_tr(values, biz):
    return {lang: fill(values[lang], biz, lang) for lang in LANGS}


def available(user):
    return has_tier(user, "growth")


def missions_for(biz):
    qs = Mission.objects.filter(published=True)
    own = qs.filter(segment=biz.segment) if biz.segment_id else qs.none()
    return list(own if own.exists() else qs.filter(segment__slug="boutique"))


def _steps(mission, level):
    steps = mission.steps.all()
    return [s for s in steps if not s.level or s.level == level]


def _festival_id():
    nxt = campaign.next_festival()
    if nxt:
        return nxt["id"]
    today = timezone.localdate()
    # At least 4 days out, like next_festival, so there is time to make the pack.
    f = Festival.objects.filter(date__gte=today + datetime.timedelta(days=4), date__lte=today + datetime.timedelta(days=120)).first()
    return f.pk if f else None


def _derived(user, step, prog):
    """Some steps tick themselves: weekly numbers added, a campaign planned, the month reviewed."""
    since = prog.started_at.date() if prog else timezone.localdate()
    if step.tool == "numbers":
        return WeekResult.objects.filter(user=user, week_start__gte=monday(since)).exists()
    if step.tool == "campaign":
        return bool(campaign.current(user) or campaign.upcoming(user))
    if step.tool == "review":
        return user.campaigns.filter(reviewed_at__date__gte=since).exists()
    return False


def _state(user, mission, prog, level):
    done, skipped = set(prog.done if prog else []), set(prog.skipped if prog else [])
    out = []
    for s in _steps(mission, level):
        sid = str(s.pk)
        out.append((s, sid in done or _derived(user, s, prog), sid in skipped))
    return out


def _complete(states):
    return bool(states) and all(d or k for _, d, k in states)


def _progress(user, missions):
    return {p.mission_id: p for p in MissionProgress.objects.filter(user=user, mission__in=missions)}


def _sync(user, mission, prog, level):
    """Marks the mission finished once every step is done or skipped. Returns True when it just finished."""
    if prog is None or prog.completed_at:
        return False
    if _complete(_state(user, mission, prog, level)):
        prog.completed_at = timezone.now()
        prog.save(update_fields=["completed_at"])
        track("mission_completed", user, mission=mission.number)
        return True
    return False


def _row(user, mission, prog, level, open_):
    states = _state(user, mission, prog, level) if open_ else []
    finished = bool(prog and prog.completed_at)
    return {
        "number": mission.number, "icon": mission.icon, "minutes": mission.minutes,
        "title": tr(mission, "title"), "subtitle": tr(mission, "subtitle") if mission.subtitle_en else None,
        "goal": tr(mission, "goal"), "outcome": tr(mission, "outcome"),
        "state": "done" if finished else "open" if open_ else "locked",
        "steps_total": len(states) or len(_steps(mission, level)), "steps_done": sum(1 for _, d, k in states if d or k),
        "asset_titles": [tr(a, "title") for a in mission.assets.all()],
    }


def _rows(user, biz):
    missions = missions_for(biz)
    level = owner_level(biz)
    progs = _progress(user, missions)
    unlocked = available(user)
    rows, prev_done = [], True
    for m in missions:
        prog = progs.get(m.pk)
        open_ = unlocked and prev_done
        if open_:
            _sync(user, m, prog, level)
        rows.append(_row(user, m, prog, level, open_))
        prev_done = bool(prog and prog.completed_at)
    return missions, rows, level


def payload(user, biz):
    _, rows, level = _rows(user, biz)
    current = next((r for r in rows if r["state"] == "open"), None)
    return {"available": available(user), "level": level, "missions": rows,
            "current": current["number"] if current else None,
            "done_count": sum(1 for r in rows if r["state"] == "done"), "total": len(rows)}


def _lesson(user, mission):
    les = mission.lesson
    if les is None or not les.published:
        return None
    from .views import lesson_access, path_days
    completed = LessonProgress.objects.filter(user=user, lesson=les, completed_at__isnull=False).exists()
    state, day = lesson_access(user, les, path_days(user, les.segment))
    return {"slug": les.slug, "title": tr(les, "title"), "minutes": les.minutes, "completed": completed,
            "lock_day": day if state == "day" else None}


def _asset(a, biz):
    row = {"id": str(a.pk), "kind": a.kind, "icon": a.icon, "title": tr(a, "title"),
           "summary": tr(a, "summary") if a.summary_en else None, "link": a.link or None,
           "body": fill_tr(tr(a, "body"), biz) if a.body_en else None}
    if a.kind == "festivals":
        today = timezone.localdate()
        row["festivals"] = [{"id": f.pk, "name": tr(f, "name"), "date": f.date, "days": (f.date - today).days,
                             "topic": tr(f, "offer_topic")}
                            for f in Festival.objects.filter(date__gte=today, date__lte=today + datetime.timedelta(days=365))]
    return row


def detail(user, biz, number):
    missions, rows, level = _rows(user, biz)
    idx = next((i for i, m in enumerate(missions) if m.number == number), None)
    if idx is None:
        raise AppError("not_found", "Mission not found.", status_code=404)
    mission, row = missions[idx], rows[idx]
    base = row | {"level": level, "available": available(user), "total": len(missions),
                  "next": missions[idx + 1].number if idx + 1 < len(missions) else None}
    if row["state"] == "locked":
        return base | {"steps": [], "assets": [], "learn": None, "lesson": None}
    prog = MissionProgress.objects.filter(user=user, mission=mission).first()
    festival = _festival_id()
    steps = []
    for s, done, skipped in _state(user, mission, prog, level):
        steps.append({
            "id": str(s.pk), "phase": s.phase, "extra": s.level == "intermediate", "tool": s.tool, "ai_kind": s.ai_kind,
            "title": fill_tr(tr(s, "title"), biz), "why": fill_tr(tr(s, "why"), biz),
            "topic": fill_tr(tr(s, "topic"), biz) if s.topic_en else None,
            "message": fill_tr(tr(s, "message"), biz) if s.message_en else None,
            "have": tr(s, "have") if s.have_en else None,
            "festival": festival if s.tool == "pack" else None,
            "done": done, "skipped": skipped,
        })
    learned = bool(prog and prog.learned)
    checked = bool(prog and prog.checked)
    needs = None
    if level == "beginner" and not learned:
        needs = "learn"
    elif level == "intermediate" and not checked and any(s["have"] for s in steps):
        needs = "check"
    return base | {
        "learn": tr_lines(mission, "learn"), "lesson": _lesson(user, mission), "learned": learned, "checked": checked,
        "needs": needs, "steps": steps, "assets": [_asset(a, biz) for a in mission.assets.all()],
        "completed_at": prog.completed_at if prog else None,
    }


def home_card(user, biz):
    """The Home card: this week's mission, or None when there is nothing to show."""
    if not available(user):
        return None
    _, rows, _ = _rows(user, biz)
    if not rows:
        return None
    cur = next((r for r in rows if r["state"] == "open"), None)
    done = sum(1 for r in rows if r["state"] == "done")
    if cur is None:
        return {"all_done": True, "done_count": done, "total": len(rows)}
    return {"all_done": False, "done_count": done, "total": len(rows)} | {
        k: cur[k] for k in ("number", "icon", "title", "outcome", "steps_done", "steps_total", "minutes")}


# --- API ---------------------------------------------------------------------------

def _biz(user):
    from apps.growth.views import require_plan
    return require_plan(user)


def _open_mission(user, biz, number):
    missions, rows, level = _rows(user, biz)
    if not available(user):
        raise AppError("plan_required", "Weekly missions are part of the Growth plan.", status_code=402, min_tier="growth")
    idx = next((i for i, m in enumerate(missions) if m.number == number), None)
    if idx is None:
        raise AppError("not_found", "Mission not found.", status_code=404)
    if rows[idx]["state"] == "locked":
        raise AppError("mission_locked", "Finish the mission before this one first.", status_code=409)
    prog, _ = MissionProgress.objects.get_or_create(user=user, mission=missions[idx])
    return missions[idx], prog, level


def _after(user, biz, mission, prog, level):
    just = _sync(user, mission, prog, level)
    return Response(detail(user, biz, mission.number) | {"just_completed": just})


@api_view(["GET"])
def missions_view(request):
    return Response(payload(request.user, _biz(request.user)))


@api_view(["GET"])
def mission_detail(request, number):
    return Response(detail(request.user, _biz(request.user), number))


@api_view(["POST"])
def mission_learned(request, number):
    user, biz = request.user, _biz(request.user)
    mission, prog, level = _open_mission(user, biz, number)
    if not prog.learned:
        prog.learned = True
        prog.save(update_fields=["learned"])
        track("mission_learned", user, mission=number)
    return _after(user, biz, mission, prog, level)


@api_view(["POST"])
def mission_check(request, number):
    """Intermediate check: the steps the owner already has are skipped."""
    user, biz = request.user, _biz(request.user)
    mission, prog, level = _open_mission(user, biz, number)
    can_skip = {str(s.pk) for s in _steps(mission, level) if s.have_en}
    have = {str(x) for x in request.data.get("have", [])}
    prog.skipped = sorted(have & can_skip)
    prog.checked = True
    prog.save(update_fields=["skipped", "checked"])
    track("mission_checked", user, mission=number, skipped=len(prog.skipped))
    return _after(user, biz, mission, prog, level)


@api_view(["POST"])
def mission_done(request, number):
    user, biz = request.user, _biz(request.user)
    mission, prog, level = _open_mission(user, biz, number)
    if level == "beginner" and not prog.learned:
        raise AppError("learn_first", "Read this week's Learn points first.", status_code=409)
    step = str(request.data.get("step", ""))
    if step not in {str(s.pk) for s in _steps(mission, level)}:
        raise AppError("not_found", "This step is not in the mission.", status_code=404)
    done, skipped = set(prog.done), set(prog.skipped)
    if request.data.get("done", True):
        done.add(step)
        track("mission_step_done", user, mission=number)
    else:
        done.discard(step)
        skipped.discard(step)
    # A finished mission stays finished (the next one may have started); unticking only changes the list.
    prog.done, prog.skipped = sorted(done), sorted(skipped)
    prog.save(update_fields=["done", "skipped"])
    return _after(user, biz, mission, prog, level)
