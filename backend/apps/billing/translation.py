from modeltranslation.translator import TranslationOptions, register

from .models import Plan


@register(Plan)
class PlanTR(TranslationOptions):
    fields = ("name", "tagline", "features", "badge")
