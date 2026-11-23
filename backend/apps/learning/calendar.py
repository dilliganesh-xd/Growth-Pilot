"""Content calendar: one week, Monday to Sunday, with what to post on each day.

Each day shows
    plan        the weekly plan's tasks for that day (this week and past weeks; next week's plan is made on Monday)
    posts       saved posts and messages the owner scheduled for that day (ContentItem.planned_for)
    festivals   festivals on that day
and below the week, the saved posts that have no day yet. The owner gets a reminder on the morning of a scheduled
post (reminders.py, kind "post").
"""
import datetime

from django.utils import timezone
from django.utils.dateparse import parse_date
from rest_framework.decorators import api_view
from rest_framework.response import Response

from apps.core.api import AppError
from apps.core.i18n import tr
from apps.growth.views import require_plan

from . import weekly_plan
from .models import ContentItem, Festival, WeekPlan


def content_row(c):
    return {"id": c.id, "kind": c.kind, "label": c.label, "text": c.text, "source": c.source,
            "planned_for": c.planned_for, "done": c.done, "created_at": c.created_at}


def parse_day(value):
    """A YYYY-MM-DD date from the app, or AppError."""
    try:
        day = parse_date(str(value)) if value else None
    except ValueError:
        day = None
    if day is None:
        raise AppError("bad_date", "Pick a valid date.")
    return day


def week_payload(user, start):
    end = start + datetime.timedelta(days=6)
    this_week = weekly_plan.monday()
    if start == this_week:
        plan = weekly_plan.current(user)
    else:
        plan = WeekPlan.objects.filter(user=user, week_start=start).first()
    items = plan.items if plan else []
    posts = list(ContentItem.objects.filter(user=user, planned_for__gte=start, planned_for__lte=end).order_by("planned_for", "created_at"))
    fests = list(Festival.objects.filter(date__gte=start, date__lte=end))
    days = []
    for n in range(7):
        day = start + datetime.timedelta(days=n)
        days.append({
            "date": day, "weekday": n,
            "plan": [i for i in items if i["weekday"] == n],
            "posts": [content_row(c) for c in posts if c.planned_for == day],
            "festivals": [{"id": f.pk, "date": f.date, "name": tr(f, "name")} for f in fests if f.date == day],
        })
    unscheduled = ContentItem.objects.filter(user=user, planned_for__isnull=True, done=False).order_by("-created_at")[:50]
    return {
        "start": start, "end": end, "today": timezone.localdate(), "this_week": this_week,
        "plan_soon": start > this_week, "days": days, "unscheduled": [content_row(c) for c in unscheduled],
    }


@api_view(["GET"])
def calendar_week(request):
    require_plan(request.user)
    start = weekly_plan.monday(parse_day(request.query_params["start"]) if request.query_params.get("start") else None)
    if abs((start - weekly_plan.monday()).days) > 7 * 26:
        raise AppError("bad_date", "Pick a week within six months.")
    return Response(week_payload(request.user, start))
