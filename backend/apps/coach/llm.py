"""LLM access. The rest of the app calls only these functions.

Routing (the main cost lever): small model for drafts, follow-up questions and
memory; large model only for coach chat. Every call is logged in LLMUsage.
LLM_PROVIDER=mock gives template answers with no cost, for development.
"""
import json
import logging
import re

from django.conf import settings

from . import limits, mock
from .prompts import (COACH_SYSTEM, FOLLOWUP_SYSTEM, GENERATE_SCHEMA, GENERATE_SYSTEM, GENERATE_TASKS,
                      DAILY_MESSAGE_TASK, DAILY_TASK, LANG_NAMES, MEMORY_SYSTEM, PACK_TASK, POSTERS_SCHEMA, POSTERS_TASK,
                      READY_SCHEMA, READY_TASK)

log = logging.getLogger("growthpilot")
HISTORY_TURNS = 12


class LLMUnavailable(Exception):
    pass


def _client():
    import anthropic
    if not settings.ANTHROPIC_API_KEY:
        raise LLMUnavailable("ANTHROPIC_API_KEY is not set")
    return anthropic.Anthropic(api_key=settings.ANTHROPIC_API_KEY, max_retries=2, timeout=60)


def use_mock():
    return settings.LLM_PROVIDER not in ("anthropic", "gemini")


def _ask(user, feature, system, text, *, image=None, schema=None, max_tokens=2000, large=False):
    """One call to the chosen provider (LLM_PROVIDER=anthropic or gemini). image: (base64, media type) or None.
    Logs the usage and returns (text, refused)."""
    if settings.LLM_PROVIDER == "gemini":
        from . import gemini
        model = settings.GEMINI_LARGE_MODEL if large else settings.GEMINI_TEXT_MODEL
        parts = []
        if image:
            import base64
            parts.append(gemini.image_part(base64.b64decode(image[0]), image[1]))
        parts.append(gemini.text_part(text))
        try:
            out, tin, tout = gemini.words(model, system, parts, schema, max_tokens)
        except gemini.GeminiError as exc:
            raise LLMUnavailable(str(exc)) from exc
        limits.record(user, feature, model, tin, tout)
        return out, False
    model = settings.LLM_LARGE_MODEL if large else settings.LLM_SMALL_MODEL
    content = text if not image else [
        {"type": "image", "source": {"type": "base64", "media_type": image[1], "data": image[0]}}, {"type": "text", "text": text}]
    config = {"effort": "low"}
    if schema:
        config["format"] = {"type": "json_schema", "schema": schema}
    msg = _client().messages.create(model=model, max_tokens=max_tokens, output_config=config, system=system,
                                    messages=[{"role": "user", "content": content}])
    limits.record(user, feature, model, msg.usage.input_tokens, msg.usage.output_tokens)
    return _text_of(msg), msg.stop_reason == "refusal"


def business_context(user):
    biz = getattr(user, "business", None)
    lines = [f"Owner name: {user.first_name}"]
    if biz is None:
        return "\n".join(lines)
    fields = [
        ("Business type", biz.kind), ("Business name", biz.shop_name), ("City", biz.city),
        ("Products", biz.products), ("Customers", biz.customers), ("Price range", biz.price_range),
        ("Best sellers", biz.best_sellers), ("Slow-moving stock", biz.slow_movers), ("Channels", biz.channels),
        ("Posting frequency", biz.posting_frequency), ("Brand voice", biz.brand_voice), ("Goal / challenge", biz.goal),
        ("Owner's own words", biz.notes),
    ]
    lines += [f"{k}: {v}" for k, v in fields if v]
    score = biz.scores.first()
    if score:
        areas = ", ".join(f"{k.replace('_', ' ')} {v}" for k, v in score.areas.items())
        lines.append(f"Growth Score: {score.overall}/100 ({areas})")
    run = getattr(user, "challenge", None)
    if run is not None:
        done = [str(d.day) for d in run.days_done.all()]
        lines.append(f"7-day challenge days done: {', '.join(done) or 'none yet'}")
    if biz.memory_summary:
        lines.append(f"Coach memory:\n{biz.memory_summary}")
    return "\n".join(lines)


def _text_of(message):
    return "".join(b.text for b in message.content if getattr(b, "type", "") == "text")


# --- Content generation (small model) ---------------------------------------

def generate(user, kind, topic, language, feature="generate"):
    if kind not in GENERATE_TASKS:
        raise ValueError(f"unknown kind {kind}")
    if use_mock():
        limits.record(user, feature, "mock", 0, 0)
        return mock.generate(kind, topic, language, user)
    task = GENERATE_TASKS[kind].format(topic=topic or "their main product", topic_suffix=f" (focus: {topic})" if topic else "")
    text, refused = _ask(user, feature, GENERATE_SYSTEM.format(language=LANG_NAMES.get(language, "English"), context=business_context(user)),
                         task, schema=GENERATE_SCHEMA)
    if refused:
        return []
    try:
        items = json.loads(text).get("items", [])
    except json.JSONDecodeError:
        log.warning("generate returned non-JSON for kind=%s", kind)
        return []
    return _clean_items(items)


