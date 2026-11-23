"""Extra numbers for the Growth Report: benchmark, projection and summary tiles.

Everything here is derived from the owner's own answers or from other owners'
scores. Nothing is invented: until enough pilot owners exist, the benchmark is
labelled as an estimate in the app.
"""
from statistics import mean

from django.utils import timezone

from apps.core.i18n import tr

from .models import AREA_KEYS, AREA_WEIGHTS, Answer, Business
from .scoring import weighted

BENCHMARK_MIN_OWNERS = 20

# Starting estimates for small boutiques before pilot data exists. Replaced by real
# averages automatically once BENCHMARK_MIN_OWNERS owners have a score.
ESTIMATED_BENCHMARK = {
    "boutique": {"discovery": 48, "conversion": 45, "repeat_business": 55,
                 "reactivation": 30, "consistency": 50, "engagement": 42},
}
DEFAULT_ESTIMATE = {k: 45 for k in AREA_KEYS}


def benchmark(biz):
    slug = biz.segment.slug if biz.segment else ""
    peers = Business.objects.filter(segment=biz.segment, interview_completed_at__isnull=False).exclude(pk=biz.pk)
    latest = []
    for b in peers.prefetch_related("scores")[:500]:
        s = b.scores.first()
        if s:
            latest.append(s)
    if len(latest) >= BENCHMARK_MIN_OWNERS:
        areas = {k: round(mean(s.areas.get(k, 0) for s in latest)) for k in AREA_KEYS}
        return {"source": "pilot", "owners": len(latest), "areas": areas, "overall": round(mean(s.overall for s in latest))}
    areas = ESTIMATED_BENCHMARK.get(slug, DEFAULT_ESTIMATE)
    return {"source": "estimate", "owners": len(latest), "areas": areas, "overall": weighted(areas)}


# How much each area can realistically move in 4 weeks of following the plan.
FOCUS_GAIN = 25
OTHER_GAIN = 8


def projection(areas, focus_areas, weeks=4):
    """Week-by-week projected overall score if the owner completes the plan."""
    target = {}
    for k in AREA_KEYS:
        gain = FOCUS_GAIN if k in focus_areas else OTHER_GAIN
        target[k] = min(95, areas.get(k, 0) + gain)
    points = []
    for w in range(weeks + 1):
        p = 1 - (1 - w / weeks) ** 2  # faster early wins, then steadier
        week_areas = {k: round(areas.get(k, 0) + (target[k] - areas.get(k, 0)) * p) for k in AREA_KEYS}
        points.append({"week": w, "overall": weighted(week_areas)})
    return {"points": points, "areas": target}


TILE_QUESTIONS = [
    ("enquiries", "enquiries", "inbox"),
    ("posting", "posting", "megaphone"),
    ("followup", "followup", "reply"),
    ("repeat", "repeat", "repeat"),
]


def tiles(biz):
    """Facts from the owner's answers, shown as report tiles."""
    answers = {a.question.key: a for a in Answer.objects.filter(business=biz).select_related("question").prefetch_related("question__options")}
    out = []
    for key, qkey, icon in TILE_QUESTIONS:
        a = answers.get(qkey)
        if not a or not a.values:
            continue
        opt = next((o for o in a.question.options.all() if o.value == a.values[0]), None)
        if opt is None:
            continue
        points = max((opt.points or {}).values() or [0])
        out.append({"key": key, "icon": icon, "value": tr(opt, "label"), "tone": "good" if points >= 65 else "warn" if points >= 40 else "bad"})
    return out


# --- Your Revenue Opportunity (Growth Pilot spec, sections 4-9) -------------------------------------
# The Growth Score finds the gaps; every rupee figure here comes from a business driver (enquiries,
# customers, saved numbers, order value), never from the score. Each assumption carries its source:
#   "answer"  - the owner's answer (a range; we use its middle)
#   "numbers" - the owner's own weekly numbers, once they log them
#   "owner"   - a value the owner typed (their usual order)
#   "typical" - a typical value for the business type (no answer yet)
#   "model"   - a model heuristic, stated here so it can be checked and changed
# Discovery and consistency have no validated funnel yet, so they show as enquiry/growth
# opportunities without rupees (spec 5.4). Engagement feeds repeat and reactivation, so it is not
# counted again (spec 6).

TYPICAL_ORDER = {"boutique": 1500, "cafe": 250, "salon": 700, "home_insta": 800, "retail": 600}
DEFAULT_ORDER = 800
ORDER_BANDS = {"lt500": 350, "500_1000": 750, "1000_2500": 1750, "2500_5000": 3750, "5000plus": 6500}
ENQUIRIES_PER_WEEK = {"lt5": 4, "5_15": 10, "15_30": 22, "30plus": 35}
CUSTOMERS_PER_MONTH = {"lt20": 12, "20_50": 35, "50_100": 75, "100plus": 130}
SAVED_NUMBERS = {"none": 0, "lt50": 25, "50_200": 125, "200plus": 300}
POSTS_PER_WEEK = {"daily": 6, "2_3_week": 2.5, "weekly": 1, "8_10_days": 0.75, "rarely": 0.25}
POSTS_TARGET = 3

