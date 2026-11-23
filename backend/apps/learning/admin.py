from django.contrib import admin
from modeltranslation.admin import TranslationAdmin, TranslationStackedInline, TranslationTabularInline

from .models import (ReadyPack, Campaign, ChallengeDay, ContentItem, DailyGoal, DailyReminder, DailyProgress, DailyTaskProgress, Module, Topic, TopicTask, UserPath, Festival, Lesson, LessonExample, LessonProgress, Mission, MissionAsset,
                     MissionProgress, MissionStep, Pack, PackOwnership, PackTask, QuizItem, Week, WeekAction, WeekResult)


@admin.register(Week)
class WeekAdmin(TranslationAdmin):
    list_display = ("number", "title", "segment")
    list_filter = ("segment",)


class ExampleInline(TranslationTabularInline):
    model = LessonExample
    extra = 0


class QuizInline(TranslationStackedInline):
    model = QuizItem
    extra = 0


@admin.register(Lesson)
class LessonAdmin(TranslationAdmin):
    list_display = ("order", "title", "week", "min_tier", "minutes", "published")
    list_display_links = ("title",)
    list_editable = ("min_tier", "published")
    list_filter = ("segment", "week", "min_tier")
    fieldsets = (
        (None, {"fields": ("segment", "week", "slug", "order", "minutes", "min_tier", "published", "title", "summary")}),
        ("1. Learn", {"fields": ("why", "idea", "points", "image", "image_alt")}),
        ("2. See (examples below)", {"fields": ("video_url",)}),
        ("3. Try (quiz below)", {"fields": ("try_prompt", "try_choices")}),
        ("4. Use it for your business", {"fields": ("ai_kind", "use_prompt", "use_input_label", "use_input_placeholder")}),
        ("5. Save", {"fields": ("save_text",)}),
    )
    inlines = [ExampleInline, QuizInline]


@admin.register(ChallengeDay)
class ChallengeDayAdmin(TranslationAdmin):
    list_display = ("day", "week", "title", "lesson", "segment", "ai_kind", "minutes")
    list_filter = ("segment", "week")


@admin.register(LessonProgress)
class LessonProgressAdmin(admin.ModelAdmin):
    list_display = ("user", "lesson", "step", "completed_at")
    list_filter = ("lesson",)


@admin.register(ContentItem)
class ContentItemAdmin(admin.ModelAdmin):
    list_display = ("user", "kind", "label", "planned_for", "done", "created_at")
    list_filter = ("kind", "done")
    search_fields = ("user__phone", "text")


@admin.register(WeekAction)
class WeekActionAdmin(TranslationAdmin):
    list_display = ("order", "title", "area", "ai_kind", "tool", "active")
    list_display_links = ("title",)
    list_editable = ("active",)
    list_filter = ("area", "active")


@admin.register(Festival)
class FestivalAdmin(TranslationAdmin):
    list_display = ("name", "date", "offer_topic")
    date_hierarchy = "date"


@admin.register(WeekResult)
class WeekResultAdmin(admin.ModelAdmin):
    list_display = ("user", "week_start", "enquiries", "sales", "repeat_customers")
    search_fields = ("user__phone",)


@admin.register(Campaign)
class CampaignAdmin(admin.ModelAdmin):
    list_display = ("user", "start", "goal", "festival", "orders_inr", "reviewed_at")
    list_filter = ("goal",)
    search_fields = ("user__phone",)


class PackTaskInline(TranslationStackedInline):
    model = PackTask
    extra = 0


@admin.register(Pack)
class PackAdmin(TranslationAdmin):
    list_display = ("order", "name", "code", "included_in", "festivals", "coming_soon", "active")
    list_display_links = ("name",)
    list_editable = ("coming_soon", "active")
    inlines = [PackTaskInline]


@admin.register(PackOwnership)
class PackOwnershipAdmin(admin.ModelAdmin):
    list_display = ("user", "pack", "order", "created_at")
    search_fields = ("user__phone",)


class MissionStepInline(TranslationStackedInline):
    model = MissionStep
    extra = 0


class MissionAssetInline(TranslationStackedInline):
    model = MissionAsset
    extra = 0


@admin.register(Mission)
class MissionAdmin(TranslationAdmin):
    list_display = ("number", "title", "segment", "minutes", "published")
    list_display_links = ("title",)
    list_editable = ("published",)
    list_filter = ("segment",)
    fieldsets = (
        (None, {"fields": ("segment", "number", "icon", "minutes", "published", "title", "subtitle", "goal", "outcome")}),
        ("Learn", {"fields": ("learn", "lesson")}),
    )
    inlines = [MissionStepInline, MissionAssetInline]


@admin.register(MissionProgress)
class MissionProgressAdmin(admin.ModelAdmin):
    list_display = ("user", "mission", "learned", "checked", "started_at", "completed_at")
    list_filter = ("mission",)
    search_fields = ("user__phone",)


@admin.register(Module)
class ModuleAdmin(TranslationAdmin):
    list_display = ("number", "title", "topic_count")

    @admin.display(description="Topics")
    def topic_count(self, obj):
        return obj.topics.count()


class TopicTaskInline(TranslationStackedInline):
    model = TopicTask
    extra = 0
    fields = ("order", "make", "ai_kind", "layout", "channel", "minutes", "level", "headline", "cta", "caption")


@admin.register(Topic)
class TopicAdmin(TranslationAdmin):
    list_display = ("key", "title", "module", "order", "has_video", "task_count", "published")
    list_display_links = ("title",)
    list_editable = ("published",)
    list_filter = ("module", "review")
    inlines = [TopicTaskInline]
    fieldsets = (
        (None, {"fields": ("key", "module", "order", "published", "review", "title")}),
        ("Learn", {"fields": ("video_url", "learn_minutes", "idea", "points")}),
        ("Knowledge check", {"fields": ("check_question", "check_options", "check_answer")}),
        ("Who gets it first", {"fields": ("skip_if", "interest", "area")}),
    )

    @admin.display(boolean=True, description="Video")
    def has_video(self, obj):
        return bool(obj.video_url)

    @admin.display(description="Tasks")
    def task_count(self, obj):
        return obj.tasks.count()


@admin.register(UserPath)
class UserPathAdmin(admin.ModelAdmin):
    list_display = ("user", "goal", "level", "built_at")
    readonly_fields = ("topics",)


@admin.register(DailyGoal)
class DailyGoalAdmin(admin.ModelAdmin):
    list_display = ("user", "key", "target", "set_at")


@admin.register(DailyProgress)
class DailyProgressAdmin(admin.ModelAdmin):
    list_display = ("user", "day", "learned_at", "posted_at")
    list_filter = ("day",)


@admin.register(DailyTaskProgress)
class DailyTaskProgressAdmin(admin.ModelAdmin):
    list_display = ("user", "day", "task", "made_at", "posted_at")
    list_filter = ("day",)


@admin.register(DailyReminder)
class DailyReminderAdmin(admin.ModelAdmin):
    list_display = ("user", "enabled", "time", "evening", "last_sent", "last_evening")
    list_filter = ("enabled", "evening")
    search_fields = ("user__phone", "user__name")


@admin.register(ReadyPack)
class ReadyPackAdmin(admin.ModelAdmin):
    list_display = ("user", "date", "theme", "product", "language", "shared", "rewrites")
    list_filter = ("theme", "date", "language")
    search_fields = ("user__phone", "user__first_name", "product")
    readonly_fields = ("user", "date", "language", "theme", "product", "festival", "words", "shared", "rewrites", "created_at")
