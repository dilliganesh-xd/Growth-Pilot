"""Translated content goes to the app in all languages at once, so switching
language is instant and works offline. Missing translations fall back to English."""

LANGS = ("en", "ta", "hi")


def tr(obj, field):
    base = getattr(obj, f"{field}_en", None) or getattr(obj, field, "") or ""
    return {lang: (getattr(obj, f"{field}_{lang}", None) or base) for lang in LANGS}


def tr_lines(obj, field):
    """A text field holding one item per line, as a list per language."""
    return {lang: [ln.strip() for ln in text.splitlines() if ln.strip()] for lang, text in tr(obj, field).items()}


def pick(value, lang):
    if isinstance(value, dict):
        return value.get(lang) or value.get("en") or ""
    return value
