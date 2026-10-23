from django.contrib import admin
from modeltranslation.admin import TranslationAdmin, TranslationStackedInline, TranslationTabularInline

from .models import ChallengeDay, ContentItem, Lesson, LessonExample, LessonProgress, QuizItem, Week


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
