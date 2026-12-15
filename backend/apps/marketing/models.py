"""Growth Pilot v2: from one line to a WhatsApp lead.

    AdCampaign    an AI-built Click-to-WhatsApp ad: words, audience, budget, status and the owner's results
    TrackedLink   a short link (/w/<code>) that opens the owner's WhatsApp and counts each click
    Lead          one customer enquiry, with status and follow-up date
    EnquiryPage   the business's public page (/p/<slug>) with an enquiry form; each form is a lead
    ProductPhoto  the owner's product photos, kept on the server so ads can be sent to Meta
    AdCreative    a poster or reel made for one ad (drawn on the phone, uploaded); the chosen one runs
    MetaConnection the owner's Facebook connection: their ad account, Page and WhatsApp number
    AdDay         an ad's running totals at the end of a day, so a week's spend and chats can be counted
    AdAction      the activity log of the Meta Ads Connector: who (owner, AI, staff) did what to which ad, and alerts
    ApprovalRequest  a launch, resume or budget rise asked for by the AI or staff, waiting for the owner
    ConnectorKey  a staff member's key for the MCP server (only a hash is stored)
    StudioJob     one AI poster or short video made by Gemini from the owner's photos, logo and business
"""
import secrets
import string

from django.conf import settings
from django.db import models

CODE_CHARS = string.ascii_lowercase + string.digits


def new_code(n=7):
    return "".join(secrets.choice(CODE_CHARS) for _ in range(n))


class AdCampaign(models.Model):
    OBJECTIVES = [("messages", "Get WhatsApp messages"), ("leads", "Get enquiries"), ("traffic", "Visit my page")]
    STATUS = [("draft", "Draft"), ("launched", "Running"), ("paused", "Paused"), ("ended", "Ended")]
    GENDERS = [("all", "Everyone"), ("women", "Women"), ("men", "Men")]

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="ad_campaigns")
    line = models.CharField(max_length=300, blank=True, help_text="What the owner typed")
    product = models.CharField(max_length=120, blank=True)
    objective = models.CharField(max_length=10, choices=OBJECTIVES, default="messages")
    language = models.CharField(max_length=5, default="en")
    headline = models.CharField(max_length=80)
    primary_text = models.TextField()
    poster_headline = models.CharField(max_length=40)
    poster_cta = models.CharField(max_length=40)
    offer = models.CharField(max_length=60, blank=True, help_text="Only what the owner typed")
    whatsapp_text = models.CharField(max_length=200, help_text="The first message the customer sends")
    location = models.CharField(max_length=80, blank=True)
    radius_km = models.PositiveSmallIntegerField(default=10)
    age_min = models.PositiveSmallIntegerField(default=18)
    age_max = models.PositiveSmallIntegerField(default=45)
    gender = models.CharField(max_length=6, choices=GENDERS, default="all")
    interests = models.JSONField(default=list, blank=True)
    platforms = models.JSONField(default=list, blank=True, help_text="facebook, instagram")
    daily_budget = models.PositiveIntegerField(default=300, help_text="Rupees per day")
    days = models.PositiveSmallIntegerField(default=7)
    start_date = models.DateField(null=True, blank=True)
    status = models.CharField(max_length=10, choices=STATUS, default="draft")
    launch_mode = models.CharField(max_length=8, default="guided", help_text="guided or meta")
    meta_ids = models.JSONField(default=dict, blank=True, help_text="Campaign, ad set and ad ids when launched through Meta")
    launched_at = models.DateTimeField(null=True, blank=True)
    spent = models.PositiveIntegerField(null=True, blank=True, help_text="Rupees (from Meta when connected, else from the owner)")
    messages = models.PositiveIntegerField(null=True, blank=True, help_text="WhatsApp chats started")
    reach = models.PositiveIntegerField(null=True, blank=True)
    impressions = models.PositiveIntegerField(null=True, blank=True)
    meta_status = models.CharField(max_length=40, blank=True, help_text="Meta's effective status: IN_PROCESS, ACTIVE, PAUSED, DISAPPROVED...")
    review_note = models.CharField(max_length=400, blank=True, help_text="Why Meta rejected the ad, if it did")
    insights = models.JSONField(default=dict, blank=True,
                                help_text="Meta's full results at the last sync: totals, each day, Facebook vs Instagram, ages and genders")
    synced_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.user} ad: {self.headline}"

    @property
    def total_budget(self):
        return self.daily_budget * self.days


