"""Streaks and weekly reports, computed from the owner's own activity."""
import datetime

from django.utils import timezone

from apps.core.i18n import tr
from apps.core.models import Event

ACTIVE_EVENTS = [
    "interview_completed", "challenge_day_completed", "lesson_completed", "content_saved",
    "coach_message", "ai_generate", "checkin_completed", "plan_task_completed", "week_action_done", "daily_learned", "daily_posted",
]


def active_dates(user, since=None):
    qs = Event.objects.filter(user=user, name__in=ACTIVE_EVENTS)
    if since:
        qs = qs.filter(created_at__gte=since)
    return {timezone.localtime(t).date() for t in qs.values_list("created_at", flat=True)}


def streak(user):
    """Days in a row with at least one action. Today not done yet keeps yesterday's streak alive."""
    today = timezone.localdate()
    dates = active_dates(user, since=timezone.now() - datetime.timedelta(days=120))
    day = today if today in dates else today - datetime.timedelta(days=1)
    count = 0
    while day in dates:
        count += 1
        day -= datetime.timedelta(days=1)
    week_start = today - datetime.timedelta(days=today.weekday())
    week = [{"date": week_start + datetime.timedelta(days=i), "active": (week_start + datetime.timedelta(days=i)) in dates,
             "today": week_start + datetime.timedelta(days=i) == today} for i in range(7)]
    return {"count": count, "active_today": today in dates, "week": week}


def week_bounds(user, number):
    biz = getattr(user, "business", None)
    start_dt = (biz.interview_completed_at if biz and biz.interview_completed_at else user.date_joined)
    start = timezone.localtime(start_dt).date() + datetime.timedelta(days=7 * (number - 1))
    return start, start + datetime.timedelta(days=6)


def weeks_available(user):
    start, _ = week_bounds(user, 1)
    days = (timezone.localdate() - start).days
    return max(1, days // 7 + 1)


def weekly_report(user, number):
    from apps.growth.views import score_payload
    from apps.learning.models import ChallengeDay, ContentItem, LessonProgress
    from apps.coach.models import LLMUsage

    start, end = week_bounds(user, number)
    tz = timezone.get_current_timezone()
    s_dt = datetime.datetime.combine(start, datetime.time.min, tzinfo=tz)
    e_dt = datetime.datetime.combine(end, datetime.time.max, tzinfo=tz)
    biz = user.business

    run = getattr(user, "challenge", None)
    titles = {d.day: tr(d, "title") for d in ChallengeDay.objects.filter(segment=biz.segment)}
    days = []
    if run:
        for d in run.days_done.filter(done_at__range=(s_dt, e_dt)):
            days.append({"day": d.day, "title": titles.get(d.day), "done_at": d.done_at, "note": d.note})

    lessons = LessonProgress.objects.filter(user=user, completed_at__range=(s_dt, e_dt)).select_related("lesson")
    content = ContentItem.objects.filter(user=user, created_at__range=(s_dt, e_dt))
    usage = LLMUsage.objects.filter(user=user, created_at__range=(s_dt, e_dt))
    active = active_dates(user, since=s_dt)
    active_in_week = sorted(d for d in active if start <= d <= end)

    snaps = list(biz.scores.filter(created_at__lte=e_dt).order_by("created_at"))
    end_snap = snaps[-1] if snaps else None
    before = [s for s in snaps if s.created_at < s_dt]
    start_snap = before[-1] if before else (snaps[0] if snaps else None)

    return {
        "number": number,
        "start": start,
        "end": end,
        "weeks_available": weeks_available(user),
        "active_days": len(active_in_week),
        "active_dates": active_in_week,
        "challenge_days": days,
        "lessons": [{"slug": p.lesson.slug, "title": tr(p.lesson, "title"), "completed_at": p.completed_at} for p in lessons],
        "content_created": content.count(),
        "content_used": content.filter(done=True).count(),
        "ai_drafts": usage.filter(feature="generate").count(),
        "coach_questions": usage.filter(feature="coach").count(),
        "score_start": start_snap.overall if start_snap else None,
        "score_end": end_snap.overall if end_snap else None,
        "areas": end_snap.areas if end_snap else {},
        "areas_start": start_snap.areas if start_snap else {},
        "current_score": score_payload(biz),
        "numbers": next(({"enquiries": r.enquiries, "sales": r.sales, "repeat_customers": r.repeat_customers}
                         for r in user.week_results.filter(created_at__range=(s_dt, e_dt))), None),
    }
