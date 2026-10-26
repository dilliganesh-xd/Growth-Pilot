"""Business Packs: ready task sets bought once, or included in a plan (Festival in Growth, all of them in Growth Pro)."""
import datetime

from django.utils import timezone
from rest_framework.decorators import api_view
from rest_framework.response import Response

from apps.billing.access import has_tier
from apps.core.api import AppError
from apps.core.i18n import tr
from apps.core.models import track

from .models import Festival, Pack, PackProgress
from .weekly import short_date

FESTIVAL_DAYS = 120


def pack_state(user, code):
    """ "included" (in the owner's plan), "owned" (bought), "buy" or "soon"."""
    pack = Pack.objects.filter(code=code, active=True).first()
    if pack is None or pack.coming_soon:
        return "soon"
    if pack.included_in and has_tier(user, pack.included_in):
        return "included"
    if has_tier(user, "pro"):
        return "included"
    if user.packs.filter(pack=pack).exists():
        return "owned"
    return "buy"


def _festival_tasks():
    today = timezone.localdate()
    out = []
    for f in Festival.objects.filter(date__gte=today, date__lte=today + datetime.timedelta(days=FESTIVAL_DAYS)):
        name, date = tr(f, "name"), short_date(f.date)
        out.append({
            "id": f"festival-{f.pk}", "tool": "pack", "ai_kind": "offer", "festival": f.pk, "topic": tr(f, "offer_topic"), "message": None,
            "title": {"en": f"{name['en']} campaign pack", "ta": f"{name['ta']} campaign pack", "hi": f"{name['hi']} campaign pack"},
            "why": {"en": f"{name['en']} is on {date['en']}. Make it a week or two before.",
                    "ta": f"{name['ta']} {date['ta']} அன்று. ஒன்று அல்லது இரண்டு வாரம் முன்பே தயார் செய்யுங்கள்.",
                    "hi": f"{name['hi']} {date['hi']} को है। एक-दो हफ्ते पहले बना लें।"},
        })
    return out


def tasks_for(pack):
    rows = [{"id": str(t.pk), "tool": t.tool, "ai_kind": t.ai_kind, "title": tr(t, "title"), "why": tr(t, "why"),
             "topic": tr(t, "topic") if t.topic_en else None, "message": tr(t, "message") if t.message_en else None}
            for t in pack.tasks.all()]
    return (_festival_tasks() + rows) if pack.festivals else rows


def _price(pack):
    from apps.billing.models import Plan
    plan = Plan.objects.filter(code=pack.code, kind="pack", active=True).first()
    return plan.price_inr if plan else None


def pack_row(user, pack, detail=False):
    state = pack_state(user, pack.code)
    tasks = tasks_for(pack)
    row = {"code": pack.code, "icon": pack.icon, "name": tr(pack, "name"), "summary": tr(pack, "summary"),
           "price_inr": _price(pack), "state": state, "included_in": pack.included_in, "tasks_count": len(tasks)}
    if detail:
        done = set(PackProgress.objects.filter(user=user, pack=pack).values_list("done", flat=True).first() or [])
        unlocked = state in ("included", "owned")
        row["tasks"] = [t | {"done": t["id"] in done} if unlocked else {k: t[k] for k in ("id", "title", "tool")} for t in tasks]
        row["done_count"] = sum(1 for t in tasks if t["id"] in done)
    return row


@api_view(["GET"])
def packs(request):
    from apps.growth.views import require_plan
    require_plan(request.user)
    return Response({"packs": [pack_row(request.user, p) for p in Pack.objects.filter(active=True)]})


def _pack(user, code):
    from apps.growth.views import require_plan
    require_plan(user)
    pack = Pack.objects.filter(code=code, active=True).first()
    if pack is None:
        raise AppError("not_found", "Pack not found.", status_code=404)
    return pack


@api_view(["GET"])
def pack_detail(request, code):
    return Response(pack_row(request.user, _pack(request.user, code), detail=True))


@api_view(["POST"])
def pack_done(request, code):
    user = request.user
    pack = _pack(user, code)
    if pack_state(user, code) not in ("included", "owned"):
        raise AppError("pack_locked", "Get this pack to use it.", status_code=402)
    task = str(request.data.get("task", ""))
    if task not in {t["id"] for t in tasks_for(pack)}:
        raise AppError("not_found", "This task is not in the pack.", status_code=404)
    prog, _ = PackProgress.objects.get_or_create(user=user, pack=pack)
    done = set(prog.done)
    if request.data.get("done", True):
        done.add(task)
        track("pack_task_done", user, pack=code)
    else:
        done.discard(task)
    prog.done = sorted(done)
    prog.save(update_fields=["done"])
    return Response(pack_row(user, pack, detail=True))
