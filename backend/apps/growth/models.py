from django.conf import settings
from django.core.validators import FileExtensionValidator
from django.db import models

# The six Growth Score dimensions (Growth Pilot spec, section 2) and their weights in the overall score.
AREAS = [
    ("discovery", "Social discovery"),
    ("conversion", "Enquiry conversion"),
    ("repeat_business", "Repeat business"),
    ("reactivation", "Customer reactivation"),
    ("consistency", "Marketing consistency"),
    ("engagement", "Customer engagement"),
]
AREA_KEYS = [k for k, _ in AREAS]
AREA_WEIGHTS = {"discovery": 0.20, "conversion": 0.25, "repeat_business": 0.15,
                "reactivation": 0.15, "consistency": 0.15, "engagement": 0.10}


class Segment(models.Model):
    """A business type. Only open segments can take the interview."""

    slug = models.SlugField(unique=True)
    name = models.CharField(max_length=80)
    is_open = models.BooleanField(default=False)
    order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["order"]

    def __str__(self):
        return self.name


class Question(models.Model):
    KIND_CHOICES = [("single", "Pick one"), ("multi", "Pick several"), ("text", "Free text")]

    key = models.SlugField(unique=True, help_text="Stable id used by the scoring and profile code")
    order = models.PositiveSmallIntegerField(default=0)
    kind = models.CharField(max_length=10, choices=KIND_CHOICES, default="single")
    text = models.CharField(max_length=300)
    hint = models.CharField(max_length=200, blank=True)
    is_scored = models.BooleanField(default=False, help_text="Answers feed the Growth Score")
    in_checkin = models.BooleanField(default=False, help_text="Asked again in the weekly check-in")
    allow_other_text = models.BooleanField(default=False)
    active = models.BooleanField(default=True)

    class Meta:
        ordering = ["order"]

    def __str__(self):
        return f"{self.order}. {self.key}"


class Option(models.Model):
    question = models.ForeignKey(Question, on_delete=models.CASCADE, related_name="options")
    value = models.SlugField()
    label = models.CharField(max_length=120)
    reaction = models.CharField(max_length=200, blank=True, help_text="Optional coach reply after this answer")
    points = models.JSONField(default=dict, blank=True, help_text='Score per area, 0-100, e.g. {"social_media": 60}')
    order = models.PositiveSmallIntegerField(default=0)
    is_open = models.BooleanField(default=True, help_text="Closed options show as 'Soon' (used for business types)")

    class Meta:
        ordering = ["order"]
        unique_together = [("question", "value")]

    def __str__(self):
        return f"{self.question.key}: {self.value}"


