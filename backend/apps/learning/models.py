from django.conf import settings
from django.core.validators import FileExtensionValidator
from django.db import models

from apps.growth.models import Segment

TIER_CHOICES = [("free", "Free"), ("sprint", "1-week Sprint"), ("growth", "Growth plan"), ("pro", "Growth Pro")]
TIER_RANK = {"free": 0, "sprint": 1, "growth": 2, "pro": 3}

AI_KIND_CHOICES = [
    ("", "None"),
    ("posts", "3 posts: show, help, sell"),
    ("caption", "Post caption"),
    ("offer", "Offer message"),
    ("followup", "Follow-up messages"),
    ("replies", "WhatsApp quick replies"),
    ("reel", "Reel script"),
    ("description", "Product description"),
    ("complaint", "Reply to a complaint"),
    ("profile", "Business profile & audience"),
    ("plan", "Monthly marketing plan"),
]


class Week(models.Model):
    segment = models.ForeignKey(Segment, on_delete=models.CASCADE, related_name="weeks")
    number = models.PositiveSmallIntegerField()
    title = models.CharField(max_length=120)
    goal = models.CharField(max_length=240, blank=True)

    class Meta:
        ordering = ["number"]
        unique_together = [("segment", "number")]

    def __str__(self):
        return f"Week {self.number}: {self.title}"


class Lesson(models.Model):
    """Short lesson: Learn, See, Try, Use it for your business, Save."""

    segment = models.ForeignKey(Segment, on_delete=models.CASCADE, related_name="lessons")
    week = models.ForeignKey(Week, null=True, blank=True, on_delete=models.SET_NULL, related_name="lessons")
    slug = models.SlugField()
    order = models.PositiveSmallIntegerField(default=0)
    minutes = models.PositiveSmallIntegerField(default=6)
    min_tier = models.CharField(max_length=10, choices=TIER_CHOICES, default="growth")
    published = models.BooleanField(default=True)

    title = models.CharField(max_length=140)
    summary = models.CharField(max_length=240, blank=True)
    # Learn
    why = models.CharField(max_length=300, help_text="Why it matters, one or two sentences")
    idea = models.CharField(max_length=300, help_text="The one idea of this lesson")
    points = models.TextField(help_text="Key points, one per line")
    # Picture (shown in Learn) and video (shown in See). Both optional.
    image = models.FileField(
        upload_to="lessons/", blank=True,
        validators=[FileExtensionValidator(["jpg", "jpeg", "png", "webp", "gif"])],
        help_text="Picture shown in the Learn step: jpg, png or webp, ideally under 500 KB")
    image_alt = models.CharField(max_length=160, blank=True, help_text="What the picture shows, in a few words")
    video_url = models.URLField(
        blank=True, help_text="Shown in the See step: a YouTube link (normal or Shorts) or a link to an .mp4 file")
    # See: LessonExample rows
    # Try
    try_prompt = models.CharField(max_length=200, blank=True)
    try_choices = models.CharField(max_length=200, blank=True, help_text="Answer choices, comma separated")
    # Use it
    ai_kind = models.CharField(max_length=20, choices=AI_KIND_CHOICES, blank=True)
    use_prompt = models.CharField(max_length=300, blank=True)
    use_input_label = models.CharField(max_length=80, blank=True)
    use_input_placeholder = models.CharField(max_length=120, blank=True)
    # Save
    save_text = models.CharField(max_length=240, blank=True)

    class Meta:
        ordering = ["order"]
        unique_together = [("segment", "slug")]

    def __str__(self):
        return f"{self.order}. {self.title}"


class LessonExample(models.Model):
    lesson = models.ForeignKey(Lesson, on_delete=models.CASCADE, related_name="examples")
    tag = models.CharField(max_length=40)
    text = models.CharField(max_length=300)
    order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["order"]


class QuizItem(models.Model):
    lesson = models.ForeignKey(Lesson, on_delete=models.CASCADE, related_name="quiz")
    text = models.CharField(max_length=240)
    correct = models.PositiveSmallIntegerField(help_text="0-based index into the lesson's answer choices")
    explanation = models.CharField(max_length=240, blank=True)
    order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["order"]


