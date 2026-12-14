"""The AI ad builder: one line about the business -> words, poster words, WhatsApp message, audience and budget.

Without AI (LLM_PROVIDER=mock) or when the AI adds a number the owner never gave, the template words are used.
"""
import logging

from apps.coach import limits, llm

log = logging.getLogger("growthpilot")

# Interests the app offers (and Meta can target). The AI may only pick from these.
INTERESTS = ["fashion", "shopping", "beauty", "weddings", "food", "home_decor", "gifts", "family", "fitness", "lifestyle", "travel", "kids",
             "jewellery", "technology", "education", "cars", "photography"]

# Category defaults: interests, age range, who it is for.
CATEGORY = {
    "boutique": (["fashion", "shopping", "weddings", "lifestyle"], 20, 45, "women"),
    "cafe": (["food", "family", "lifestyle"], 18, 40, "all"),
    "salon": (["beauty", "fashion", "weddings", "lifestyle"], 18, 45, "women"),
    "home_insta": (["shopping", "gifts", "home_decor", "lifestyle"], 20, 45, "all"),
    "retail": (["shopping", "family", "home_decor"], 22, 55, "all"),
    "restaurant": (["food", "family", "lifestyle"], 18, 50, "all"),
    "jewellery": (["jewellery", "weddings", "fashion"], 22, 55, "women"),
    "electronics": (["technology", "shopping"], 18, 45, "all"),
    "furniture": (["home_decor", "family", "shopping"], 25, 60, "all"),
    "grocery": (["food", "family", "shopping"], 22, 60, "all"),
    "fitness": (["fitness", "lifestyle"], 18, 45, "all"),
    "classes": (["education", "kids", "family"], 25, 50, "all"),
    "events": (["weddings", "photography", "family"], 22, 45, "all"),
    "auto": (["cars", "travel"], 18, 50, "all"),
    "travel": (["travel", "family", "lifestyle"], 22, 55, "all"),
    "other": (["shopping", "lifestyle", "family"], 20, 55, "all"),
}
DEFAULT_BUDGET = 300  # rupees a day: a small first test
DEFAULT_DAYS = 7

ANY_PRODUCT = {"en": "our collection", "ta": "எங்கள் collection", "hi": "हमारा collection"}
# When the owner named no product: what their kind of business sells, so the ad still reads naturally.
CATEGORY_PRODUCT = {
    "boutique": {"en": "the new collection", "ta": "புதிய collection", "hi": "नया collection"},
    "cafe": {"en": "fresh cakes and bakes", "ta": "fresh cakes, bakes", "hi": "ताज़ा cakes और bakes"},
    "salon": {"en": "beauty and bridal care", "ta": "அழகு, bridal சேவைகள்", "hi": "ब्यूटी और bridal सेवाएँ"},
    "home_insta": {"en": "handmade gifts", "ta": "கையால் செய்த பரிசுகள்", "hi": "हाथ से बने तोहफ़े"},
    "retail": {"en": "everything you need", "ta": "உங்களுக்குத் தேவையானவை அனைத்தும்", "hi": "आपकी ज़रूरत का सब सामान"},
    "restaurant": {"en": "fresh, tasty food", "ta": "சுவையான, fresh உணவு", "hi": "ताज़ा, स्वादिष्ट खाना"},
    "jewellery": {"en": "new jewellery designs", "ta": "புதிய நகை designs", "hi": "नए ज्वेलरी डिज़ाइन"},
    "electronics": {"en": "the latest mobiles and gadgets", "ta": "புதிய mobiles, gadgets", "hi": "नए मोबाइल और gadgets"},
    "furniture": {"en": "furniture for your home", "ta": "உங்கள் வீட்டுக்கான furniture", "hi": "आपके घर के लिए फ़र्नीचर"},
    "grocery": {"en": "your daily groceries", "ta": "தினசரி மளிகைப் பொருட்கள்", "hi": "रोज़ का किराना सामान"},
    "fitness": {"en": "a fitter you", "ta": "உடற்பயிற்சி membership", "hi": "फ़िटनेस membership"},
    "classes": {"en": "classes for your child", "ta": "உங்கள் குழந்தைக்கான வகுப்புகள்", "hi": "आपके बच्चे के लिए क्लासेस"},
    "events": {"en": "photos and decor for your event", "ta": "உங்கள் நிகழ்ச்சிக்கான photos, அலங்காரம்", "hi": "आपके इवेंट के लिए फ़ोटो और डेकोर"},
    "auto": {"en": "a full bike and car service", "ta": "பைக், கார் சர்வீஸ்", "hi": "बाइक और कार सर्विस"},
    "travel": {"en": "your next trip", "ta": "உங்கள் அடுத்த பயணம்", "hi": "आपकी अगली यात्रा"},
}

# Template words. {p} product, {where} "shop in city" (may be empty).
T = {
    "en": {
        "headline": "{p}, made for you",
        "text": "Looking for {p}?{where} Tap the button and chat with us on WhatsApp to see photos and order.",
        "where": " {shop} in {city} has just what you need.",
        "poster_cta": "Chat on WhatsApp",
        "whatsapp": "Hi! I saw your ad. Is {p} available?",
    },
    "ta": {
        "headline": "{p}, உங்களுக்காக",
        "text": "{p} தேடுகிறீர்களா?{where} Button-ஐத் தட்டி WhatsApp-ல் chat செய்யுங்கள், photos பார்த்து ஆர்டர் செய்யலாம்.",
        "where": " {city}-ல் உள்ள {shop}-ல் உங்களுக்கு வேண்டியது உள்ளது.",
        "poster_cta": "WhatsApp-ல் chat செய்யுங்கள்",
        "whatsapp": "வணக்கம்! உங்கள் ad பார்த்தேன். {p} கிடைக்குமா?",
    },
    "hi": {
        "headline": "{p}, आपके लिए",
        "text": "{p} ढूँढ रहे हैं?{where} Button दबाएँ और WhatsApp पर chat करें, photos देखें और ऑर्डर करें.",
        "where": " {city} में {shop} के पास आपकी ज़रूरत की चीज़ है.",
        "poster_cta": "WhatsApp पर chat करें",
        "whatsapp": "नमस्ते! आपका ad देखा. क्या {p} मिलेगा?",
    },
}

