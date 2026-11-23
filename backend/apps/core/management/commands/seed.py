"""Loads or refreshes the pilot content. Safe to run again: rows are matched by key.

    python manage.py seed
"""
from django.core.management.base import BaseCommand
from django.db import transaction

from apps.billing.models import Plan
from apps.core.models import SiteConfig
from apps.core.seed import syllabus as SY
from apps.core.seed import interview as I
from apps.core.seed import learning as LS
from apps.core.seed import missions as MS
from apps.core.seed import pricing as PR
from apps.core.seed import weekly_actions as WA
from apps.core.seed import weekly_tasks as WT
from apps.growth.models import FocusItem, Option, Question, Segment, Tool
from apps.learning.models import (ChallengeDay, Module, Topic, TopicTask, Festival, Lesson, LessonExample, Mission, MissionAsset, MissionStep, Pack, PackTask, QuizItem,
                                  Week, WeekAction)


def tr_fields(field, values):
    return {f"{field}_{lang}": text for lang, text in values.items()}


class Command(BaseCommand):
    help = "Load interview, scoring rules, lessons, challenge and plans"

    @transaction.atomic
    def handle(self, *args, **opts):
        SiteConfig.get()
        segs = {}
        for i, (slug, names, is_open) in enumerate(I.SEGMENTS):
            seg, _ = Segment.objects.update_or_create(slug=slug, defaults={"is_open": is_open, "order": i, **tr_fields("name", names)})
            segs[slug] = seg

        # Questions no longer in the assessment (e.g. language) are switched off, their old answers kept.
        Question.objects.exclude(key__in=[q[0] for q in I.QUESTIONS]).update(active=False)
        for order, (key, kind, scored, checkin, other, text, options) in enumerate(I.QUESTIONS, start=1):
            q, _ = Question.objects.update_or_create(key=key, defaults={
                "order": order, "kind": kind, "is_scored": scored, "in_checkin": checkin,
                "allow_other_text": other, "active": True, **tr_fields("text", text)})
            if options == "SEGMENTS":
                options = [(slug, names, {}, None) for slug, names, _ in I.SEGMENTS]
            keep = []
            for o_order, (value, label, points, reaction) in enumerate(options):
                is_open = segs[value].is_open if key == "segment" else True
                defaults = {"order": o_order, "points": points, "is_open": is_open, **tr_fields("label", label)}
                defaults.update(tr_fields("reaction", reaction or {"en": "", "ta": "", "hi": ""}))
                Option.objects.update_or_create(question=q, value=value, defaults=defaults)
                keep.append(value)
            q.options.exclude(value__in=keep).delete()

        for key, area, threshold, challenges, priority, title, body in I.FOCUS_ITEMS:
            FocusItem.objects.update_or_create(key=key, defaults={
                "area": area, "threshold": threshold, "challenges": challenges, "priority": priority,
                **tr_fields("title", title), **tr_fields("body", body)})

        # Scores saved before the six-dimension Growth Score are scored again with the new rules.
        from apps.growth.scoring import rescore_old
        rescored = rescore_old()
        if rescored:
            self.stdout.write(f"Rescored {rescored} Growth Score snapshots.")

        boutique = segs["boutique"]
        for order, (name, icon, url, later, best_for, desc) in enumerate(I.TOOLS):
            Tool.objects.update_or_create(segment=boutique, name=name, defaults={
                "icon": icon, "url": url, "is_later": later, "order": order,
                **tr_fields("best_for", best_for), **tr_fields("description", desc)})

        weeks = {}
        for number, title, goal in LS.WEEKS:
            weeks[number], _ = Week.objects.update_or_create(segment=boutique, number=number, defaults={
                **tr_fields("title", title), **tr_fields("goal", goal)})

        for d in LS.LESSONS:
            fields = {"week": weeks[d["week"]], "order": d["order"], "minutes": d["minutes"],
                      "min_tier": d["tier"], "ai_kind": d["ai_kind"], "published": True}
            for f in ("title", "summary", "why", "idea", "points", "try_prompt", "try_choices",
                      "use_prompt", "use_input_label", "use_input_placeholder", "save_text"):
                fields.update(tr_fields(f, d[f]))
            les, _ = Lesson.objects.update_or_create(segment=boutique, slug=d["slug"], defaults=fields)
            les.examples.all().delete()
            for i, (tag, text) in enumerate(d["examples"]):
                LessonExample.objects.create(lesson=les, order=i, **tr_fields("tag", tag), **tr_fields("text", text))
            les.quiz.all().delete()
            for i, (text, correct) in enumerate(d["quiz"]):
                QuizItem.objects.create(lesson=les, order=i, correct=correct, **tr_fields("text", text))

        for day, minutes, ai_kind, title, why, steps, ai_label, result in LS.CHALLENGE:
            ChallengeDay.objects.update_or_create(segment=boutique, day=day, defaults={
                "minutes": minutes, "ai_kind": ai_kind, **tr_fields("title", title), **tr_fields("why", why),
                **tr_fields("steps", steps), **tr_fields("ai_label", ai_label), **tr_fields("result", result)})

        for day, week, minutes, ai_kind, title, why, steps, ai_label, result in WT.WEEK_TASKS:
            ChallengeDay.objects.update_or_create(segment=boutique, day=day, defaults={
                "week": week, "minutes": minutes, "ai_kind": ai_kind, **tr_fields("title", title), **tr_fields("why", why),
                **tr_fields("steps", steps), **tr_fields("ai_label", ai_label), **tr_fields("result", result)})

        ChallengeDay.objects.filter(segment=boutique).update(lesson=None)
        for day, slug in WT.DAY_LESSONS.items():
            ChallengeDay.objects.filter(segment=boutique, day=day).update(
                lesson=Lesson.objects.get(segment=boutique, slug=slug))

        for order, (key, area, ai_kind, title, why) in enumerate(WA.ACTIONS):
            extra = WA.TOOLS.get(key, {})
            blank = {"en": "", "ta": "", "hi": ""}
            WeekAction.objects.update_or_create(key=key, defaults={
                "area": area, "ai_kind": ai_kind, "order": order, "tool": extra.get("tool", ""),
                **tr_fields("title", title), **tr_fields("why", why),
                **tr_fields("topic", extra.get("topic", blank)), **tr_fields("message", extra.get("message", blank))})
        for name, date in WA.FESTIVALS:
            Festival.objects.update_or_create(name_en=name["en"], date=date, defaults={
                **tr_fields("name", name), **tr_fields("offer_topic", WA.offer_topic(name))})

        for p in PR.PLANS:
            Plan.objects.update_or_create(code=p["code"], defaults={
                "kind": p["kind"], "tier": p["tier"], "billing": p["billing"], "price_inr": p["price"], "duration_days": p["days"],
                "compare_at_inr": p["compare"], "is_default": p["default"], "order": p["order"], "active": True,
                "images": p["images"], "launch_price": p["launch"], "after_success": p["after_success"],
                **tr_fields("name", p["name"]), **tr_fields("tagline", p["tagline"]),
                **tr_fields("badge", p["badge"]), **tr_fields("features", p["features"])})

        # Older plans stay in the database for past orders, but are no longer sold.
        Plan.objects.exclude(code__in=[p["code"] for p in PR.PLANS]).update(active=False, is_default=False)
        t = PR.TRIAL
        Plan.objects.update_or_create(code=t["code"], defaults={
            "kind": "access", "tier": t["tier"], "billing": "once", "price_inr": 0, "duration_days": t["days"], "active": False,
            "is_default": False, "order": 0, **tr_fields("name", t["name"]), **tr_fields("tagline", t["tagline"])})

        blank = {"en": "", "ta": "", "hi": ""}
        for order, (code, _price, icon, included, festivals, soon, name, summary, tasks) in enumerate(PR.PACKS):
            pack, _ = Pack.objects.update_or_create(code=code, defaults={
                "icon": icon, "included_in": included, "festivals": festivals, "coming_soon": soon, "order": order, "active": True,
                **tr_fields("name", name), **tr_fields("summary", summary)})
            pack.tasks.all().delete()
            for i, (tool, kind, title, why, topic, message) in enumerate(tasks):
                PackTask.objects.create(pack=pack, order=i, tool=tool, ai_kind=kind, **tr_fields("title", title), **tr_fields("why", why),
                                        **tr_fields("topic", topic or blank), **tr_fields("message", message or blank))

        for m in MS.MISSIONS:
            mission, _ = Mission.objects.update_or_create(segment=boutique, number=m["number"], defaults={
                "icon": m["icon"], "minutes": m["minutes"], "published": True,
                "lesson": Lesson.objects.filter(segment=boutique, slug=m["lesson"]).first() if m["lesson"] else None,
                **tr_fields("title", m["title"]), **tr_fields("subtitle", m["subtitle"] or blank), **tr_fields("goal", m["goal"]),
                **tr_fields("outcome", m["outcome"]), **tr_fields("learn", m["learn"])})
            # Steps and assets are rebuilt; progress refers to step ids, so keep rows whose order is unchanged.
            mission.steps.filter(order__gte=len(m["steps"])).delete()
            for i, (phase, level, tool, kind, title, why, topic, message, have) in enumerate(m["steps"]):
                MissionStep.objects.update_or_create(mission=mission, order=i, defaults={
                    "phase": phase, "level": level, "tool": tool, "ai_kind": kind, **tr_fields("title", title), **tr_fields("why", why),
                    **tr_fields("topic", topic or blank), **tr_fields("message", message or blank), **tr_fields("have", have or blank)})
            mission.assets.all().delete()
            for i, (kind, icon, link, title, summary, body) in enumerate(m["assets"]):
                MissionAsset.objects.create(mission=mission, order=i, kind=kind, icon=icon, link=link, **tr_fields("title", title),
                                            **tr_fields("summary", summary or blank), **tr_fields("body", body or blank))

        # The syllabus: modules, topics (one a day), each with a knowledge check and 3-4 timed tasks.
        mods = {}
        for number, icon, title, sub in SY.MODULES:
            mods[number], _ = Module.objects.update_or_create(number=number, defaults={"icon": icon, **tr_fields("title", title), **tr_fields("sub", sub)})
        keys = []
        for t in SY.topics():
            q, options, answer = t["check"]
            topic, _ = Topic.objects.update_or_create(key=t["key"], defaults={
                "module": mods[t["module"]], "order": t["order"], "skip_if": t["skip_if"], "interest": t["interest"], "area": t["area"],
                "review": t["review"], "published": True, "learn_minutes": 5 if t["review"] else 6,
                **tr_fields("title", t["title"]), **tr_fields("idea", t["idea"]), **tr_fields("points", t["points"]),
                **tr_fields("check_question", q), **tr_fields("check_options", options), "check_answer": answer})
            keys.append(t["key"])
            for order, task in enumerate(t["tasks"], start=1):
                if task[0] == "content":
                    _, make, layout, channel, headline, cta, caption = task
                    row = {"make": make, "layout": layout, "channel": channel, "ai_kind": "", "minutes": SY.MINUTES[make], "level": "",
                           **tr_fields("headline", headline), **tr_fields("cta", cta), **tr_fields("caption", caption)}
                else:
                    make, kind, channel, minutes, level = task
                    row = {"make": make, "layout": "new", "channel": channel, "ai_kind": kind, "minutes": minutes, "level": level,
                           **tr_fields("headline", blank), **tr_fields("cta", blank), **tr_fields("caption", blank)}
                TopicTask.objects.update_or_create(topic=topic, order=order, defaults=row)
            topic.tasks.filter(order__gt=len(t["tasks"])).delete()
        Topic.objects.exclude(key__in=keys).delete()

        self.stdout.write(self.style.SUCCESS(
            f"Seeded {Question.objects.count()} questions, {Lesson.objects.count()} lessons, "
            f"{ChallengeDay.objects.count()} challenge days, {Topic.objects.count()} topics ({TopicTask.objects.count()} tasks), {Mission.objects.count()} missions, {Plan.objects.count()} plans."))
