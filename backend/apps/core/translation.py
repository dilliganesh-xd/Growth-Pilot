from modeltranslation.translator import TranslationOptions, register

from .models import Story


@register(Story)
class StoryTR(TranslationOptions):
    fields = ("quote", "result_label", "result_period")
