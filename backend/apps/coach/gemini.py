"""Google Gemini: one small client for words, posters and short videos. The key stays on the server.

It uses the Interactions API (POST /v1beta/interactions), as in Google's current docs (December 2026):
    {"model": ..., "input": [parts], "response_format": {...}, "generation_config": {...}}
    -> {"steps": [{"type": "model_output", "content": [{"type": "text" | "image" | "video", ...}]}], "usage": {...}}

Models come from settings, so a new model is an .env change. `python manage.py ai_check` tries each one with
your key before launch and prints what it cost.
"""
import base64
import json
import logging
import time

from django.conf import settings

log = logging.getLogger("growthpilot")

URL = "https://generativelanguage.googleapis.com/v1beta/interactions"


class GeminiError(Exception):
    pass


def fake():
    """GEMINI_FAKE=1: a pretend Gemini for trying the screens on a laptop (pictures say TEST, no cost, no key)."""
    return bool(getattr(settings, "GEMINI_FAKE", False))


def configured():
    return fake() or bool(getattr(settings, "GEMINI_API_KEY", ""))


def _fake(parts, response_format):
    import io
    from PIL import Image, ImageDraw
    kind = (response_format or {}).get("type", "text")
    if kind == "video":
        raise GeminiError("the pretend Gemini cannot make videos")
    if kind != "image":
        return [{"type": "text", "text": "{}"}], (0, 0)
    img = Image.new("RGB", (1080, 1350), "#2B1B5C")
    photos = [p for p in parts if p.get("type") == "image"]
    if photos:
        src = Image.open(io.BytesIO(base64.b64decode(photos[0]["data"]))).convert("RGB")
        src.thumbnail((860, 860))
        img.paste(src, ((1080 - src.width) // 2, 260))
    d = ImageDraw.Draw(img)
    d.rectangle((0, 0, 1080, 170), fill="#F5B83D")
    d.text((60, 60), "TEST PICTURE (pretend Gemini)", fill="#2B1B5C", font_size=56)
    prompt = next((p["text"] for p in reversed(parts) if p.get("type") == "text"), "")
    head = next((line.split('"')[1] for line in prompt.splitlines() if line.startswith("- Headline") and '"' in line), "")
    d.text((60, 1180), head[:40], fill="#FFFFFF", font_size=64)
    out = io.BytesIO()
    img.save(out, "PNG")
    return [{"type": "image", "mime_type": "image/png", "data": base64.b64encode(out.getvalue()).decode()}], (0, 0)


def text_part(text):
    return {"type": "text", "text": text}


def image_part(data, mime="image/jpeg"):
    return {"type": "image", "mime_type": mime, "data": base64.b64encode(data).decode()}


def _usage(body):
    """(input tokens, output tokens), whatever the usage block is called."""
    u = body.get("usage") or body.get("usage_metadata") or body.get("usageMetadata") or {}
    pick = lambda *keys: next((int(u[k]) for k in keys if isinstance(u.get(k), (int, float))), 0)  # noqa: E731
    return (pick("total_input_tokens", "input_tokens", "prompt_token_count", "promptTokenCount"),
            pick("total_output_tokens", "output_tokens", "candidates_token_count", "candidatesTokenCount"))


def _outputs(body):
    """Every output part, in order: from `steps` (Interactions), or `outputs`, or the older `candidates` shape."""
    parts = []
    for step in body.get("steps") or []:
        if step.get("type") in ("model_output", None):
            parts += step.get("content") or []
    parts += body.get("outputs") or []
    for cand in body.get("candidates") or []:
        for p in (cand.get("content") or {}).get("parts") or []:
            inline = p.get("inlineData") or p.get("inline_data")
            if inline:
                kind = "video" if str(inline.get("mimeType", inline.get("mime_type", ""))).startswith("video") else "image"
                parts.append({"type": kind, "mime_type": inline.get("mimeType") or inline.get("mime_type"), "data": inline.get("data")})
            elif "text" in p and not p.get("thought"):
                parts.append({"type": "text", "text": p["text"]})
    return parts


def call(model, parts, response_format=None, generation_config=None, timeout=120):
    """One request. Returns (output parts, (input tokens, output tokens)). Errors become GeminiError with Google's words."""
    import requests
    if fake():
        return _fake(parts, response_format)
    if not configured():
        raise GeminiError("GEMINI_API_KEY is not set")
    body = {"model": model, "input": parts}
    if response_format:
        body["response_format"] = response_format
    if generation_config:
        body["generation_config"] = generation_config
    headers = {"x-goog-api-key": settings.GEMINI_API_KEY, "Content-Type": "application/json",
               "Api-Revision": getattr(settings, "GEMINI_API_REVISION", "2026-05-20")}
    last = None
    for attempt in range(3):  # busy or a short outage: try again after a moment
        try:
            r = requests.post(URL, data=json.dumps(body), headers=headers, timeout=timeout)
        except requests.RequestException as exc:
            last = GeminiError(f"could not reach Gemini: {exc}")
            time.sleep(2 * (attempt + 1))
            continue
        try:
            data = r.json()
        except ValueError:
            data = {}
        if r.status_code in (429, 500, 502, 503, 504):
            last = GeminiError(f"Gemini is busy ({r.status_code})")
            time.sleep(3 * (attempt + 1))
            continue
        if r.status_code >= 400 or "error" in data:
            err = data.get("error") or {}
            raise GeminiError(f"{r.status_code} {err.get('status', '')}: {err.get('message') or r.text[:300]}".strip())
        return _outputs(data), _usage(data)
    raise last or GeminiError("Gemini did not answer")


# --- Words ----------------------------------------------------------------------------------------------

def words(model, system, user_parts, schema=None, max_tokens=2000, thinking="low"):
    """Text (or JSON when a schema is given). Returns (text, input tokens, output tokens)."""
    parts = [text_part(f"Instructions:\n{system}")] + (user_parts if isinstance(user_parts, list) else [text_part(user_parts)])
    fmt = {"type": "text", "mime_type": "application/json", "schema": schema} if schema else None
    config = {"max_output_tokens": max_tokens}
    if thinking:
        config["thinking_level"] = thinking
    out, (tin, tout) = call(model, parts, fmt, config, timeout=90)
    text = "".join(p.get("text", "") for p in out if p.get("type") == "text")
    return text, tin, tout


# --- Pictures and videos --------------------------------------------------------------------------------

def _media(out, kind):
    for p in out:
        if p.get("type") == kind and p.get("data"):
            return base64.b64decode(p["data"]), p.get("mime_type") or ""
    return None, ""


def image(model, parts, aspect="4:5", size="2K"):
    """One picture. Returns (bytes, mime, (tokens in, tokens out))."""
    fmt = {"type": "image", "mime_type": "image/png", "aspect_ratio": aspect, "image_size": size}
    out, usage = call(model, parts, fmt, timeout=180)
    data, mime = _media(out, "image")
    if not data:
        said = " ".join(p.get("text", "") for p in out if p.get("type") == "text")[:200]
        raise GeminiError(f"no picture came back{': ' + said if said else ''}")
    return data, mime or "image/png", usage


def video(model, parts, aspect="9:16", seconds=8, resolution="720p"):
    """One short video. Returns (mp4 bytes, mime, (tokens in, tokens out))."""
    fmt = {"type": "video", "mime_type": "video/mp4", "aspect_ratio": aspect, "resolution": resolution, "duration": f"{int(seconds)}s"}
    out, usage = call(model, parts, fmt, timeout=600)
    data, mime = _media(out, "video")
    if not data:
        said = " ".join(p.get("text", "") for p in out if p.get("type") == "text")[:200]
        raise GeminiError(f"no video came back{': ' + said if said else ''}")
    return data, mime or "video/mp4", usage
