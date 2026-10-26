from modeltranslation.translator import TranslationOptions, register

from .models import ChallengeDay, Festival, Lesson, LessonExample, QuizItem, Week, WeekAction


@register(Week)
class WeekTR(TranslationOptions):
    fields = ("title", "goal")


@register(Lesson)
class LessonTR(TranslationOptions):
    fields = ("title", "summary", "why", "idea", "points", "image_alt", "try_prompt", "try_choices",
              "use_prompt", "use_input_label", "use_input_placeholder", "save_text")


@register(LessonExample)
class LessonExampleTR(TranslationOptions):
    fields = ("tag", "text")


@register(QuizItem)
class QuizItemTR(TranslationOptions):
    fields = ("text", "explanation")


@register(ChallengeDay)
class ChallengeDayTR(TranslationOptions):
    fields = ("title", "why", "steps", "ai_label", "result")


@register(WeekAction)
class WeekActionTR(TranslationOptions):
    fields = ("title", "why", "topic", "message")


@register(Festival)
class FestivalTR(TranslationOptions):
    fields = ("name", "offer_topic")