class ChallengeDay(models.Model):
    segment = models.ForeignKey(Segment, on_delete=models.CASCADE, related_name="challenge_days")
    day = models.PositiveSmallIntegerField()
    week = models.PositiveSmallIntegerField(default=1, help_text="Week 1 is the 7-day challenge. Weeks 2-4 need the Growth plan.")
    lesson = models.ForeignKey(
        "Lesson", null=True, blank=True, on_delete=models.SET_NULL, related_name="days",
        help_text="The short lesson done first on this day. The lesson opens when this day opens.")
    minutes = models.PositiveSmallIntegerField(default=10)
    title = models.CharField(max_length=120)
    why = models.CharField(max_length=300)
    steps = models.TextField(help_text="One step per line")
    ai_kind = models.CharField(max_length=20, choices=AI_KIND_CHOICES, blank=True)
    ai_label = models.CharField(max_length=80, blank=True, help_text="Button text for the AI helper")
    result = models.CharField(max_length=200, blank=True, help_text="What the owner will have at the end of the day")

    class Meta:
        ordering = ["day"]
        unique_together = [("segment", "day")]

    def __str__(self):
        return f"Day {self.day}: {self.title}"


class LessonProgress(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="lesson_progress")
    lesson = models.ForeignKey(Lesson, on_delete=models.CASCADE)
    step = models.PositiveSmallIntegerField(default=0)
    quiz_correct = models.PositiveSmallIntegerField(default=0)
    started_at = models.DateTimeField(auto_now_add=True)
    completed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        unique_together = [("user", "lesson")]


class ChallengeRun(models.Model):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="challenge")
    started_at = models.DateTimeField(auto_now_add=True)
    completed_at = models.DateTimeField(null=True, blank=True)


class ChallengeDayDone(models.Model):
    run = models.ForeignKey(ChallengeRun, on_delete=models.CASCADE, related_name="days_done")
    day = models.PositiveSmallIntegerField()
    note = models.CharField(max_length=300, blank=True)
    done_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = [("run", "day")]
        ordering = ["day"]


class ContentItem(models.Model):
    """Something the owner saved to post or send: their content plan."""

    KIND_CHOICES = [(k, v) for k, v in AI_KIND_CHOICES if k]

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="content_items")
    kind = models.CharField(max_length=20, choices=KIND_CHOICES)
    label = models.CharField(max_length=60, blank=True)
    text = models.TextField()
    source = models.CharField(max_length=60, blank=True, help_text="lesson:<slug>, challenge:<day> or studio")
    planned_for = models.DateField(null=True, blank=True)
    done = models.BooleanField(default=False)
    worked = models.BooleanField(default=False, help_text="The owner marked it as one that brought enquiries or sales")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["done", "planned_for", "-created_at"]


# --- Campaign Studio: plan, create, run and review one campaign every 4 weeks ---

AREA_CHOICES = [
    ("online_presence", "Easy to find"), ("social_media", "Social media"), ("customer_followup", "Follow-up"),
    ("offers_promotions", "Offers"), ("repeat_business", "Customers coming back"), ("ai_usage", "Using AI"),
]


class WeekAction(models.Model):
    """One task a monthly campaign can include (the template library). The campaign picks them by goal."""

    TOOL_CHOICES = [
        ("", "AI helper (ai_kind) or a simple tick"), ("posters", "Create 3 posters"), ("pack", "Festival pack"),
        ("message", "Fixed message to copy"), ("numbers", "Weekly numbers"), ("review", "Monthly review"),
    ]

    key = models.SlugField(unique=True)
    area = models.CharField(max_length=20, choices=AREA_CHOICES)
    ai_kind = models.CharField(max_length=20, choices=AI_KIND_CHOICES, blank=True)
    tool = models.CharField(max_length=10, choices=TOOL_CHOICES, blank=True)
    title = models.CharField(max_length=120)
    why = models.CharField(max_length=240)
    topic = models.CharField(max_length=160, blank=True, help_text="What the AI helper writes about, if not the main product")
    message = models.TextField(blank=True, help_text="For tool 'message': the text to copy. [name] and [link] are filled in by the owner")
    order = models.PositiveSmallIntegerField(default=0)
    active = models.BooleanField(default=True)

    class Meta:
        ordering = ["order"]

    def __str__(self):
        return self.title


