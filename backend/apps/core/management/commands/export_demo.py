"""Exports all content the app needs into one JSON file for the backend-free demo build.

    python manage.py export_demo ../frontend/src/demo/content.json

Lesson pictures are copied to frontend/public/demo-media/ so the static demo can show them.
"""
import json
import shutil
from pathlib import Path

from django.core.management.base import BaseCommand

from apps.billing.models import Plan
from apps.billing.views import plan_row
from apps.coach import mock
from apps.billing.allowance import ALLOWANCE
from apps.coach.limits import DAILY_LIMITS
from apps.core.i18n import tr, tr_lines
from apps.core.models import SiteConfig, Story
from apps.growth import report
from apps.growth.models import FocusItem, Question, Segment, Tool
from apps.growth.views import _question_payload
from apps.growth.scoring import INTERMEDIATE_FROM
from apps.learning import campaign, daily, missions
from apps.coach import images
from apps.core.seed.syllabus import GOAL_MODULES
from apps.learning import path as paths
from apps.learning.models import ChallengeDay, Festival, Lesson, Mission, Module, Pack, Topic, Week, WeekAction


def copy_media(field, media_dir):
    """Copies an uploaded file into the static demo and returns its relative path."""
    if not field:
        return ""
    target = media_dir / Path(field.name).name
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(field.path, target)
    return f"demo-media/{target.name}"


def story_payload(s, media_dir):
    return {"kind": s.kind, "name": s.name, "business": s.business, "city": s.city, "photo": copy_media(s.photo, media_dir),
            "quote": tr(s, "quote"), "result_label": tr(s, "result_label"), "result_before": s.result_before,
            "result_after": s.result_after, "result_period": tr(s, "result_period")}


def lesson_payload(les, media_dir):
    image = ""
    if les.image:
        target = media_dir / Path(les.image.name).name
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(les.image.path, target)
        image = f"demo-media/{target.name}"  # relative, so the demo works in any folder
    return {
        "slug": les.slug, "order": les.order, "minutes": les.minutes, "min_tier": les.min_tier,
        "week": les.week.number if les.week else None,
        "title": tr(les, "title"), "summary": tr(les, "summary"),
        "why": tr(les, "why"), "idea": tr(les, "idea"), "points": tr_lines(les, "points"),
        "image": image, "image_alt": tr(les, "image_alt"), "video_url": les.video_url,
        "examples": [{"tag": tr(e, "tag"), "text": tr(e, "text")} for e in les.examples.all()],
        "try_prompt": tr(les, "try_prompt"),
        "try_choices": {k: [c.strip() for c in v.split(",") if c.strip()] for k, v in tr(les, "try_choices").items()},
        "quiz": [{"text": tr(q, "text"), "correct": q.correct, "explanation": tr(q, "explanation")} for q in les.quiz.all()],
        "ai_kind": les.ai_kind, "use_prompt": tr(les, "use_prompt"), "use_input_label": tr(les, "use_input_label"),
        "use_input_placeholder": tr(les, "use_input_placeholder"), "save_text": tr(les, "save_text"),
    }