AD_TASK = """Build a Facebook and Instagram ad for this business that makes people message the owner on WhatsApp.
Write it for this kind of business and its customers (see the business details): the words, tone and audience must fit
what it sells and who buys it.
What the owner says about it: "{line}". Product to show: {product}. The owner's offer: {offer}.
Write:
"headline": at most 6 words, the ad headline.
"primary_text": 2 or 3 short sentences above the picture. End by asking people to tap the button and chat on WhatsApp.
"poster_headline": at most 4 words, the big text drawn on the picture.
"poster_cta": at most 4 words, for example "Chat on WhatsApp".
"whatsapp_text": the first message a customer sends after tapping, in the customer's voice, at most 15 words (for example "Hi! Is this available?").
"interests": 2 to 4 from this list only: {interests}.
"age_min" and "age_max": the customers' age range (18 to 65).
"gender": "all", "women" or "men".
Never add a price, discount, date, phone number, stock count or claim the owner did not give. Use the offer exactly as written, or none.
Return only JSON matching the schema."""

AD_SCHEMA = {
    "type": "object",
    "properties": {
        "headline": {"type": "string"}, "primary_text": {"type": "string"}, "poster_headline": {"type": "string"},
        "poster_cta": {"type": "string"}, "whatsapp_text": {"type": "string"},
        "interests": {"type": "array", "items": {"type": "string", "enum": INTERESTS}},
        "age_min": {"type": "integer"}, "age_max": {"type": "integer"},
        "gender": {"type": "string", "enum": ["all", "women", "men"]},
    },
    "required": ["headline", "primary_text", "poster_headline", "poster_cta", "whatsapp_text", "interests", "age_min", "age_max", "gender"],
    "additionalProperties": False,
}


def _lang(language):
    return language if language in T else "en"


def first_product(biz):
    for field in ("best_sellers", "products", "slow_movers"):
        for p in str(getattr(biz, field, "") or "").split(","):
            if p.strip():
                return p.strip()
    return ""


def template_ad(biz, product, offer, language):
    lang = _lang(language)
    t = T[lang]
    shop, city = (getattr(biz, "shop_name", "") or "").strip(), (getattr(biz, "city", "") or "").strip()
    # The shop name starts a sentence ("Meena Silks in Karur has ..."), so it starts with a capital.
    cap = lambda v: v[:1].upper() + v[1:]  # noqa: E731 - "chennai" -> "Chennai"; Tamil and Hindi have no capitals
    where = t["where"].format(shop=cap(shop), city=cap(city)) if shop and city else ""
    slug = getattr(getattr(biz, "segment", None), "slug", "") or "retail"
    p = product or CATEGORY_PRODUCT.get(slug, ANY_PRODUCT)[lang]
    interests, age_min, age_max, gender = CATEGORY.get(slug, CATEGORY["retail"])
    from apps.learning.ready import in_sentence
    text = t["text"].format(p=in_sentence(p, lang), where=where)
    if offer:
        text = f"{offer}. {text}"
    return {
        "headline": (lambda h: h[:1].upper() + h[1:])(t["headline"].format(p=p))[:80], "primary_text": text, "poster_headline": (lambda h: h[:1].upper() + h[1:])(product or shop or p)[:40],
        "poster_cta": t["poster_cta"], "whatsapp_text": t["whatsapp"].format(p=in_sentence(p, lang))[:200],
        "interests": list(interests), "age_min": age_min, "age_max": age_max, "gender": gender,
    }


def build_ad(user, line, product, offer, language, biz=None, context=None):
    """The ad's words and audience. The AI writes them when it is on; anything it invents falls back to the template.
    A guest (no account yet) passes user=None, an unsaved biz and the business details as context."""
    biz = biz or getattr(user, "business", None)
    fallback = template_ad(biz, product, offer, language)
    if llm.use_mock():
        if user:
            limits.record(user, "ad", "mock", 0, 0)
        return fallback
    task = AD_TASK.format(line=line or "(see the business details)", product=product or "their best seller",
                          offer=offer or "none, do not invent one", interests=", ".join(INTERESTS))
    try:
        data = llm._json_call(user, task, AD_SCHEMA, language, 1500, feature="ad", context=context)
    except Exception:  # noqa: BLE001 - the template is always there
        log.exception("ad builder failed")
        return fallback
    allowed = f"{line} {product} {offer}"
    out = dict(fallback)
    for key, cap in (("headline", 80), ("primary_text", 600), ("poster_headline", 40), ("poster_cta", 40), ("whatsapp_text", 200)):
        v = str(data.get(key) or "").strip()
        if v and not llm.invents_numbers(v, allowed):
            out[key] = v[:cap]
    picked = [i for i in data.get("interests") or [] if i in INTERESTS][:4]
    if picked:
        out["interests"] = picked
    try:
        lo, hi = int(data.get("age_min")), int(data.get("age_max"))
        if 18 <= lo < hi <= 65:
            out["age_min"], out["age_max"] = lo, hi
    except (TypeError, ValueError):
        pass
    if data.get("gender") in ("all", "women", "men"):
        out["gender"] = data["gender"]
    return out