# Enquiry conversion: out of 100 people who ask, how many buy, by follow-up habit...
CONVERSION_NOW = {"always": 30, "sometimes": 22, "rarely": 15, "never": 10}
# ...and how many more can buy after a month of daily follow-ups and clear offers.
FOLLOWUP_LIFT = {"always": 4, "sometimes": 8, "rarely": 12, "never": 14}
OFFER_LIFT = {"never": 4, "rarely": 3, "festivals": 2, "monthly": 1}
CONVERSION_CAP = 40
# Repeat business: share of a month's customers who buy again, and the lift from thank-you
# messages and new-stock updates to past buyers.
REPEAT_NOW = {"most": 60, "half": 45, "few": 20, "not_sure": 25}
REPEAT_LIFT = 10
REPEAT_CAP = 70
# Reactivation: share of inactive customers who come back in a month, by outreach habit.
INACTIVE_SHARE = 0.5  # about half of saved numbers have not bought in the last 3 months
REACTIVATION_NOW = {"monthly": 6, "sometimes": 3, "rarely": 1, "never": 0}
REACTIVATION_LIFT = 4
REACTIVATION_CAP = 8
# Combining (spec 6): enquiries can come from existing customers, so conversion and repeat may
# overlap. The combined total is cut by this share when both are present, and never more than
# half of today's estimated monthly sales.
OVERLAP_CUT = 0.15
COMBINED_CAP_SHARE = 0.5
# Ranges (spec 9): answers are ranges, so the estimate is too.
RANGE = {"high": 0, "medium": 0.25, "low": 0.4}


def _round(v, step=100):
    return int(round(v / step) * step)


def _money(monthly, confidence):
    spread = RANGE[confidence]
    low, high = monthly * (1 - spread), monthly * (1 + spread)
    m = {"value": _round(monthly), "low": _round(low, 500 if spread else 100), "high": _round(high, 500 if spread else 100)}
    return m, {k: v * 12 for k, v in m.items()}


def _confidence(sources):
    if "typical" in sources or "default" in sources:
        return "low"
    if all(s in ("numbers", "owner", "model") for s in sources):
        return "high"
    return "medium"


def _priority(score):
    return "high" if score < 40 else "medium" if score < 65 else "low"


def order_value(answers, slug, own=None):
    """(value, source): the owner's own number, else their answer, else typical for the business type."""
    if own:
        return own, "owner"
    if answers.get("order_value") in ORDER_BANDS:
        return ORDER_BANDS[answers["order_value"]], "answer"
    return TYPICAL_ORDER.get(slug, DEFAULT_ORDER), "typical"


