from modeltranslation.translator import TranslationOptions, register

from .models import FocusItem, Option, Question, Segment, Tool


@register(Segment)
class SegmentTR(TranslationOptions):
    fields = ("name",)


@register(Question)
class QuestionTR(TranslationOptions):
    fields = ("text", "hint")


@register(Option)
class OptionTR(TranslationOptions):
    fields = ("label", "reaction")


@register(FocusItem)
class FocusItemTR(TranslationOptions):
    fields = ("title", "body")


@register(Tool)
class ToolTR(TranslationOptions):
    fields = ("best_for", "description")