class TrackedLink(models.Model):
    CHANNELS = [("instagram", "Instagram"), ("facebook", "Facebook"), ("whatsapp", "WhatsApp"), ("x", "X"),
                ("youtube", "YouTube"), ("ad", "Ad"), ("bio", "Profile bio"), ("other", "Other")]

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="tracked_links")
    code = models.CharField(max_length=12, unique=True, default=new_code)
    label = models.CharField(max_length=80)
    channel = models.CharField(max_length=10, choices=CHANNELS, default="other")
    text = models.CharField(max_length=200, blank=True, help_text="The message WhatsApp opens with")
    ad = models.ForeignKey(AdCampaign, null=True, blank=True, on_delete=models.SET_NULL, related_name="links")
    clicks = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"/w/{self.code} {self.label}"


class LinkClick(models.Model):
    link = models.ForeignKey(TrackedLink, on_delete=models.CASCADE, related_name="click_rows")
    at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [models.Index(fields=["link", "at"])]


class Lead(models.Model):
    SOURCES = [("whatsapp", "WhatsApp"), ("instagram", "Instagram"), ("facebook", "Facebook"), ("ad", "Ad"),
               ("page", "Enquiry page"), ("walkin", "Walk-in"), ("phone", "Phone call"), ("other", "Other")]
    STATUS = [("new", "New"), ("contacted", "Contacted"), ("followup", "Follow-up"), ("converted", "Bought"), ("closed", "Closed")]

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="leads")
    name = models.CharField(max_length=80)
    phone = models.CharField(max_length=15, blank=True)
    need = models.CharField(max_length=300, blank=True, help_text="What they asked about")
    source = models.CharField(max_length=10, choices=SOURCES, default="whatsapp")
    status = models.CharField(max_length=10, choices=STATUS, default="new")
    follow_up_on = models.DateField(null=True, blank=True)
    value = models.PositiveIntegerField(null=True, blank=True, help_text="Order value in rupees, when bought")
    converted_at = models.DateTimeField(null=True, blank=True, help_text="When it was marked Bought")
    note = models.TextField(blank=True)
    ad = models.ForeignKey(AdCampaign, null=True, blank=True, on_delete=models.SET_NULL, related_name="leads")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.name} ({self.get_status_display()})"


class EnquiryPage(models.Model):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="enquiry_page")
    slug = models.SlugField(max_length=40, unique=True)
    enabled = models.BooleanField(default=True)
    headline = models.CharField(max_length=80, blank=True)
    about = models.CharField(max_length=400, blank=True)
    offer = models.CharField(max_length=80, blank=True)
    views = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"/p/{self.slug}"


