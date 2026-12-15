import datetime

from django.conf import settings
from django.core.validators import FileExtensionValidator
from django.db import models

from apps.growth.models import Segment

TIER_CHOICES = [("free", "Free"), ("trial", "7-day free trial"), ("sprint", "1-week Sprint"), ("growth", "Growth plan"),
                ("pro", "Growth Pro")]
TIER_RANK = {"free": 0, "trial": 1, "sprint": 1, "growth": 2, "pro": 3}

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
    ("discovery", "Easy to find"), ("conversion", "Enquiries that buy"), ("repeat_business", "Customers coming back"),
    ("reactivation", "Old customers back"), ("consistency", "Regular marketing"), ("engagement", "Customer care"),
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
    reactivated = models.PositiveIntegerField(null=True, blank=True, help_text="Old customers who bought again this week")
    revenue = models.PositiveIntegerField(null=True, blank=True, help_text="Sales this week in rupees, if the owner tracks it")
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


# --- Weekly Missions: 8 weeks, each ending in one finished result and an asset pack ---

class Mission(models.Model):
    """One week's mission for a business type: learn, do, run, and an asset pack to keep."""

    segment = models.ForeignKey(Segment, on_delete=models.CASCADE, related_name="missions")
    number = models.PositiveSmallIntegerField(help_text="Week 1-8. Each mission opens when the one before it is finished.")
    icon = models.CharField(max_length=30, blank=True)
    minutes = models.PositiveSmallIntegerField(default=45, help_text="About how long the week's work takes")
    published = models.BooleanField(default=True)
    title = models.CharField(max_length=80)
    subtitle = models.CharField(max_length=120, blank=True, help_text="e.g. Sarees, kurtis, bridal, kids")
    goal = models.CharField(max_length=200)
    outcome = models.CharField(max_length=200, help_text="The one finished thing the owner has at the end of the week")
    learn = models.TextField(help_text="Learn: key points, one per line. Beginners read these before the steps open.")
    lesson = models.ForeignKey(Lesson, null=True, blank=True, on_delete=models.SET_NULL, related_name="+",
                               help_text="Optional longer lesson for this week")

    class Meta:
        ordering = ["number"]
        unique_together = [("segment", "number")]

    def __str__(self):
        return f"Week {self.number}: {self.title}"


class MissionStep(models.Model):
    PHASES = [("do", "Do: make it"), ("run", "Run: use it")]
    TOOL_CHOICES = WeekAction.TOOL_CHOICES + [("campaign", "Plan this month's campaign")]
    LEVELS = [("", "Everyone"), ("intermediate", "Intermediate owners only")]

    mission = models.ForeignKey(Mission, on_delete=models.CASCADE, related_name="steps")
    order = models.PositiveSmallIntegerField(default=0)
    phase = models.CharField(max_length=4, choices=PHASES, default="do")
    level = models.CharField(max_length=12, choices=LEVELS, blank=True)
    tool = models.CharField(max_length=10, choices=TOOL_CHOICES, blank=True)
    ai_kind = models.CharField(max_length=20, choices=AI_KIND_CHOICES, blank=True)
    title = models.CharField(max_length=140)
    why = models.CharField(max_length=300)
    topic = models.CharField(max_length=160, blank=True)
    message = models.TextField(blank=True)
    have = models.CharField(max_length=140, blank=True,
                            help_text="Intermediate check: 'I already have ...'. Ticking it skips this step. Blank: cannot be skipped.")

    class Meta:
        ordering = ["order"]


class MissionAsset(models.Model):
    """One item of the week's asset pack. [shop], [city], [products], [best], [slow], [customers],
    [price] and [voice] are filled from the business profile."""

    KINDS = [("doc", "Sheet or guide to copy"), ("scripts", "Scripts or messages"), ("prompts", "Prompt pack"),
             ("tracker", "Tracker (downloads as a spreadsheet)"), ("festivals", "Festival calendar (from Festivals)"),
             ("link", "Opens a screen in the app")]
    LINKS = [("", "None"), ("posters", "Create 3 posters"), ("campaign", "Campaign Studio"), ("month", "My month"),
             ("checkin", "Weekly numbers"), ("content", "My Content Plan")]

    mission = models.ForeignKey(Mission, on_delete=models.CASCADE, related_name="assets")
    order = models.PositiveSmallIntegerField(default=0)
    kind = models.CharField(max_length=10, choices=KINDS, default="doc")
    icon = models.CharField(max_length=30, blank=True)
    title = models.CharField(max_length=80)
    summary = models.CharField(max_length=200, blank=True)
    body = models.TextField(blank=True)
    link = models.CharField(max_length=10, choices=LINKS, blank=True)

    class Meta:
        ordering = ["order"]