class Business(models.Model):
    """What the coach remembers about one owner's business."""

    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="business")
    segment = models.ForeignKey(Segment, null=True, blank=True, on_delete=models.SET_NULL)
    business_type = models.CharField(max_length=80, blank=True,
                                     help_text="The owner's own words for the business type, when they picked Other")
    city = models.CharField(max_length=80, blank=True)
    products = models.CharField(max_length=200, blank=True)
    customers = models.CharField(max_length=200, blank=True)
    channels = models.CharField(max_length=200, blank=True)
    posting_frequency = models.CharField(max_length=80, blank=True)
    price_range = models.CharField(max_length=120, blank=True)
    best_sellers = models.CharField(max_length=200, blank=True)
    slow_movers = models.CharField(max_length=200, blank=True)
    brand_voice = models.CharField(max_length=200, blank=True)
    goal = models.CharField(max_length=200, blank=True)
    LEVELS = [("", "Decide from the Growth Score"), ("beginner", "Beginner"), ("intermediate", "Intermediate")]
    level = models.CharField(max_length=12, choices=LEVELS, blank=True,
                             help_text="Beginners learn first; intermediate owners can skip lessons and go straight to campaigns")
    shop_name = models.CharField(max_length=120, blank=True)
    stage = models.CharField(max_length=80, blank=True, help_text="Business stage, e.g. Growing (1 to 3 years)")
    skill_level = models.CharField(max_length=120, blank=True, help_text="Digital skill level from the assessment")
    interests = models.CharField(max_length=300, blank=True, help_text="Learning interests from the assessment")
    brand_primary = models.CharField(max_length=7, blank=True, help_text="Brand colour 1, e.g. #5B3FD6")
    brand_secondary = models.CharField(max_length=7, blank=True, help_text="Brand colour 2, e.g. #F5B83D")
    brand_tagline = models.CharField(max_length=80, blank=True)
    brand_logo = models.FileField(upload_to="logos/", blank=True,
                                  validators=[FileExtensionValidator(["png", "jpg", "jpeg", "webp"])])
    brand_theme = models.CharField(max_length=12, blank=True, choices=[
        ("elegant", "Elegant"), ("bold", "Bold sale"), ("minimal", "Minimal"), ("festive", "Festive")],
        help_text="The poster style the owner likes best")
    contact_phone = models.CharField(max_length=15, blank=True, help_text="Mobile / WhatsApp number shown on posters")
    contact_email = models.EmailField(max_length=120, blank=True)
    instagram_handle = models.CharField(max_length=40, blank=True, help_text="Without the @")
    order_value = models.PositiveIntegerField(null=True, blank=True,
                                              help_text="The owner's usual order in rupees (empty: a typical order for the business type)")
    notes = models.TextField(blank=True, help_text="What the owner told the coach in their own words")
    memory_summary = models.TextField(blank=True, help_text="Short summary the coach keeps up to date")
    followup_question = models.CharField(max_length=300, blank=True, help_text="The coach's follow-up question in the interview")
    interview_completed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    @property
    def kind(self):
        """What the business is, for the AI: the owner's own words for Other, else the business type."""
        if self.business_type and (self.segment is None or self.segment.slug == "other"):
            return self.business_type
        return self.segment.name if self.segment else ""

    class Meta:
        verbose_name_plural = "Businesses"

    def __str__(self):
        return f"{self.user} - {self.segment or 'no segment'}"

    EDITABLE_FIELDS = [
        "shop_name", "city", "stage", "products", "customers", "price_range", "best_sellers",
        "slow_movers", "channels", "posting_frequency", "skill_level", "interests", "brand_voice", "goal", "notes",
    ]
    BRAND_FIELDS = ["brand_primary", "brand_secondary", "brand_tagline", "brand_theme", "contact_phone", "contact_email", "instagram_handle"]
    BRAND_THEMES = ["elegant", "bold", "minimal", "festive"]


class Answer(models.Model):
    business = models.ForeignKey(Business, on_delete=models.CASCADE, related_name="answers")
    question = models.ForeignKey(Question, on_delete=models.CASCADE)
    values = models.JSONField(default=list, blank=True)
    text = models.CharField(max_length=500, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = [("business", "question")]


class ScoreSnapshot(models.Model):
    SOURCE_CHOICES = [("interview", "Interview"), ("checkin", "Weekly check-in")]

    business = models.ForeignKey(Business, on_delete=models.CASCADE, related_name="scores")
    overall = models.PositiveSmallIntegerField()
    areas = models.JSONField(default=dict)
    opportunity = models.JSONField(default=dict, blank=True,
                                   help_text="The Revenue Opportunity Map at this point (report.opportunities), kept to compare with actual results")
    source = models.CharField(max_length=20, choices=SOURCE_CHOICES, default="interview")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class FocusItem(models.Model):
    """A recommendation rule: shown when its area is weak, ranked higher when it matches the owner's challenge."""

    key = models.SlugField(unique=True)
    area = models.CharField(max_length=30, choices=AREAS)
    threshold = models.PositiveSmallIntegerField(default=65, help_text="Recommend when the area score is below this")
    challenges = models.CharField(max_length=200, blank=True, help_text="Comma-separated challenge values that boost this item")
    title = models.CharField(max_length=120)
    body = models.CharField(max_length=400)
    priority = models.PositiveSmallIntegerField(default=0, help_text="Tie breaker, higher first")
    active = models.BooleanField(default=True)

    class Meta:
        ordering = ["-priority"]

    def __str__(self):
        return self.key


class Tool(models.Model):
    """A third-party tool recommended to a segment."""

    segment = models.ForeignKey(Segment, on_delete=models.CASCADE, related_name="tools")
    name = models.CharField(max_length=80)
    best_for = models.CharField(max_length=160)
    description = models.CharField(max_length=300)
    url = models.URLField(blank=True)
    icon = models.CharField(max_length=40, blank=True, help_text="Icon key used by the app")
    is_later = models.BooleanField(default=False, help_text="Shown as 'Later' until the basics are in place")
    order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["order"]

    def __str__(self):
        return self.name