class ProductPhoto(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="product_photos")
    image = models.FileField(upload_to="products/")
    label = models.CharField(max_length=80, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at"]


class AdCreative(models.Model):
    KINDS = [("image", "Poster"), ("video", "Reel")]

    ad = models.ForeignKey(AdCampaign, on_delete=models.CASCADE, related_name="creatives")
    kind = models.CharField(max_length=6, choices=KINDS, default="image")
    file = models.FileField(upload_to="creatives/")
    chosen = models.BooleanField(default=False)
    meta_ref = models.CharField(max_length=80, blank=True, help_text="Meta image hash or video id once uploaded")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-chosen", "created_at"]


class MetaConnection(models.Model):
    """One owner's Facebook connection (apps/marketing/meta.py). The token is stored encrypted."""
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="meta")
    fb_user_id = models.CharField(max_length=40, blank=True)
    fb_name = models.CharField(max_length=120, blank=True)
    token_enc = models.TextField(blank=True)
    token_expires_at = models.DateTimeField(null=True, blank=True)
    ad_account_id = models.CharField(max_length=40, blank=True, help_text="Without the act_ prefix")
    ad_account_name = models.CharField(max_length=120, blank=True)
    currency = models.CharField(max_length=8, blank=True)
    page_id = models.CharField(max_length=40, blank=True)
    page_name = models.CharField(max_length=120, blank=True)
    whatsapp_number = models.CharField(max_length=20, blank=True, help_text="The WhatsApp number linked to the Page")
    token_kind = models.CharField(max_length=8, default="user", help_text="user (about 60 days) or system (business system-user, no expiry)")
    checks = models.JSONField(default=dict, blank=True, help_text="Account check: {key: ok} from Meta (apps/marketing/connector.py)")
    checked_at = models.DateTimeField(null=True, blank=True)
    monthly_limit = models.PositiveIntegerField(null=True, blank=True, help_text="Rupees of ad money a month the connector may plan")
    approval_mode = models.CharField(max_length=6, default="each", help_text="each: the owner approves every launch and budget rise; auto: within the limit")
    consent_text = models.TextField(blank=True, help_text="The exact words the owner agreed to")
    consent_at = models.DateTimeField(null=True, blank=True)
    connected_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.user} Facebook ({self.page_name or 'no Page yet'})"

    @property
    def ready(self):
        return bool(self.token_enc and self.ad_account_id and self.page_id)

    @property
    def checks_ok(self):
        return bool(self.checks) and all(self.checks.values())

    @property
    def can_run(self):
        """Connected, account checked and the owner agreed to the connector running ads within a limit."""
        return self.ready and self.checks_ok and bool(self.consent_at and self.monthly_limit)


class AdDay(models.Model):
    """An ad's totals so far (spend, chats, reach) as they stood at the end of one day. The weekly results
    (apps/marketing/results.py) take the difference between the last day of the week and the day before it."""
    ad = models.ForeignKey(AdCampaign, on_delete=models.CASCADE, related_name="daily_totals")
    date = models.DateField()
    spent = models.PositiveIntegerField(default=0)
    messages = models.PositiveIntegerField(default=0)
    reach = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["date"]
        constraints = [models.UniqueConstraint(fields=["ad", "date"], name="one_ad_day")]


class AdAction(models.Model):
    """One line of the connector's activity log (and alerts). Owners see their own; staff see all."""
    ACTORS = [("owner", "Owner"), ("ai", "AI ad manager"), ("staff", "Growth Pilot team"), ("system", "System")]

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="ad_actions", help_text="The owner")
    ad = models.ForeignKey(AdCampaign, null=True, blank=True, on_delete=models.SET_NULL, related_name="actions")
    actor = models.CharField(max_length=8, choices=ACTORS)
    staff = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    action = models.CharField(max_length=40, help_text="draft, launch, pause, stop, resume, budget, stop_all, consent, alert:<kind> ...")
    amount = models.PositiveIntegerField(null=True, blank=True, help_text="Rupees involved, if any")
    ok = models.BooleanField(default=True)
    detail = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["user", "created_at"]), models.Index(fields=["action", "created_at"])]


class ApprovalRequest(models.Model):
    """The AI or staff want to spend the owner's ad money: the owner approves or declines. Expires after 48 hours."""
    KINDS = [("launch", "Launch an ad"), ("resume", "Turn an ad back on"), ("budget", "Raise the budget")]
    STATUS = [("pending", "Waiting"), ("approved", "Approved"), ("declined", "Declined"), ("expired", "Expired"), ("failed", "Failed")]

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="ad_approvals")
    ad = models.ForeignKey(AdCampaign, on_delete=models.CASCADE, related_name="approvals")
    kind = models.CharField(max_length=8, choices=KINDS)
    amount = models.PositiveIntegerField(help_text="Rupees this would let Meta spend")
    payload = models.JSONField(default=dict, blank=True, help_text="For budget: daily_budget, days")
    asked_by = models.CharField(max_length=8, default="ai")
    staff = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    note = models.CharField(max_length=300, blank=True, help_text="Why, in plain words")
    status = models.CharField(max_length=8, choices=STATUS, default="pending")
    error = models.CharField(max_length=300, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()
    decided_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]