class MissionProgress(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="mission_progress")
    mission = models.ForeignKey(Mission, on_delete=models.CASCADE, related_name="+")
    learned = models.BooleanField(default=False)
    checked = models.BooleanField(default=False, help_text="Intermediate check answered")
    done = models.JSONField(default=list)
    skipped = models.JSONField(default=list, help_text="Steps the owner already had")
    started_at = models.DateTimeField(auto_now_add=True)
    completed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        unique_together = [("user", "mission")]


# --- The daily plan: every day is Learn (a short video and points), then 1-3 tasks. Each task is Do (make a
# poster, a short video or a WhatsApp message in the app) and Run (post or send it, then tick it off).
# The day is done when every task is ticked. One habit, the same steps every day.

class Module(models.Model):
    """A block of the syllabus, e.g. "Selling on WhatsApp". The owner's goal decides the order of modules."""
    number = models.PositiveSmallIntegerField(unique=True)
    icon = models.CharField(max_length=30, blank=True)
    title = models.CharField(max_length=80)
    sub = models.CharField(max_length=160, blank=True)

    class Meta:
        ordering = ["number"]

    def __str__(self):
        return f"M{self.number} {self.title}"


class Topic(models.Model):
    """One day of learning: a recorded video, 3 key points, a knowledge check, then 3-4 tasks (Do -> Run)."""
    HAVE = [("", "Never skipped"), ("instagram", "Has Instagram"), ("google", "Has a Google profile"),
            ("whatsapp", "Uses WhatsApp for business"), ("ai", "Already uses AI")]

    key = models.SlugField(unique=True)
    module = models.ForeignKey(Module, on_delete=models.CASCADE, related_name="topics")
    order = models.PositiveSmallIntegerField(default=0, help_text="Order inside its module")
    learn_minutes = models.PositiveSmallIntegerField(default=6, help_text="Video + points + check")
    video_url = models.URLField(blank=True, help_text="The recorded video (YouTube or MP4), per language. Empty shows 'video coming soon'.")
    skip_if = models.CharField(max_length=12, choices=HAVE, blank=True,
                               help_text="Intermediate owners who already have this skip the topic")
    interest = models.CharField(max_length=20, blank=True, help_text="Learning interest that moves this topic earlier")
    area = models.CharField(max_length=24, blank=True, help_text="Growth Score area this topic fixes first when it is the weakest")
    review = models.BooleanField(default=False, help_text="The weekly review day (every 7th day of the path)")
    published = models.BooleanField(default=True)

    title = models.CharField(max_length=120)
    idea = models.CharField(max_length=300, help_text="What the owner learns today, one or two sentences")
    points = models.TextField(help_text="3 key points, one per line")
    check_question = models.CharField(max_length=200, blank=True, help_text="Knowledge check")
    check_options = models.TextField(blank=True, help_text="3 answers, one per line")
    check_answer = models.PositiveSmallIntegerField(default=0, help_text="0-based index of the right answer")

    class Meta:
        ordering = ["module__number", "order"]

    def __str__(self):
        return f"{self.key}: {self.title}"


class TopicTask(models.Model):
    MAKES = [("poster", "Poster"), ("video", "Short video"), ("message", "WhatsApp message"),
             ("text", "AI text (caption, details, replies...)"), ("numbers", "Weekly numbers")]
    LAYOUTS = [("new", "New arrival"), ("style", "Tip / story"), ("offer", "Offer")]
    CHANNELS = [("instagram", "Instagram post"), ("reel", "Instagram Reel"), ("status", "WhatsApp status"),
                ("whatsapp", "WhatsApp to customers"), ("catalog", "WhatsApp catalog"), ("profile", "Instagram / WhatsApp profile"),
                ("google", "Google Business Profile"), ("quick", "WhatsApp quick replies"), ("ads", "A boosted post"),
                ("save", "Saved for later"), ("numbers", "Weekly numbers")]
    LEVELS = [("", "Everyone"), ("more", "Intermediate owners only")]

    topic = models.ForeignKey(Topic, on_delete=models.CASCADE, related_name="tasks")
    order = models.PositiveSmallIntegerField(default=1)
    make = models.CharField(max_length=10, choices=MAKES, default="poster")
    layout = models.CharField(max_length=10, choices=LAYOUTS, default="new", help_text="Posters only")
    channel = models.CharField(max_length=10, choices=CHANNELS, default="instagram")
    ai_kind = models.CharField(max_length=20, choices=AI_KIND_CHOICES, blank=True, help_text="Text tasks: what AI writes")
    minutes = models.PositiveSmallIntegerField(default=8)
    level = models.CharField(max_length=4, choices=LEVELS, blank=True)
    headline = models.CharField(max_length=60, blank=True, help_text="Poster words when AI is off. [products], [best], [shop], [city] are filled in")
    cta = models.CharField(max_length=60, blank=True)
    caption = models.CharField(max_length=400, blank=True, help_text="Caption (or the message) when AI is off")

    class Meta:
        ordering = ["topic", "order"]
        unique_together = [("topic", "order")]

    def __str__(self):
        return f"{self.topic.key} task {self.order}: {self.get_make_display()}"


