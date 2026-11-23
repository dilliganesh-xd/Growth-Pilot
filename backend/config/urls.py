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

admin.site.site_header = "Growth Pilot admin"
admin.site.site_title = "Growth Pilot"
admin.site.index_title = "Pilot operations"

api = [
    path("health", core.health),
    path("beta/waitlist", beta.waitlist),
    path("feedback", beta.feedback),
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
    path("content/<int:pk>", learning.content_item),

    path("plans", billing.plans),
    path("site", billing.site),
    path("trial/start", billing.trial_start),
    path("checkout", billing.checkout),
    path("checkout/verify", billing.verify),
    path("checkout/failed", billing.payment_failed),
    path("billing", billing.billing),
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
]

# In production Django also serves the built React app (one origin, cookie auth).
urlpatterns += [re_path(r"^media/(?P<path>.*)$", serve, {"document_root": settings.MEDIA_ROOT})]

if settings.FRONTEND_DIST.exists():
    urlpatterns += [re_path(r"^(?!api/|admin/|static/|media/).*$", core.spa)]