class ConnectorKey(models.Model):
    """A staff member's key for the MCP server (Claude Desktop / Claude Code). Only a SHA-256 hash is kept."""
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="connector_keys")
    name = models.CharField(max_length=60, default="Claude")
    prefix = models.CharField(max_length=12, help_text="The first characters, to tell keys apart")
    key_hash = models.CharField(max_length=64, unique=True)
    created_at = models.DateTimeField(auto_now_add=True)
    last_used_at = models.DateTimeField(null=True, blank=True)
    revoked_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]


class CalendarPlan(models.Model):
    """One month of the owner's marketing calendar (apps/marketing/calendar_plan.py): how often to post."""
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="calendar_plans")
    month = models.DateField(help_text="The 1st of the month")
    per_week = models.PositiveSmallIntegerField(default=4)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["user", "month"], name="one_plan_a_month")]


class CalendarItem(models.Model):
    """One thing on the calendar: a poster, carousel or reel to post, or an ad to run."""
    KINDS = [("poster", "Poster"), ("carousel", "Carousel"), ("reel", "Reel"), ("ad", "Ad")]
    STATUS = [("planned", "Planned"), ("made", "Made"), ("posted", "Posted"), ("skipped", "Skipped")]

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="calendar_items")
    date = models.DateField()
    kind = models.CharField(max_length=8, choices=KINDS)
    theme = models.CharField(max_length=12, help_text="new, tip, love, behind, best, weekend, thanks, festival")
    product = models.CharField(max_length=120, blank=True)
    festival = models.ForeignKey("learning.Festival", null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    language = models.CharField(max_length=5, default="en")
    words = models.JSONField(default=dict, blank=True, help_text="headline, cta, caption; slides for a carousel")
    daily_budget = models.PositiveIntegerField(null=True, blank=True, help_text="Ads: suggested rupees a day")
    days = models.PositiveSmallIntegerField(null=True, blank=True, help_text="Ads: suggested number of days")
    ad = models.ForeignKey(AdCampaign, null=True, blank=True, on_delete=models.SET_NULL, related_name="calendar_items")
    status = models.CharField(max_length=8, choices=STATUS, default="planned")
    rewrites = models.PositiveSmallIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["date", "id"]
        indexes = [models.Index(fields=["user", "date"])]


class StudioJob(models.Model):
    """One AI poster or short video made from the owner's photos, logo and business (apps/marketing/studio.py).
    With an ad, the finished picture is added to that ad's pictures."""

    KINDS = [("poster", "Poster"), ("video", "Video")]
    STATUS = [("queued", "Queued"), ("running", "Making"), ("done", "Done"), ("failed", "Failed")]

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="studio_jobs")
    ad = models.ForeignKey(AdCampaign, null=True, blank=True, on_delete=models.SET_NULL, related_name="studio_jobs")
    kind = models.CharField(max_length=6, choices=KINDS)
    status = models.CharField(max_length=8, choices=STATUS, default="queued")
    spec = models.JSONField(default=dict, blank=True, help_text="The words, photos, look and language asked for")
    file = models.FileField(upload_to="studio/", blank=True)
    creative = models.ForeignKey(AdCreative, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    model = models.CharField(max_length=60, blank=True)
    tokens_in = models.PositiveIntegerField(default=0)
    tokens_out = models.PositiveIntegerField(default=0)
    cost_inr = models.DecimalField(max_digits=8, decimal_places=2, default=0)
    units = models.PositiveSmallIntegerField(default=1, help_text="AI creatives this job used")
    error = models.CharField(max_length=300, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    finished_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