def opportunities(answers, slug, areas, own_order=None, actual_enquiries_week=None):
    """The Revenue Opportunity Map from plain answers {question key: first value}."""
    aov, aov_src = order_value(answers, slug, own_order)
    items = []

    # Enquiry conversion (spec 5.1).
    fu, off = answers.get("followup"), answers.get("offers")
    if actual_enquiries_week is not None:
        per_week, enq_src = actual_enquiries_week, "numbers"
    elif answers.get("enquiries") in ENQUIRIES_PER_WEEK:
        per_week, enq_src = ENQUIRIES_PER_WEEK[answers["enquiries"]], "answer"
    else:
        per_week, enq_src = 10, "default"
    now = CONVERSION_NOW.get(fu, 18)
    target = min(CONVERSION_CAP, now + FOLLOWUP_LIFT.get(fu, 10) + OFFER_LIFT.get(off, 2))
    enquiries = round(per_week * 4)
    extra = enquiries * (target - now) / 100
    conf = _confidence([enq_src, aov_src, "model" if fu else "default"])
    monthly, yearly = _money(extra * aov, conf)
    items.append({
        "key": "conversion", "monetized": extra > 0, "confidence": conf,
        "finding": {"followup": fu or "", "offers": off or ""},
        "metric": {"unit": "%", "now": now, "potential": target},
        "extra": {"kind": "orders", "value": round(extra, 1)}, "monthly": monthly, "yearly": yearly,
        "assumptions": [
            {"key": "enquiries_month", "value": enquiries, "source": enq_src},
            {"key": "conversion_now", "value": now, "source": "model"},
            {"key": "conversion_potential", "value": target, "source": "model"},
            {"key": "order_value", "value": aov, "source": aov_src},
        ],
        "missing": [],
    })

    # Repeat business (spec 5.2): existing customers only.
    rp = answers.get("repeat")
    base = CUSTOMERS_PER_MONTH.get(answers.get("monthly_customers"))
    if base and rp:
        r_now = REPEAT_NOW.get(rp, 25)
        r_target = min(REPEAT_CAP, r_now + REPEAT_LIFT)
        extra = base * (r_target - r_now) / 100
        conf = _confidence(["answer", aov_src, "model"] + (["default"] if rp == "not_sure" else []))
        monthly, yearly = _money(extra * aov, conf)
        items.append({
            "key": "repeat_business", "monetized": extra > 0, "confidence": conf,
            "finding": {"repeat": rp}, "metric": {"unit": "%", "now": r_now, "potential": r_target},
            "extra": {"kind": "orders", "value": round(extra, 1)}, "monthly": monthly, "yearly": yearly,
            "assumptions": [
                {"key": "customers_month", "value": base, "source": "answer"},
                {"key": "repeat_now", "value": r_now, "source": "model"},
                {"key": "repeat_potential", "value": r_target, "source": "model"},
                {"key": "order_value", "value": aov, "source": aov_src},
            ],
            "missing": [],
        })
    else:
        items.append({"key": "repeat_business", "monetized": False, "confidence": "low", "finding": {"repeat": rp or ""},
                      "metric": None, "extra": None, "monthly": None, "yearly": None, "assumptions": [],
                      "missing": [k for k in ("monthly_customers", "repeat") if not answers.get(k)]})

    # Customer reactivation (spec 5.3): inactive / previous customers only.
    saved = SAVED_NUMBERS.get(answers.get("customer_list"))
    ra = answers.get("reactivation")
    if saved and ra:
        inactive = round(saved * INACTIVE_SHARE)
        a_now = REACTIVATION_NOW.get(ra, 0)
        a_target = min(REACTIVATION_CAP, a_now + REACTIVATION_LIFT)
        extra = inactive * (a_target - a_now) / 100
        conf = _confidence(["answer", aov_src, "model"])
        monthly, yearly = _money(extra * aov, conf)
        items.append({
            "key": "reactivation", "monetized": extra > 0, "confidence": conf,
            "finding": {"reactivation": ra, "customer_list": answers.get("customer_list")},
            "metric": {"unit": "%", "now": a_now, "potential": a_target},
            "extra": {"kind": "customers", "value": round(extra, 1)}, "monthly": monthly, "yearly": yearly,
            "assumptions": [
                {"key": "saved_numbers", "value": saved, "source": "answer"},
                {"key": "inactive_customers", "value": inactive, "source": "model"},
                {"key": "reactivation_now", "value": a_now, "source": "model"},
                {"key": "reactivation_potential", "value": a_target, "source": "model"},
                {"key": "order_value", "value": aov, "source": aov_src},
            ],
            "missing": [],
        })
    else:
        no_list = answers.get("customer_list") == "none"
        items.append({"key": "reactivation", "monetized": False, "confidence": "low",
                      "finding": {"reactivation": ra or "", "customer_list": answers.get("customer_list") or ""},
                      "metric": None, "extra": None, "monthly": None, "yearly": None, "assumptions": [],
                      "missing": [] if no_list else [k for k in ("customer_list", "reactivation") if not answers.get(k)]})

    # Social discovery (spec 5.4): an enquiry opportunity, no rupees without a validated funnel.
    posting = answers.get("posting")
    posts = POSTS_PER_WEEK.get(posting)
    if areas.get("discovery", 100) < 70 or (posts is not None and posts < POSTS_TARGET):
        items.append({"key": "discovery", "monetized": False, "confidence": "low",
                      "finding": {"posting": posting or "", "google_profile": answers.get("google_profile") or ""},
                      "metric": {"unit": "posts", "now": posts, "potential": max(POSTS_TARGET, posts or 0)} if posts is not None else None,
                      "extra": None, "monthly": None, "yearly": None, "assumptions": [], "missing": []})

    for it in items:
        it["dimension"] = it["key"]
        it["score"] = areas.get(it["key"])
        it["priority"] = _priority(it["score"] if it["score"] is not None else 50)
    # Biggest money first, then the enquiry/growth opportunities and the ones waiting for answers.
    items.sort(key=lambda it: (not it["monetized"], -(it["monthly"]["value"] if it["monetized"] else 0)))
    money = [it for it in items if it["monetized"]]
    if money:
        money[0]["priority"] = "high"

    # Combined (spec 6): conservative, overlap-adjusted, capped.
    total = {k: sum(it["monthly"][k] for it in money) for k in ("value", "low", "high")}
    keys = {it["key"] for it in money}
    overlap = "conversion" in keys and "repeat_business" in keys
    if overlap:
        total = {k: v * (1 - OVERLAP_CUT) for k, v in total.items()}
    customers = CUSTOMERS_PER_MONTH.get(answers.get("monthly_customers"))
    current_sales = customers * aov if customers else None
    capped = False
    if current_sales and total["value"] > current_sales * COMBINED_CAP_SHARE:
        cap = current_sales * COMBINED_CAP_SHARE
        total = {k: min(v, cap) for k, v in total.items()}
        capped = True
    spread = any(it["confidence"] != "high" for it in money)
    monthly = {"value": _round(total["value"]), "low": _round(total["low"], 500 if spread else 100),
               "high": _round(total["high"], 500 if spread else 100)}
    combined = {
        "monthly": monthly, "yearly": {k: v * 12 for k, v in monthly.items()},
        "drivers": [it["key"] for it in money][:3], "overlap_adjusted": overlap, "capped": capped,
        "current_sales": _round(current_sales) if current_sales else None, "range": spread,
    }

    ranked = sorted(AREA_KEYS, key=lambda k: areas.get(k, 0))
    # Strongest: the top 1-2 that score at least 50 (always at least one). Priorities: the biggest
    # weighted gaps among the rest, so a strength is never also a "biggest opportunity".
    strongest = [k for k in reversed(ranked) if areas.get(k, 0) >= 50][:2] or [ranked[-1]]
    gaps = sorted((k for k in AREA_KEYS if k not in strongest), key=lambda k: -(100 - areas.get(k, 0)) * AREA_WEIGHTS[k])
    return {
        "items": items, "combined": combined, "order_value": aov, "order_value_source": aov_src,
        "strongest": strongest, "weakest": ranked[:3], "priorities": gaps[:3],
    }


