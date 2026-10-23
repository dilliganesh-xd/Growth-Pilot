"""LLM access. The rest of the app calls only these functions.

Routing (the main cost lever): small model for drafts, follow-up questions and
memory; large model only for coach chat. Every call is logged in LLMUsage.
LLM_PROVIDER=mock gives template answers with no cost, for development.
"""
import json
import logging

from django.conf import settings

from . import limits, mock
from .prompts import (COACH_SYSTEM, FOLLOWUP_SYSTEM, GENERATE_SCHEMA, GENERATE_SYSTEM, GENERATE_TASKS,
                      LANG_NAMES, MEMORY_SYSTEM)

log = logging.getLogger("ingage")
HISTORY_TURNS = 12


class LLMUnavailable(Exception):
    pass


def _client():
    import anthropic
    if not settings.ANTHROPIC_API_KEY:
        raise LLMUnavailable("ANTHROPIC_API_KEY is not set")
    return anthropic.Anthropic(api_key=settings.ANTHROPIC_API_KEY, max_retries=2, timeout=60)


def use_mock():
    return settings.LLM_PROVIDER != "anthropic"


def business_context(user):
    biz = getattr(user, "business", None)
    lines = [f"Owner name: {user.first_name}"]
    if biz is None:
        return "\n".join(lines)
    fields = [
        ("Business type", biz.segment.name if biz.segment else ""), ("Business name", biz.shop_name), ("City", biz.city),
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

def generate(user, kind, topic, language):
    if kind not in GENERATE_TASKS:
        raise ValueError(f"unknown kind {kind}")
    if use_mock():
        limits.record(user, "generate", "mock", 0, 0)
        return mock.generate(kind, topic, language, user)
    task = GENERATE_TASKS[kind].format(topic=topic or "their main product", topic_suffix=f" (focus: {topic})" if topic else "")
    msg = _client().messages.create(
        model=settings.LLM_SMALL_MODEL,
        max_tokens=2000,
        output_config={"effort": "low", "format": {"type": "json_schema", "schema": GENERATE_SCHEMA}},
        system=GENERATE_SYSTEM.format(language=LANG_NAMES.get(language, "English"), context=business_context(user)),
        messages=[{"role": "user", "content": task}],
    )
    limits.record(user, "generate", settings.LLM_SMALL_MODEL, msg.usage.input_tokens, msg.usage.output_tokens)
    if msg.stop_reason == "refusal":
        return []
    try:
        items = json.loads(_text_of(msg)).get("items", [])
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
    msg = _client().messages.create(
        model=settings.LLM_SMALL_MODEL,
        max_tokens=2000,
        output_config={"effort": "low", "format": {"type": "json_schema", "schema": GENERATE_SCHEMA}},
        system=GENERATE_SYSTEM.format(language=LANG_NAMES.get(language, "English"), context=business_context(user)),
        messages=[{"role": "user", "content": [
            {"type": "image", "source": {"type": "base64", "media_type": media_type, "data": image_b64}},
            {"type": "text", "text": task},
        ]}],
    )
    limits.record(user, "generate", settings.LLM_SMALL_MODEL, msg.usage.input_tokens, msg.usage.output_tokens)
    if msg.stop_reason == "refusal":
        return []
    try:
        return _clean_items(json.loads(_text_of(msg)).get("items", []))
    except json.JSONDecodeError:
        log.warning("photo_week returned non-JSON")
        return []


# --- Interview follow-up (small model) --------------------------------------

def followup_question(user, language):
    if use_mock():
        limits.record(user, "followup_q", "mock", 0, 0)
        return mock.followup_question(user, language)
    try:
        msg = _client().messages.create(
            model=settings.LLM_SMALL_MODEL, max_tokens=300, output_config={"effort": "low"},
            system=FOLLOWUP_SYSTEM.format(language=LANG_NAMES.get(language, "English"), context=business_context(user)),
            messages=[{"role": "user", "content": "Ask your one follow-up question now."}],
        )
    except Exception:  # noqa: BLE001 - the interview must never break on the LLM
        log.exception("followup question failed")
        return mock.followup_question(user, language)
    limits.record(user, "followup_q", settings.LLM_SMALL_MODEL, msg.usage.input_tokens, msg.usage.output_tokens)
    text = _text_of(msg).strip()
    return text if msg.stop_reason != "refusal" and text else mock.followup_question(user, language)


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
    msg = _client().messages.create(
        model=settings.LLM_SMALL_MODEL, max_tokens=600, output_config={"effort": "low"},
        system=MEMORY_SYSTEM.format(memory=biz.memory_summary or "(empty)", conversation=convo),
        messages=[{"role": "user", "content": "Write the updated memory now."}],
    )
    limits.record(user, "memory", settings.LLM_SMALL_MODEL, msg.usage.input_tokens, msg.usage.output_tokens)
    text = _text_of(msg).strip()
    if text and msg.stop_reason != "refusal":
        biz.memory_summary = text[:2000]
        biz.save(update_fields=["memory_summary"])