class Command(BaseCommand):
    help = "Export content for the static demo build"

    def add_arguments(self, parser):
        parser.add_argument("path")

    def handle(self, *args, path, **opts):
        seg = Segment.objects.get(slug="boutique")
        media_dir = Path(path).resolve().parents[2] / "public" / "demo-media"
        questions = []
        for q in Question.objects.filter(active=True).prefetch_related("options"):
            row = _question_payload(q)
            row["is_scored"] = q.is_scored
            points = {o.value: o.points or {} for o in q.options.all()}
            for o in row["options"]:
                o["points"] = points[o["value"]]
            questions.append(row)
        cfg = SiteConfig.get()
        data = {
            "segment": {"slug": seg.slug, "name": tr(seg, "name")},
            "segments": {s.slug: tr(s, "name") for s in Segment.objects.all()},
            "questions": questions,
            "focus": [{"key": f.key, "area": f.area, "threshold": f.threshold, "priority": f.priority,
                       "challenges": [c.strip() for c in f.challenges.split(",") if c.strip()],
                       "title": tr(f, "title"), "body": tr(f, "body")}
                      for f in FocusItem.objects.filter(active=True)],
            "tools": [{"name": t.name, "icon": t.icon, "url": t.url, "is_later": t.is_later,
                       "best_for": tr(t, "best_for"), "description": tr(t, "description")}
                      for t in Tool.objects.filter(segment=seg)],
            "weeks": [{"number": w.number, "title": tr(w, "title"), "goal": tr(w, "goal")} for w in Week.objects.filter(segment=seg)],
            "lessons": [lesson_payload(les, media_dir) for les in Lesson.objects.filter(segment=seg, published=True).select_related("week")],
            "days": [{"day": d.day, "week": d.week, "minutes": d.minutes, "lesson": d.lesson.slug if d.lesson else None, "title": tr(d, "title"), "why": tr(d, "why"),
                      "steps": tr_lines(d, "steps"), "ai_kind": d.ai_kind, "ai_label": tr(d, "ai_label"), "result": tr(d, "result")}
                     for d in ChallengeDay.objects.filter(segment=seg).select_related("lesson")],
            "plans": [plan_row(p) for p in Plan.objects.filter(active=True)],
            "stories": [story_payload(s, media_dir) for s in Story.objects.filter(published=True, consent=True)],
            "actions": [{"key": a.key, "area": a.area, "ai_kind": a.ai_kind, "tool": a.tool, "title": tr(a, "title"), "why": tr(a, "why"),
                         "topic": tr(a, "topic") if a.topic_en else None, "message": tr(a, "message") if a.message_en else None}
                        for a in WeekAction.objects.filter(active=True)],
            "packs": [{"code": pk.code, "icon": pk.icon, "included_in": pk.included_in, "festivals": pk.festivals,
                       "coming_soon": pk.coming_soon, "name": tr(pk, "name"), "summary": tr(pk, "summary"),
                       "tasks": [{"id": str(t.pk), "tool": t.tool, "ai_kind": t.ai_kind, "title": tr(t, "title"), "why": tr(t, "why"),
                                  "topic": tr(t, "topic") if t.topic_en else None, "message": tr(t, "message") if t.message_en else None}
                                 for t in pk.tasks.all()]}
                      for pk in Pack.objects.filter(active=True)],
            "missions": [{"number": m.number, "icon": m.icon, "minutes": m.minutes, "title": tr(m, "title"),
                          "subtitle": tr(m, "subtitle") if m.subtitle_en else None, "goal": tr(m, "goal"), "outcome": tr(m, "outcome"),
                          "learn": tr_lines(m, "learn"), "lesson": m.lesson.slug if m.lesson else None,
                          "steps": [{"id": str(s.pk), "phase": s.phase, "level": s.level, "tool": s.tool, "ai_kind": s.ai_kind,
                                     "title": tr(s, "title"), "why": tr(s, "why"), "topic": tr(s, "topic") if s.topic_en else None,
                                     "message": tr(s, "message") if s.message_en else None, "have": tr(s, "have") if s.have_en else None}
                                    for s in m.steps.all()],
                          "assets": [{"id": str(a.pk), "kind": a.kind, "icon": a.icon, "link": a.link or None, "title": tr(a, "title"),
                                      "summary": tr(a, "summary") if a.summary_en else None, "body": tr(a, "body") if a.body_en else None}
                                     for a in m.assets.all()]}
                         for m in Mission.objects.filter(segment=seg, published=True).select_related("lesson")],
            "daily": {"goals": daily.GOALS, "online_only": sorted(daily.ONLINE_ONLY), "badges": daily.BADGES,
                      "goal_modules": GOAL_MODULES, "review_every": paths.REVIEW_EVERY, "max_tasks": paths.MAX_TASKS,
                      "modules": [{"number": m.number, "icon": m.icon, "title": tr(m, "title"), "sub": tr(m, "sub")}
                                  for m in Module.objects.all()],
                      "topics": [{"key": t.key, "module": t.module.number, "order": t.order, "learn_minutes": t.learn_minutes,
                                  "video_url": tr(t, "video_url"), "skip_if": t.skip_if, "interest": t.interest, "area": t.area,
                                  "review": t.review, "title": tr(t, "title"), "idea": tr(t, "idea"), "points": tr_lines(t, "points"),
                                  "check": {"question": tr(t, "check_question"), "options": tr_lines(t, "check_options"),
                                            "answer": t.check_answer} if t.check_question_en else None,
                                  "tasks": [{"n": x.order, "make": x.make, "layout": x.layout, "channel": x.channel, "ai_kind": x.ai_kind,
                                             "minutes": x.minutes, "level": x.level, "headline": tr(x, "headline"), "cta": tr(x, "cta"),
                                             "caption": tr(x, "caption")} for x in t.tasks.all()]}
                                 for t in Topic.objects.filter(published=True).select_related("module").prefetch_related("tasks")]},
            "mission_fill": {"fallback": missions.FALLBACK, "fields": missions.FIELDS, "first_only": sorted(missions.FIRST_ONLY)},
            "images": {"allowance": {t: v[1] for t, v in ALLOWANCE.items()}, "styles": {k: v[1] for k, v in images.STYLES.items()}, "variants": images.VARIANTS},
            "campaign": {"layouts": campaign.LAYOUTS, "review_week": campaign.REVIEW_WEEK, "size": campaign.SIZE,
                         "intermediate_from": INTERMEDIATE_FROM},
            "festivals": [{"id": f.pk, "date": f.date.isoformat(), "name": tr(f, "name"), "offer_topic": tr(f, "offer_topic")}
                          for f in Festival.objects.all()],
            "limits": {f: {**v, **({"trial": cfg.trial_ai_per_day} if f == "generate" else {"trial": cfg.trial_coach_per_day} if f == "coach" else {})}
                       for f, v in DAILY_LIMITS.items()},
            "site": {"trial_days": cfg.trial_days},
            "benchmark": report.ESTIMATED_BENCHMARK.get(seg.slug, report.DEFAULT_ESTIMATE),
            "refund_days": cfg.refund_window_days,
            "support": {"whatsapp": cfg.support_whatsapp, "email": cfg.support_email},
            "mock": {
                "generate": {k: {lang: [list(r) for r in rows] for lang, rows in v.items()} for k, v in mock.T.items()},
                "photo": mock.PHOTO, "followup_q": mock.FOLLOWUP_Q, "followup_generic": mock.FOLLOWUP_GENERIC, "coach": mock.COACH,
                "posters": mock.POSTERS, "no_offer": mock.NO_OFFER, "pack": mock.PACK, "pack_no_offer": mock.PACK_NO_OFFER,
            },
        }
        with open(path, "w", encoding="utf-8") as fh:
            json.dump(data, fh, ensure_ascii=False, separators=(",", ":"))
        self.stdout.write(self.style.SUCCESS(
            f"Exported {len(questions)} questions, {len(data['lessons'])} lessons, {len(data['days'])} tasks to {path}"))