def answers_first(biz):
    return {a.question.key: (a.values or [""])[0] for a in Answer.objects.filter(business=biz).select_related("question")}


def actual_enquiries_week(user):
    """The owner's own average enquiries a week from the last 4 weeks they logged, if any."""
    from apps.learning.models import WeekResult  # local: learning imports growth
    rows = [r.enquiries for r in WeekResult.objects.filter(user=user, enquiries__isnull=False)[:4]]
    return round(sum(rows) / len(rows), 1) if rows else None


def opportunity(biz, areas, user=None):
    return opportunities(answers_first(biz), biz.segment.slug if biz.segment else "", areas, biz.order_value,
                         actual_enquiries_week(user) if user else None)


def progress(user, biz):
    """Spec 11: the starting estimate next to what actually happened since."""
    from apps.learning.models import WeekResult
    snaps = list(biz.scores.order_by("created_at"))
    if not snaps:
        return None
    start, cur = snaps[0], snaps[-1]
    weeks = list(WeekResult.objects.filter(user=user).order_by("week_start"))
    est = start.opportunity or {}
    conv = next((it for it in est.get("items", []) if it["key"] == "conversion"), None)
    base_enq_week = base_rate = None
    if conv:
        a = {x["key"]: x["value"] for x in conv.get("assumptions", [])}
        base_enq_week = (a.get("enquiries_month") or 0) / 4
        base_rate = a.get("conversion_now")
    aov = est.get("order_value") or order_value(answers_first(biz), biz.segment.slug if biz.segment else "", biz.order_value)[0]
    logged = [w for w in weeks if w.enquiries is not None or w.sales is not None]
    enq = sum(w.enquiries or 0 for w in logged)
    sales = sum(w.sales or 0 for w in logged)
    n = len(logged)
    actual = None
    if n:
        base_orders = (base_enq_week or 0) * (base_rate or 0) / 100 * n
        extra_orders = sales - base_orders
        revenue_logged = sum(w.revenue or 0 for w in logged if w.revenue)
        actual = {
            "weeks": n, "enquiries": enq, "orders": sales,
            "enquiries_week": round(enq / n, 1), "extra_enquiries_week": round(enq / n - (base_enq_week or 0), 1),
            "conversion": round(100 * sales / enq) if enq else None, "conversion_start": base_rate,
            "extra_orders": round(extra_orders, 1),
            "repeat_customers": sum(w.repeat_customers or 0 for w in logged),
            "reactivated": sum(w.reactivated or 0 for w in logged),
            "revenue": revenue_logged or None,
            "realized": _round(max(0, extra_orders) * aov + sum(w.reactivated or 0 for w in logged) * aov),
        }
    months = max(1, round((timezone.now() - start.created_at).days / 30))
    worked = (est.get("combined") or {}).get("monthly", {}).get("value")
    return {
        "start": {"overall": start.overall, "areas": start.areas, "date": start.created_at.date()},
        "current": {"overall": cur.overall, "areas": cur.areas, "date": cur.created_at.date()},
        "estimate_month": worked, "estimate_to_date": worked * months if worked else None, "months": months,
        "actual": actual,
    }