class UserPath(models.Model):
    """The owner's own order of topics, built from the assessment. Day n of the plan is topics[n-1]."""
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="learning_path")
    topics = models.JSONField(default=list, help_text="Topic keys in order")
    goal = models.CharField(max_length=20, blank=True)
    level = models.CharField(max_length=12, blank=True)
    built_at = models.DateTimeField(auto_now=True)


class DailyProgress(models.Model):
    """One row per day: the lesson, and when the whole day was done (every task ticked)."""
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="daily_progress")
    day = models.PositiveSmallIntegerField()
    learned_at = models.DateTimeField(null=True, blank=True)
    check_correct = models.BooleanField(null=True, blank=True, help_text="Knowledge check: right first time?")
    posted_at = models.DateTimeField(null=True, blank=True, help_text="When the last task of the day was ticked")

    class Meta:
        unique_together = [("user", "day")]
        ordering = ["day"]


class DailyTaskProgress(models.Model):
    """One row per task. Keyed by day and task number, so editing the content keeps the owner's progress."""
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="daily_task_progress")
    day = models.PositiveSmallIntegerField()
    task = models.PositiveSmallIntegerField()
    made_at = models.DateTimeField(null=True, blank=True)
    posted_at = models.DateTimeField(null=True, blank=True)
    made = models.JSONField(default=dict, blank=True, help_text="What the owner made: kind, headline, cta, caption")

    class Meta:
        unique_together = [("user", "day", "task")]
        ordering = ["day", "task"]


class DailyGoal(models.Model):
    """The goal the owner sets right after paying, before Day 1."""
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="daily_goal")
    key = models.CharField(max_length=20)
    target = models.PositiveIntegerField(default=0)
    set_at = models.DateTimeField(auto_now=True)


class DailyReminder(models.Model):
    """The owner's daily reminder: a nudge at their chosen time, and one in the evening if the day is not done.
    Sent by `manage.py send_daily_reminders` (run it every 15 minutes from cron)."""
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="daily_reminder")
    enabled = models.BooleanField(default=True)
    time = models.TimeField(default=datetime.time(9, 0), help_text="Local time (Asia/Kolkata)")
    evening = models.BooleanField(default=True, help_text="Also nudge at 8 pm when today's day is not done")
    last_sent = models.DateField(null=True, blank=True)
    last_evening = models.DateField(null=True, blank=True)
    last_monday = models.DateField(null=True, blank=True, help_text="Last 'your week plan is ready' message")
    last_sunday = models.DateField(null=True, blank=True, help_text="Last 'add this week's numbers' message")
    last_festival = models.PositiveIntegerField(null=True, blank=True, help_text="Festival id of the last festival message")
    last_checkin = models.DateField(null=True, blank=True, help_text="Last monthly check-in message")
    last_post = models.DateField(null=True, blank=True, help_text="Last 'you planned a post today' message")
    last_trial = models.DateField(null=True, blank=True, help_text="Last 'your free trial ends tomorrow' message")
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.user} at {self.time:%H:%M}"


class WeekPlan(models.Model):
    """Grow mode: the owner's plan for one week (apps/learning/weekly_plan.py). Items are made on the
    first look of the week and ticked as the owner does them."""
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="week_plans")
    week_start = models.DateField(help_text="Monday of the week")
    tier = models.CharField(max_length=12, default="growth")
    items = models.JSONField(default=list, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-week_start"]
        unique_together = [("user", "week_start")]

    def __str__(self):
        return f"{self.user} week of {self.week_start}"


class PushSubscription(models.Model):
    """A phone or browser that agreed to get Growth Pilot notifications (Web Push)."""
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="push_subscriptions")
    endpoint = models.URLField(max_length=600, unique=True)
    p256dh = models.CharField(max_length=200)
    auth = models.CharField(max_length=100)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.user} push"


class ReadyPack(models.Model):
    """Ready every morning (apps/learning/ready.py): the day's post, Status and customer message for one owner."""
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="ready_packs")
    date = models.DateField()
    language = models.CharField(max_length=5, default="en")
    theme = models.CharField(max_length=12)
    product = models.CharField(max_length=120, blank=True)
    festival = models.ForeignKey(Festival, null=True, blank=True, on_delete=models.SET_NULL)
    words = models.JSONField(default=dict, help_text="headline, cta, caption, status, message, tip")
    shared = models.JSONField(default=list, blank=True, help_text="What the owner shared: post, status, message")
    rewrites = models.PositiveSmallIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-date"]
        unique_together = [("user", "date")]

    def __str__(self):
        return f"{self.user} {self.date} {self.theme}"