class Festival(models.Model):
    """Festivals and seasons. A campaign adds a festival pack when one falls inside it."""

    name = models.CharField(max_length=80)
    date = models.DateField()
    offer_topic = models.CharField(max_length=160, help_text="What the AI helper writes about, e.g. Diwali offer on silk sarees")

    class Meta:
        ordering = ["date"]

    def __str__(self):
        return f"{self.name} ({self.date})"


class Campaign(models.Model):
    """One 4-week campaign: week 1 plan, week 2 create, week 3 run, week 4 improve. Starts on a Monday."""

    GOALS = [("orders", "More orders"), ("walkins", "More walk-ins"), ("slow_stock", "Clear slow stock")]

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="campaigns")
    start = models.DateField(help_text="Monday")
    goal = models.CharField(max_length=12, choices=GOALS)
    festival = models.ForeignKey(Festival, null=True, blank=True, on_delete=models.SET_NULL)
    weeks = models.JSONField(default=list, help_text="4 lists of tasks")
    orders_inr = models.PositiveIntegerField(null=True, blank=True, help_text="The owner's sales total for these 4 weeks")
    reviewed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-start"]
        unique_together = [("user", "start")]

    @property
    def end(self):
        import datetime
        return self.start + datetime.timedelta(days=27)


class WeekResult(models.Model):
    """The owner's own numbers for the last 7 days, from the weekly check-in."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="week_results")
    week_start = models.DateField(help_text="Monday of the week it was reported")
    enquiries = models.PositiveIntegerField(null=True, blank=True)
    sales = models.PositiveIntegerField(null=True, blank=True)
    repeat_customers = models.PositiveIntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-week_start"]
        unique_together = [("user", "week_start")]


# --- Business Packs: one-time template sets (Festival, 30-Day Instagram, Google Booster, ...) ---

class Pack(models.Model):
    """A set of ready tasks sold once. Its price lives on the Plan with the same code (kind "pack")."""

    code = models.SlugField(unique=True, help_text="Same as the Plan code that sells it")
    icon = models.CharField(max_length=30, blank=True)
    name = models.CharField(max_length=80)
    summary = models.CharField(max_length=200)
    included_in = models.CharField(max_length=10, choices=TIER_CHOICES, blank=True,
                                   help_text="Plans from this tier up get it without buying")
    festivals = models.BooleanField(default=False, help_text="Adds a festival pack task for each festival in the next 120 days")
    coming_soon = models.BooleanField(default=False)
    order = models.PositiveSmallIntegerField(default=0)
    active = models.BooleanField(default=True)

    class Meta:
        ordering = ["order"]

    def __str__(self):
        return self.name


class PackTask(models.Model):
    pack = models.ForeignKey(Pack, on_delete=models.CASCADE, related_name="tasks")
    order = models.PositiveSmallIntegerField(default=0)
    tool = models.CharField(max_length=10, choices=WeekAction.TOOL_CHOICES, blank=True)
    ai_kind = models.CharField(max_length=20, choices=AI_KIND_CHOICES, blank=True)
    title = models.CharField(max_length=140)
    why = models.CharField(max_length=240)
    topic = models.CharField(max_length=160, blank=True)
    message = models.TextField(blank=True)

    class Meta:
        ordering = ["order"]


class PackOwnership(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="packs")
    pack = models.ForeignKey(Pack, on_delete=models.CASCADE, related_name="owners")
    order = models.ForeignKey("billing.Order", null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = [("user", "pack")]


class PackProgress(models.Model):
    """Ticked pack tasks, kept for owners who bought the pack or have it in their plan."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="pack_progress")
    pack = models.ForeignKey(Pack, on_delete=models.CASCADE, related_name="+")
    done = models.JSONField(default=list)

    class Meta:
        unique_together = [("user", "pack")]