def _clean_items(items):
    return [{"label": str(i.get("label", ""))[:40], "text": str(i.get("text", "")), "photo": str(i.get("photo", ""))[:300]}
            for i in items if i.get("text")]


PHOTO_TYPES = {"image/jpeg", "image/png", "image/webp"}


def photo_week(user, image_b64, media_type, note, language):
    """One product photo -> a week of marketing: caption, WhatsApp reply, weekend offer, Reel idea."""
    if use_mock():
        limits.record(user, "generate", "mock", 0, 0)
        return mock.generate("photo", note, language, user)
    task = GENERATE_TASKS["photo"].format(topic=note or "the product in the photo",
                                          topic_suffix=f" The owner says: {note}." if note else "")
    text, refused = _ask(user, "generate", GENERATE_SYSTEM.format(language=LANG_NAMES.get(language, "English"), context=business_context(user)),
                         task, image=(image_b64, media_type), schema=GENERATE_SCHEMA)
    if refused:
        return []
    try:
        return _clean_items(json.loads(text).get("items", []))
    except json.JSONDecodeError:
        log.warning("photo_week returned non-JSON")
        return []


# --- Campaign Studio (small model) -------------------------------------------
# The AI writes words only; numbers it adds on its own (prices, discounts, dates, phones) are not allowed.

def _numbers(text):
    return set(re.findall(r"\d+", text or ""))


def invents_numbers(text, allowed):
    """True when the text has a number the owner never typed."""
    return bool(_numbers(text) - _numbers(allowed))


def _json_call(user, task, schema, language, max_tokens=2000, feature="generate", context=None):
    """context: the business details; defaults to the signed-in owner's (a guest's first ad passes its own)."""
    context = business_context(user) if context is None else context
    text, refused = _ask(user, feature, GENERATE_SYSTEM.format(language=LANG_NAMES.get(language, "English"), context=context),
                         task, schema=schema, max_tokens=max_tokens)
    if refused:
        return {}
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        log.warning("campaign studio call returned non-JSON")
        return {}


def posters(user, product, offer, language):
    """Words for 3 posters: new arrival, style tip, offer. Any poster with an invented number uses the template."""
    fallback = mock.posters(product, offer, language, user)
    if use_mock():
        limits.record(user, "generate", "mock", 0, 0)
        return fallback
    data = _json_call(user, POSTERS_TASK.format(product=product or "their best seller", offer=offer or "none, do not invent one"),
                      POSTERS_SCHEMA, language)
    rows = (data.get("posters") or [])[:3]
    allowed = f"{product} {offer}"
    out = []
    for i, fb in enumerate(fallback):
        r = rows[i] if i < len(rows) else {}
        text = " ".join(str(r.get(k, "")) for k in ("headline", "cta", "caption"))
        ok = r.get("headline") and r.get("caption") and not invents_numbers(text, allowed)
        out.append({"headline": str(r["headline"])[:40], "cta": str(r.get("cta", ""))[:40] or fb["cta"],
                    "caption": str(r["caption"])[:600]} if ok else fb)
    return out


def daily_words(user, topic, make, product, offer, language, fallback):
    """3 options of words for the day's poster or video. Without AI (or if it invents a number): the day's own words."""
    if use_mock():
        limits.record(user, "daily", "mock", 0, 0)
        return [fallback] * 3
    offer = offer or "none, do not invent one"
    task = (DAILY_MESSAGE_TASK.format(topic=topic, product=product, offer=offer) if make == "message"
            else DAILY_TASK.format(topic=topic, make="short video" if make == "video" else "poster", product=product, offer=offer))
    data = _json_call(user, task, POSTERS_SCHEMA, language, feature="daily")
    allowed = f"{product} {offer}"
    out = []
    for r in (data.get("posters") or [])[:3]:
        text = " ".join(str(r.get(k, "")) for k in ("headline", "cta", "caption"))
        if r.get("headline") and r.get("caption") and not invents_numbers(text, allowed):
            out.append({"headline": str(r["headline"])[:40], "cta": str(r.get("cta", ""))[:40] or fallback["cta"],
                        "caption": str(r["caption"])[:600]})
    return (out + [fallback] * 3)[:3]


