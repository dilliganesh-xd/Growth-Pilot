from modeltranslation.translator import TranslationOptions, register

from .models import (ChallengeDay, Module, Topic, TopicTask, Festival, Lesson, LessonExample, Mission, MissionAsset, MissionStep, Pack, PackTask, QuizItem, Week,
                     WeekAction)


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


@register(Pack)
class PackTR(TranslationOptions):
    fields = ("name", "summary")


@register(PackTask)
class PackTaskTR(TranslationOptions):
    fields = ("title", "why", "topic", "message")


@register(Mission)
class MissionTR(TranslationOptions):
    fields = ("title", "subtitle", "goal", "outcome", "learn")


@register(MissionStep)
class MissionStepTR(TranslationOptions):
    fields = ("title", "why", "topic", "message", "have")


@register(MissionAsset)
class MissionAssetTR(TranslationOptions):
    fields = ("title", "summary", "body")


@register(Module)
class ModuleTR(TranslationOptions):
    fields = ("title", "sub")


@register(Topic)
class TopicTR(TranslationOptions):
    fields = ("title", "idea", "points", "video_url", "check_question", "check_options")


@register(TopicTask)
class TopicTaskTR(TranslationOptions):
    fields = ("headline", "cta", "caption")
