from django.contrib import admin
from modeltranslation.admin import TranslationAdmin, TranslationTabularInline

from .models import Answer, Business, FocusItem, Option, Question, ScoreSnapshot, Segment, Tool


@admin.register(Segment)
class SegmentAdmin(TranslationAdmin):
    list_display = ("name", "slug", "is_open", "order")
    list_editable = ("is_open", "order")


class OptionInline(TranslationTabularInline):
    model = Option
    extra = 0
    fields = ("order", "value", "label", "reaction", "points", "is_open")


@admin.register(Question)
class QuestionAdmin(TranslationAdmin):
    list_display = ("order", "key", "text", "kind", "is_scored", "in_checkin", "active")
    list_display_links = ("key", "text")
    list_editable = ("active",)
    inlines = [OptionInline]


@admin.register(FocusItem)
class FocusItemAdmin(TranslationAdmin):
    list_display = ("key", "area", "threshold", "challenges", "priority", "active")
    list_editable = ("threshold", "priority", "active")


@admin.register(Tool)
class ToolAdmin(TranslationAdmin):
    list_display = ("name", "segment", "is_later", "order")
    list_editable = ("is_later", "order")


class AnswerInline(admin.TabularInline):
    model = Answer
    extra = 0
    readonly_fields = ("question", "values", "text", "updated_at")
    can_delete = False


class ScoreInline(admin.TabularInline):
    model = ScoreSnapshot
    extra = 0
    readonly_fields = ("overall", "areas", "source", "created_at")
    can_delete = False


@admin.register(Business)
class BusinessAdmin(admin.ModelAdmin):
    list_display = ("user", "segment", "city", "latest_score", "interview_completed_at")
    list_filter = ("segment", "user__arm")
    search_fields = ("user__phone", "user__name", "city", "shop_name")
    readonly_fields = ("user", "interview_completed_at", "created_at", "updated_at")
    inlines = [ScoreInline, AnswerInline]

    @admin.display(description="Score")
    def latest_score(self, obj):
        s = obj.scores.first()
        return s.overall if s else "-"