def ready_words(user, theme, theme_name, product, festival, language, fallback, again=False):
    """Today's ready pack words. Without AI, or when a line has a number the owner never gave: the template line."""
    if use_mock():
        limits.record(user, "ready", "mock", 0, 0)
        return {}
    task = READY_TASK.format(theme=theme_name, product=product, festival=f" The festival {festival} is in the next few days." if festival else "",
                             again=" Write it differently from the usual wording." if again else "")
    try:
        data = _json_call(user, task, READY_SCHEMA, language, 1200, feature="ready")
    except Exception:  # noqa: BLE001 - the template words are always there
        log.exception("ready words failed")
        return {}
    allowed = f"{product} {festival}"
    out = {}
    for key, cap in (("headline", 40), ("cta", 40), ("caption", 600), ("status", 200), ("message", 400)):
        v = str(data.get(key) or "").strip()
        if v and not invents_numbers(v, allowed):
            out[key] = v[:cap]
    return out


def festival_pack(user, festival, date, goal, product, offer, language):
    """A festival campaign: 4 posts, a WhatsApp broadcast and a greeting."""
    fallback = mock.pack(festival, product, offer, language, user)
    if use_mock():
        limits.record(user, "generate", "mock", 0, 0)
        return fallback
    task = PACK_TASK.format(festival=festival, date=date, goal=goal, offer=offer or "none, do not invent one")
    items = _clean_items((_json_call(user, task, GENERATE_SCHEMA, language, 3000).get("items") or [])[:6])
    allowed = f"{product} {offer} {date}"
    if len(items) < 6 or any(invents_numbers(i["text"], allowed) for i in items):
        return fallback
    return items


# --- Interview follow-up (small model) --------------------------------------

def followup_question(user, language):
    if use_mock():
        limits.record(user, "followup_q", "mock", 0, 0)
        return mock.followup_question(user, language)
    try:
        text, refused = _ask(user, "followup_q", FOLLOWUP_SYSTEM.format(language=LANG_NAMES.get(language, "English"), context=business_context(user)),
                             "Ask your one follow-up question now.", max_tokens=300)
    except Exception:  # noqa: BLE001 - the interview must never break on the LLM
        log.exception("followup question failed")
        return mock.followup_question(user, language)
    text = text.strip()
    return text if not refused and text else mock.followup_question(user, language)


# --- Coach chat (large model, streamed) -------------------------------------

def coach_stream(user, history, language):
    """Yields text chunks. history: list of {"role", "content"} ending with the owner's message."""
    if use_mock():
        reply = mock.coach_reply(user, history[-1]["content"], language)
        for word in reply.split(" "):
            yield word + " "
        limits.record(user, "coach", "mock", 0, 0)
        return
    system = COACH_SYSTEM.format(language=LANG_NAMES.get(language, "English"), context=business_context(user))
    if settings.LLM_PROVIDER == "gemini":  # one answer, sent in pieces so the chat still fills in as it arrives
        convo = "\n\n".join(f"{'Owner' if m['role'] == 'user' else 'You'}: {m['content']}" for m in history[-HISTORY_TURNS:])
        text, _ = _ask(user, "coach", system, f"The conversation so far:\n{convo}\n\nReply to the owner's last message.",
                       max_tokens=4000, large=True)
        for i in range(0, len(text), 40):
            yield text[i:i + 40]
        return
    with _client().beta.messages.stream(
        model=settings.LLM_LARGE_MODEL,
        max_tokens=4000,
        output_config={"effort": "low"},
        system=system,
        messages=history[-HISTORY_TURNS:],
        betas=["server-side-fallback-2026-07-01"],
        extra_body={"fallbacks": "default"},
    ) as stream:
        for text in stream.text_stream:
            yield text
        final = stream.get_final_message()
    limits.record(user, "coach", settings.LLM_LARGE_MODEL, final.usage.input_tokens, final.usage.output_tokens)
    if final.stop_reason == "refusal":
        yield "\n\nI can't help with that one. Ask me anything about growing your business."


# --- Memory (small model) ---------------------------------------------------

def update_memory(user):
    biz = getattr(user, "business", None)
    if biz is None:
        return
    recent = list(user.coach_messages.order_by("-created_at")[:10])[::-1]
    if not recent:
        return
    if use_mock():
        owner_lines = [m.content[:120] for m in recent if m.role == "user"][-4:]
        biz.memory_summary = "\n".join(f"- Asked about: {line}" for line in owner_lines)
        biz.save(update_fields=["memory_summary"])
        return
    convo = "\n".join(f"{m.role}: {m.content[:600]}" for m in recent)
    text, refused = _ask(user, "memory", MEMORY_SYSTEM.format(memory=biz.memory_summary or "(empty)", conversation=convo),
                         "Write the updated memory now.", max_tokens=600)
    text = text.strip()
    if text and not refused:
        biz.memory_summary = text[:2000]
        biz.save(update_fields=["memory_summary"])
