from django.conf import settings
from django.contrib import admin
from django.urls import include, path, re_path
from django.views.static import serve

from apps.accounts import views as accounts
from apps.billing import views as billing
from apps.coach import views as coach
from apps.core import views as core
from apps.growth import views as growth
from apps.core import beta
from apps.learning import calendar, daily, missions, packs, push, ready, weekly_plan
from apps.learning import views as learning
from apps.marketing import calendar_plan as marketing_calendar
from apps.marketing import mcp as marketing_mcp
from apps.marketing import meta_views, ops_views, studio_views
from apps.marketing import views as marketing

admin.site.site_header = "Growth Pilot admin"
admin.site.site_title = "Growth Pilot"
admin.site.index_title = "Pilot operations"

api = [
    path("health", core.health),
    path("beta/waitlist", beta.waitlist),
    path("feedback", beta.feedback),
    path("describe", marketing.describe),
    path("dashboard", marketing.dashboard),
    path("results/week", marketing.results_week),
    path("ads/preview", marketing.ad_preview),
    path("ads", marketing.ads),
    path("ads/<int:pk>", marketing.ad_detail),
    path("ads/<int:pk>/launch", marketing.ad_launch),
    path("ads/<int:pk>/status", marketing.ad_status),
    path("ads/<int:pk>/meta", meta_views.ad_meta),
    path("ads/<int:pk>/creatives", meta_views.creatives),
    path("ads/<int:pk>/creatives/<int:cid>", meta_views.creative_detail),
    path("meta", meta_views.meta_status),
    path("meta/connect", meta_views.meta_connect),
    path("meta/callback", meta_views.meta_callback),
    path("meta/select", meta_views.meta_select),
    path("meta/check", meta_views.meta_check),
    path("meta/consent", meta_views.meta_consent),
    path("meta/activity", meta_views.meta_activity),
    path("meta/stop-all", meta_views.meta_stop_all),
    path("meta/ads", meta_views.meta_ads),
    path("meta/campaigns/<str:cid>/pause", meta_views.meta_campaign_pause),
    path("meta/deauthorize", meta_views.meta_deauthorize),
    path("meta/data-deletion", meta_views.meta_data_deletion),
    path("meta/deletion/<str:code>", meta_views.meta_deletion_status),
    path("approvals", meta_views.approvals),
    path("approvals/<int:pk>", meta_views.approval_detail),
    path("ops/ads", ops_views.ops_ads),
    path("ops/emergency", ops_views.ops_emergency),
    path("ops/keys", ops_views.ops_keys),
    path("ops/keys/<int:pk>", ops_views.ops_key_detail),
    path("studio", studio_views.status),
    path("studio/posters", studio_views.posters),
    path("studio/video", studio_views.video),
    path("studio/jobs/<int:pk>", studio_views.job_detail),
    path("photos", meta_views.photos),
    path("photos/<int:pk>", meta_views.photo_detail),
    path("leads", marketing.leads),
    path("leads/<int:pk>", marketing.lead_detail),
    path("links", marketing.links),
    path("page", marketing.page),
    path("p/<slug:slug>", marketing.public_page),
    path("p/<slug:slug>/enquiry", marketing.public_enquiry),
    path("ready", ready.ready),
    path("ready/again", ready.ready_again),
    path("ready/shared", ready.ready_shared),
    path("auth/csrf", accounts.csrf),
    path("auth/otp/request", accounts.request_otp),
    path("auth/otp/verify", accounts.verify_otp),
    path("auth/logout", accounts.logout_view),
    path("me", accounts.me),
    path("me/delete", accounts.delete_account),
    path("events", core.client_event),
    path("stories", core.stories),

    path("onboarding/questions", growth.onboarding_questions),
    path("onboarding/score", growth.onboarding_score),
    path("interview", growth.interview),
    path("interview/bulk", growth.bulk_answers),
    path("interview/answer", growth.save_answer),
    path("interview/followup", growth.followup),
    path("interview/followup/answer", growth.followup_answer),
    path("interview/complete", growth.complete),
    path("results", growth.results),
    path("checkin", growth.checkin),
    path("business", growth.business),
    path("business/logo", growth.business_logo),

    path("home", learning.home),
    path("reports/weekly", learning.weekly_report),
    path("learn", learning.learn),
    path("learn/<slug:slug>", learning.lesson_detail),
    path("learn/<slug:slug>/progress", learning.lesson_progress),
    path("path", learning.learning_path),
    path("campaign", learning.campaign_view),
    path("campaign/done", learning.campaign_done),
    path("campaign/review", learning.campaign_review),
    path("campaign/next", learning.campaign_next),
    path("challenge/<int:day>", learning.challenge_day),
    path("challenge/<int:day>/done", learning.challenge_day_done),
    path("content", learning.content),
    path("calendar", calendar.calendar_week),
    path("calendar/month", marketing_calendar.month_view),
    path("calendar/plan", marketing_calendar.plan_view),
    path("calendar/items/<int:pk>", marketing_calendar.item_view),
    path("calendar/items/<int:pk>/write", marketing_calendar.item_write),
    path("calendar/items/<int:pk>/ad", marketing_calendar.item_ad),
    path("content/<int:pk>", learning.content_item),

    path("plans", billing.plans),
    path("site", billing.site),
    path("trial/start", billing.trial_start),
    path("checkout", billing.checkout),
    path("checkout/verify", billing.verify),
    path("checkout/failed", billing.payment_failed),
    path("billing", billing.billing),
    path("usage", billing.usage),
    path("billing/refund", billing.request_refund),
    path("billing/subscription/cancel", billing.cancel_subscription),
    path("webhooks/razorpay", billing.webhook),

    path("coach", coach.coach),
    path("coach/send", coach.send),
    path("ai/generate", coach.generate),
    path("ai/photo", coach.photo),
    path("ai/posters", coach.posters),
    path("ai/backgrounds", coach.backgrounds),
    path("ai/backgrounds/<int:pk>", coach.background),
    path("daily", daily.daily),
    path("daily/goals", daily.daily_goals),
    path("daily/goal", daily.daily_goal),
    path("daily/reminder", daily.daily_reminder),
    path("daily/week", daily.week_numbers),
    path("weekplan", weekly_plan.week_plan),
    path("weekplan/<str:key>/done", weekly_plan.week_plan_done),
    path("push/key", push.push_key),
    path("push/subscribe", push.push_subscribe),
    path("daily/<int:n>", daily.daily_day),
    path("daily/<int:n>/learned", daily.daily_learned),
    path("daily/<int:n>/tasks/<int:t>/words", daily.task_words),
    path("daily/<int:n>/tasks/<int:t>/made", daily.task_made),
    path("daily/<int:n>/tasks/<int:t>/posted", daily.task_posted),
    path("missions", missions.missions_view),
    path("missions/<int:number>", missions.mission_detail),
    path("missions/<int:number>/learned", missions.mission_learned),
    path("missions/<int:number>/check", missions.mission_check),
    path("missions/<int:number>/done", missions.mission_done),
    path("packs", packs.packs),
    path("packs/<slug:code>", packs.pack_detail),
    path("packs/<slug:code>/done", packs.pack_done),
    path("ai/pack", coach.pack),
    path("ai/quota", coach.quotas),
]

urlpatterns = [
    path("admin/metrics/", core.metrics, name="metrics"),
    path("admin/", admin.site.urls),
    path("api/", include(api)),
    # Tracked WhatsApp links: count the click, open the owner's chat (apps/marketing).
    path("w/<str:code>", marketing.go),
    # The Growth Pilot MCP server for the team (apps/marketing/mcp.py): Claude Desktop / Claude Code.
    path("mcp", marketing_mcp.endpoint),
]

# In production Django also serves the built React app (one origin, cookie auth).
urlpatterns += [re_path(r"^media/(?P<path>.*)$", serve, {"document_root": settings.MEDIA_ROOT})]

if settings.FRONTEND_DIST.exists():
    urlpatterns += [re_path(r"^(?!api/|admin/|static/|media/|w/|mcp$).*$", core.spa)]
