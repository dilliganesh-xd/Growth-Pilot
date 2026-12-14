"""Ready every morning: today's post, WhatsApp Status and customer message, written for this owner.

The owner does not have to learn marketing first. Each morning the app has one post ready (the phone draws the
poster from these words, the owner's product photo and brand kit), a Status line and a message for old customers.
The owner checks it and taps share: about 2 minutes. The short "why this works" line teaches as they go.

    GET  /api/ready                  today's pack (made on the first look of the day)
    POST /api/ready/again            write today's pack again (a few times a day)
    POST /api/ready/shared {item}    the owner shared "post", "status" or "message"

The day's theme follows the week (Monday new, Tuesday tip, ... Saturday weekend, Sunday thank you), and a festival
in the next few days takes over. Words come from the AI (small model) or, without it, from the templates below;
the AI may never add a price, discount, date or number the owner did not give.
"""
import datetime

from django.utils import timezone
from rest_framework.decorators import api_view
from rest_framework.response import Response

from apps.core.api import AppError
from apps.core.i18n import pick, tr
from apps.core.models import track

from .models import Festival, ReadyPack

LANGS = ("en", "ta", "hi")
ITEMS = ("post", "status", "message")
REWRITES = 3  # "Write again" this many times a day
FESTIVAL_DAYS = 6  # a festival this many days ahead (or sooner) is the day's theme

# Monday .. Sunday. Layout is the poster layout the phone draws ("new", "style" or "offer").
WEEK = ["new", "tip", "love", "behind", "best", "weekend", "thanks"]
LAYOUT = {"new": "new", "tip": "style", "love": "style", "behind": "new", "best": "new", "weekend": "offer",
          "thanks": "style", "festival": "offer"}

THEME_NAME = {
    "new": {"en": "Show something new", "ta": "புதியதைக் காட்டுங்கள்", "hi": "कुछ नया दिखाएँ"},
    "tip": {"en": "Share a useful tip", "ta": "ஒரு பயனுள்ள tip பகிருங்கள்", "hi": "एक काम का tip दें"},
    "love": {"en": "Customer love", "ta": "வாடிக்கையாளர் அன்பு", "hi": "ग्राहकों का प्यार"},
    "behind": {"en": "Behind the scenes", "ta": "கடையின் உள்ளே", "hi": "दुकान के अंदर"},
    "best": {"en": "Your best seller", "ta": "அதிகம் விற்பது", "hi": "सबका पसंदीदा"},
    "weekend": {"en": "Weekend special", "ta": "வார இறுதி special", "hi": "Weekend special"},
    "thanks": {"en": "Say thank you", "ta": "நன்றி சொல்லுங்கள்", "hi": "शुक्रिया कहें"},
    "festival": {"en": "{f} is coming", "ta": "{f} வருகிறது", "hi": "{f} आ रहा है"},
}

ANY_PRODUCT = {"en": "products", "ta": "பொருட்கள்", "hi": "सामान"}
# When the owner has not listed products: a plain word for what this kind of business sells. No "our" in it: the
# sentences already say "our {p}".
SEGMENT_PRODUCT = {
    "boutique": {"en": "new collection", "ta": "புதிய collection", "hi": "नया collection"},
    "cafe": {"en": "cakes and bakes", "ta": "cakes, bakes", "hi": "cakes और bakes"},
    "salon": {"en": "beauty services", "ta": "அழகு சேவைகள்", "hi": "ब्यूटी सेवाएँ"},
    "home_insta": {"en": "handmade products", "ta": "கையால் செய்த பொருட்கள்", "hi": "हाथ से बना सामान"},
    "restaurant": {"en": "food", "ta": "உணவு", "hi": "खाना"},
    "jewellery": {"en": "jewellery designs", "ta": "நகை designs", "hi": "ज्वेलरी डिज़ाइन"},
    "electronics": {"en": "mobiles and gadgets", "ta": "mobiles, gadgets", "hi": "मोबाइल और gadgets"},
    "furniture": {"en": "furniture", "ta": "furniture", "hi": "फ़र्नीचर"},
    "grocery": {"en": "groceries", "ta": "மளிகைப் பொருட்கள்", "hi": "किराना सामान"},
    "fitness": {"en": "fitness plans", "ta": "fitness plans", "hi": "फ़िटनेस plans"},
    "classes": {"en": "classes", "ta": "வகுப்புகள்", "hi": "क्लासेस"},
    "events": {"en": "photo and decor services", "ta": "photo, அலங்காரச் சேவைகள்", "hi": "फ़ोटो और डेकोर सेवाएँ"},
    "auto": {"en": "bike and car service", "ta": "பைக், கார் சர்வீஸ்", "hi": "बाइक और कार सर्विस"},
    "travel": {"en": "tour packages", "ta": "tour packages", "hi": "टूर पैकेज"},
}


def fallback_product(user, lang):
    """What to name in a post when the owner listed no products."""
    slug = getattr(getattr(getattr(user, "business", None), "segment", None), "slug", "") or ""
    return SEGMENT_PRODUCT.get(slug, ANY_PRODUCT)[lang]

# Template words: headline, cta, caption, status, message, tip. {p} product, {f} festival.
T = {
    "en": {
        "new": ("Just in", "Message us to order", "Just in: {p} ✨ Come and see it before it's gone. Message us on WhatsApp to order.",
                "New today: {p}. Message me to see more photos.",
                "Hi! We just got new {p}. I thought of you. Shall I send you photos?",
                "New things get the most views. Showing something new every week tells people your shop is active."),
        "tip": ("A quick tip", "Save this post", "A quick tip about {p}: ask us which one suits you best before you buy. We are happy to help you choose. Save this post!",
                "Not sure which {p} to pick? Ask me, I'll help you choose.",
                "Hi! If you ever need help choosing {p}, just message me. Happy to help, no need to buy.",
                "Helpful posts get saved and shared. People buy from the shop that helped them first."),
        "love": ("Thank you, customers", "Message us today", "Thank you to every customer who chose our {p}. Your trust means everything to us. 🙏",
                 "Thank you to everyone who bought {p} this week! 🙏",
                 "Hi! Thank you for shopping with us. If you liked your {p}, a short review or a photo would mean a lot to us.",
                 "People trust other customers more than ads. Asking for a review or a photo builds that trust."),
        "behind": ("Behind the scenes", "Message us anytime", "A peek behind the scenes: this is how we pick and get every {p} ready for you. Small shop, lots of care. 💛",
                   "Getting today's {p} ready for you. Message me if you want one kept aside.",
                   "Hi! We are getting {p} ready today. Shall I keep one aside for you?",
                   "Behind-the-scenes posts show the real people behind the shop. That makes customers feel close to you."),
        "best": ("Our best seller", "Order on WhatsApp", "Our customers' favourite: {p}. Not tried it yet? This is the one to start with. Message us on WhatsApp to order.",
                 "Everyone's favourite: {p}. Message me to order yours.",
                 "Hi! Customers ask for our {p} the most. Shall I keep one for you?",
                 "Best sellers already work. Showing them again brings quick enquiries."),
        "weekend": ("Weekend special", "WhatsApp us today", "This weekend: {p}. Message us on WhatsApp today and we will keep yours ready.",
                    "Weekend special: {p}. Message me and I'll keep yours ready.",
                    "Hi! This weekend we have {p}. Shall I keep one ready for you?",
                    "People plan their shopping for the weekend. A Saturday post reaches them just in time."),
        "thanks": ("Thank you", "See you soon", "Thank you for a lovely week! Every message and every order means a lot to our small shop. See you again soon. 🙏",
                   "Thank you for this week! See you again soon. 🙏",
                   "Hi! It's been a while. We have {p} now. Would you like to see photos?",
                   "Old customers buy again more easily than new ones. A friendly hello once a week brings them back."),
        "festival": ("{f} special", "Order early", "{f} is coming! 🎉 Get your {p} in time. Message us on WhatsApp to order early.",
                     "{f} is coming! Order your {p} early. Message me.",
                     "Hi! {f} is coming soon. Shall I keep {p} ready for you? Order early to get the best pick.",
                     "People shop a few days before a festival. Posting early gets you their first enquiries."),
    },
    "ta": {
        "new": ("புதிய வரவு", "ஆர்டருக்கு message செய்யுங்கள்", "புதிய வரவு: {p} ✨ தீர்வதற்குள் வந்து பாருங்கள். ஆர்டர் செய்ய WhatsApp-ல் message செய்யுங்கள்.",
                "இன்று புதிதாக: {p}. மேலும் photos பார்க்க message செய்யுங்கள்.",
                "வணக்கம்! புதிய {p} வந்துள்ளது. உங்களுக்கு photos அனுப்பட்டுமா?",
                "புதிய பொருட்களை அதிகம் பேர் பார்ப்பார்கள். வாரம் ஒருமுறை புதியதைக் காட்டினால் உங்கள் கடை active என்று மக்களுக்குத் தெரியும்."),
        "tip": ("ஒரு சிறிய tip", "இந்த post-ஐ save செய்யுங்கள்", "{p} பற்றி ஒரு tip: வாங்கும் முன் உங்களுக்கு எது பொருத்தம் என்று எங்களிடம் கேளுங்கள். தேர்வு செய்ய மகிழ்ச்சியுடன் உதவுவோம். Save செய்யுங்கள்!",
                "எந்த {p} எடுப்பது என்று தெரியவில்லையா? கேளுங்கள், உதவுகிறோம்.",
                "வணக்கம்! {p} தேர்வு செய்ய உதவி வேண்டுமென்றால் message செய்யுங்கள். வாங்க வேண்டிய அவசியமில்லை, உதவ மகிழ்ச்சி.",
                "உதவும் posts-ஐ மக்கள் save செய்து பகிர்வார்கள். முதலில் உதவிய கடையிடமே மக்கள் வாங்குவார்கள்."),
        "love": ("நன்றி வாடிக்கையாளர்களே", "இன்றே message செய்யுங்கள்", "எங்கள் {p}-ஐத் தேர்ந்தெடுத்த ஒவ்வொரு வாடிக்கையாளருக்கும் நன்றி. உங்கள் நம்பிக்கையே எங்களுக்கு எல்லாம். 🙏",
                 "இந்த வாரம் {p} வாங்கிய அனைவருக்கும் நன்றி! 🙏",
                 "வணக்கம்! எங்களிடம் வாங்கியதற்கு நன்றி. உங்கள் {p} பிடித்திருந்தால், ஒரு சிறிய review அல்லது photo அனுப்புங்கள், எங்களுக்கு மிகவும் உதவும்.",
                 "விளம்பரங்களை விட மற்ற வாடிக்கையாளர்களையே மக்கள் அதிகம் நம்புவார்கள். Review அல்லது photo கேட்பது அந்த நம்பிக்கையை வளர்க்கும்."),
        "behind": ("கடையின் உள்ளே", "எப்போதும் message செய்யலாம்", "கடையின் உள்ளே ஒரு பார்வை: ஒவ்வொரு {p}-ஐயும் உங்களுக்காக இப்படித்தான் தேர்ந்தெடுத்துத் தயார் செய்கிறோம். சிறிய கடை, நிறைய அக்கறை. 💛",
                   "இன்றைய {p} உங்களுக்காகத் தயாராகிறது. ஒன்றை எடுத்து வைக்க message செய்யுங்கள்.",
                   "வணக்கம்! இன்று {p} தயார் செய்கிறோம். உங்களுக்கு ஒன்று எடுத்து வைக்கட்டுமா?",
                   "கடையின் உள்ளே எடுத்த posts, கடையின் பின்னால் உள்ள உண்மையான மனிதர்களைக் காட்டும். அது வாடிக்கையாளர்களை உங்களிடம் நெருக்கமாக்கும்."),
        "best": ("அதிகம் விற்பது", "WhatsApp-ல் ஆர்டர் செய்யுங்கள்", "எங்கள் வாடிக்கையாளர்களின் விருப்பம்: {p}. இன்னும் முயற்சி செய்யவில்லையா? இதிலிருந்து தொடங்குங்கள். ஆர்டர் செய்ய WhatsApp-ல் message செய்யுங்கள்.",
                 "அனைவருக்கும் பிடித்தது: {p}. ஆர்டர் செய்ய message செய்யுங்கள்.",
                 "வணக்கம்! வாடிக்கையாளர்கள் அதிகம் கேட்பது எங்கள் {p}. உங்களுக்கு ஒன்று எடுத்து வைக்கட்டுமா?",
                 "அதிகம் விற்பவை ஏற்கனவே வேலை செய்கின்றன. அவற்றை மீண்டும் காட்டினால் விரைவில் விசாரணைகள் வரும்."),
        "weekend": ("வார இறுதி special", "இன்றே WhatsApp செய்யுங்கள்", "இந்த வார இறுதியில்: {p}. இன்றே WhatsApp-ல் message செய்யுங்கள், உங்களுக்காகத் தயாராக வைக்கிறோம்.",
                    "வார இறுதி special: {p}. message செய்யுங்கள், உங்களுக்காகத் தயாராக வைக்கிறோம்.",
                    "வணக்கம்! இந்த வார இறுதியில் {p} உள்ளது. உங்களுக்கு ஒன்று தயாராக வைக்கட்டுமா?",
                    "மக்கள் வார இறுதிக்கு shopping திட்டமிடுவார்கள். சனிக்கிழமை post சரியான நேரத்தில் அவர்களைச் சேரும்."),
        "thanks": ("நன்றி", "விரைவில் சந்திப்போம்", "அருமையான வாரத்துக்கு நன்றி! ஒவ்வொரு message-ம் ஒவ்வொரு ஆர்டரும் எங்கள் சிறிய கடைக்கு மிகவும் முக்கியம். விரைவில் மீண்டும் சந்திப்போம். 🙏",
                   "இந்த வாரத்துக்கு நன்றி! விரைவில் சந்திப்போம். 🙏",
                   "வணக்கம்! நீண்ட நாள் ஆகிவிட்டது. இப்போது {p} உள்ளது. photos பார்க்க விருப்பமா?",
                   "பழைய வாடிக்கையாளர்கள் புதியவர்களை விட எளிதாக மீண்டும் வாங்குவார்கள். வாரம் ஒருமுறை அன்பான வணக்கம் அவர்களைத் திரும்பக் கொண்டுவரும்."),
        "festival": ("{f} special", "முன்கூட்டியே ஆர்டர் செய்யுங்கள்", "{f} வருகிறது! 🎉 உங்கள் {p}-ஐ நேரத்துக்கு வாங்குங்கள். முன்கூட்டியே ஆர்டர் செய்ய WhatsApp-ல் message செய்யுங்கள்.",
                     "{f} வருகிறது! உங்கள் {p}-ஐ முன்கூட்டியே ஆர்டர் செய்யுங்கள். message செய்யுங்கள்.",
                     "வணக்கம்! {f} விரைவில் வருகிறது. உங்களுக்கு {p} தயாராக வைக்கட்டுமா? முன்கூட்டியே ஆர்டர் செய்தால் நல்லதைத் தேர்ந்தெடுக்கலாம்.",
                     "விழாவுக்குச் சில நாட்கள் முன்பே மக்கள் வாங்குவார்கள். முன்கூட்டியே post செய்தால் முதல் விசாரணைகள் உங்களுக்கு வரும்."),
    },
    "hi": {
        "new": ("नया आया है", "ऑर्डर के लिए message करें", "नया आया है: {p} ✨ खत्म होने से पहले आकर देखें. ऑर्डर के लिए WhatsApp पर message करें.",
                "आज नया: {p}. और photos के लिए message करें.",
                "नमस्ते! नए {p} आए हैं. आपके लिए photos भेजें?",
                "नई चीज़ें सबसे ज़्यादा देखी जाती हैं. हर हफ्ते कुछ नया दिखाने से लोगों को पता चलता है कि आपकी दुकान active है."),
        "tip": ("एक छोटा tip", "इस post को save करें", "{p} के बारे में एक tip: खरीदने से पहले हमसे पूछें कि आपके लिए कौन सा सही है. चुनने में मदद करके हमें खुशी होगी. Save करें!",
                "कौन सा {p} लें, समझ नहीं आ रहा? पूछिए, पूरी मदद मिलेगी.",
                "नमस्ते! {p} चुनने में कभी मदद चाहिए तो message करें. खरीदना ज़रूरी नहीं, मदद करके खुशी होगी.",
                "मदद करने वाली posts save और share होती हैं. लोग उसी दुकान से खरीदते हैं जिसने पहले मदद की."),
        "love": ("शुक्रिया ग्राहकों", "आज ही message करें", "हमारे {p} चुनने वाले हर ग्राहक का शुक्रिया. आपका भरोसा ही हमारी सबसे बड़ी पूँजी है. 🙏",
                 "इस हफ्ते {p} खरीदने वाले सभी का शुक्रिया! 🙏",
                 "नमस्ते! हमसे खरीदने के लिए शुक्रिया. अगर आपको {p} पसंद आया, तो एक छोटा review या photo भेजें, हमें बहुत मदद मिलेगी.",
                 "लोग ads से ज़्यादा दूसरे ग्राहकों पर भरोसा करते हैं. Review या photo माँगने से वह भरोसा बनता है."),
        "behind": ("दुकान के अंदर", "कभी भी message करें", "दुकान के अंदर की एक झलक: हर {p} को हम आपके लिए ऐसे चुनते और तैयार करते हैं. छोटी दुकान, ढेर सारी परवाह. 💛",
                   "आज के {p} आपके लिए तैयार हो रहे हैं. एक अलग रखवाना हो तो message करें.",
                   "नमस्ते! आज हम {p} तैयार कर रहे हैं. आपके लिए एक अलग रख दें?",
                   "दुकान के अंदर की posts असली लोगों को दिखाती हैं. इससे ग्राहक आपसे जुड़ाव महसूस करते हैं."),
        "best": ("सबका पसंदीदा", "WhatsApp पर ऑर्डर करें", "हमारे ग्राहकों का पसंदीदा: {p}. अभी तक नहीं आज़माया? यहीं से शुरू करें. ऑर्डर के लिए WhatsApp पर message करें.",
                 "सबका पसंदीदा: {p}. अपना ऑर्डर करने के लिए message करें.",
                 "नमस्ते! ग्राहक सबसे ज़्यादा हमारा {p} माँगते हैं. आपके लिए एक रख दें?",
                 "सबसे ज़्यादा बिकने वाली चीज़ें पहले से काम कर रही हैं. उन्हें फिर दिखाने से जल्दी पूछताछ आती है."),
        "weekend": ("Weekend special", "आज ही WhatsApp करें", "इस weekend: {p}. आज ही WhatsApp पर message करें, हम आपका तैयार रखेंगे.",
                    "Weekend special: {p}. Message करें, आपका तैयार रखेंगे.",
                    "नमस्ते! इस weekend हमारे पास {p} है. आपके लिए एक तैयार रख दें?",
                    "लोग weekend की shopping पहले से सोचते हैं. शनिवार की post उन तक सही समय पर पहुँचती है."),
        "thanks": ("शुक्रिया", "जल्द मिलते हैं", "इस शानदार हफ्ते के लिए शुक्रिया! हर message और हर ऑर्डर हमारी छोटी दुकान के लिए बहुत मायने रखता है. जल्द फिर मिलेंगे. 🙏",
                   "इस हफ्ते के लिए शुक्रिया! जल्द फिर मिलेंगे. 🙏",
                   "नमस्ते! काफी दिन हो गए. अब हमारे पास {p} हैं. photos देखना चाहेंगे?",
                   "पुराने ग्राहक नए ग्राहकों से ज़्यादा आसानी से फिर खरीदते हैं. हफ्ते में एक बार प्यार से नमस्ते उन्हें वापस लाता है."),
        "festival": ("{f} special", "पहले से ऑर्डर करें", "{f} आ रहा है! 🎉 अपना {p} समय पर ले लें. पहले से ऑर्डर के लिए WhatsApp पर message करें.",
                     "{f} आ रहा है! अपना {p} पहले से ऑर्डर करें. Message करें.",
                     "नमस्ते! {f} जल्द आ रहा है. आपके लिए {p} तैयार रख दें? पहले ऑर्डर करने पर अच्छी पसंद मिलती है.",
                     "लोग त्योहार से कुछ दिन पहले खरीदते हैं. पहले post करने से पहली पूछताछ आपको मिलती है."),
    },
}


def _lang(user):
    return user.language if user.language in LANGS else "en"


def _split(value):
    return [p.strip() for p in str(value or "").split(",") if p.strip()]


def products(user):
    """The owner's products, best sellers first; slow movers last (they go on offer days)."""
    biz = getattr(user, "business", None)
    if biz is None:
        return [], [], []
    return _split(biz.best_sellers), _split(biz.products), _split(biz.slow_movers)


def festival_ahead(day):
    return Festival.objects.filter(date__gte=day, date__lte=day + datetime.timedelta(days=FESTIVAL_DAYS)).order_by("date").first()


def plan_for(user, day):
    """The day's theme, product and festival. No AI: also used by the morning reminder."""
    fest = festival_ahead(day)
    theme = "festival" if fest else WEEK[day.weekday()]
    best, main, slow = products(user)
    if theme == "weekend":
        pool = slow + main + best
    elif theme in ("best", "festival"):
        pool = best + main + slow
    else:
        pool = main + best + slow
    pool = list(dict.fromkeys(pool))  # each product once, order kept
    lang = _lang(user)
    product = pool[(day.toordinal() // 7) % len(pool)] if pool else fallback_product(user, lang)
    return theme, product, fest


def theme_name(theme, fest):
    fname = tr(fest, "name") if fest else {}
    return {lang: THEME_NAME[theme][lang].replace("{f}", pick(fname, lang)).strip() for lang in LANGS}


def in_sentence(product, lang):
    """A product label from the owner's answers ("Sarees") reads better mid-sentence in English as "sarees";
    names with more capitals ("Kanchipuram Silk") stay as typed."""
    if lang == "en" and product[:1].isupper() and product[1:] == product[1:].lower():
        return product[:1].lower() + product[1:]
    return product


def template_words(theme, product, fest, lang):
    h, cta, cap, status, msg, tip = T[lang][theme]
    product = in_sentence(product, lang)
    fname = pick(tr(fest, "name"), lang) if fest else ""

    def fill(s):
        return s.replace("{p}", product).replace("{f}", fname)
    return {"headline": fill(h)[:40], "cta": fill(cta)[:40], "caption": fill(cap), "status": fill(status),
            "message": fill(msg), "tip": tip}


def _write(user, theme, product, fest, lang, again=False):
    from apps.coach import llm
    fallback = template_words(theme, product, fest, lang)
    words = llm.ready_words(user, theme, THEME_NAME[theme]["en"], product,
                            pick(tr(fest, "name"), "en") if fest else "", lang, fallback, again=again)
    return {**fallback, **words, "tip": fallback["tip"]}


def get_pack(user, day=None):
    """Today's pack, made on the first look of the day (or again when the owner changed language)."""
    day = day or timezone.localdate()
    lang = _lang(user)
    pack = ReadyPack.objects.filter(user=user, date=day).first()
    if pack is not None and (pack.language == lang or pack.shared):
        return pack
    theme, product, fest = plan_for(user, day)
    words = _write(user, theme, product, fest, lang)
    if pack is None:
        pack = ReadyPack.objects.create(user=user, date=day, language=lang, theme=theme, product=product,
                                        festival=fest, words=words)
        track("ready_made", user, theme=theme)
    else:
        pack.language, pack.words = lang, words
        pack.save(update_fields=["language", "words"])
    return pack


def streak(user, day=None):
    """Days in a row the owner shared something from the pack, counting today only once it is shared."""
    day = day or timezone.localdate()
    days = set(ReadyPack.objects.filter(user=user, date__gte=day - datetime.timedelta(days=60))
               .exclude(shared=[]).values_list("date", flat=True))
    n, d = 0, day if day in days else day - datetime.timedelta(days=1)
    while d in days:
        n += 1
        d -= datetime.timedelta(days=1)
    return n


def payload(pack):
    user = pack.user
    biz = getattr(user, "business", None)
    return {
        "date": pack.date,
        "theme": pack.theme,
        "theme_name": theme_name(pack.theme, pack.festival),
        "layout": LAYOUT[pack.theme],
        "product": pack.product,
        "festival": {"id": pack.festival_id, "name": tr(pack.festival, "name"), "date": pack.festival.date} if pack.festival else None,
        "language": pack.language,
        **{k: pack.words.get(k, "") for k in ("headline", "cta", "caption", "status", "message", "tip")},
        "shared": list(pack.shared),
        "again_left": max(0, REWRITES - pack.rewrites),
        "streak": streak(user, pack.date),
        "has_products": bool(biz and (biz.products or biz.best_sellers or biz.slow_movers)),
    }


def _require(user):
    from apps.growth.views import require_plan
    require_plan(user)


@api_view(["GET"])
def ready(request):
    _require(request.user)
    return Response(payload(get_pack(request.user)))


@api_view(["POST"])
def ready_again(request):
    _require(request.user)
    pack = get_pack(request.user)
    if pack.rewrites >= REWRITES:
        raise AppError("limit_reached", "You have written today's post again a few times. Tomorrow's will be ready in the morning.", status_code=429)
    theme, product, fest = pack.theme, pack.product, pack.festival
    # Again: the next product, so the owner gets a real choice (the theme stays the day's).
    best, main, slow = products(request.user)
    pool = list(dict.fromkeys(best + main + slow))
    if len(pool) > 1 and product in pool:
        product = pool[(pool.index(product) + 1) % len(pool)]
    pack.words = _write(request.user, theme, product, fest, _lang(request.user), again=True)
    pack.product, pack.language, pack.rewrites = product, _lang(request.user), pack.rewrites + 1
    pack.save(update_fields=["words", "product", "language", "rewrites"])
    track("ready_again", request.user, theme=theme)
    return Response(payload(pack))


@api_view(["POST"])
def ready_shared(request):
    _require(request.user)
    item = request.data.get("item")
    if item not in ITEMS:
        raise AppError("bad_item", "Unknown item.")
    pack = get_pack(request.user)
    if item not in pack.shared:
        pack.shared = [*pack.shared, item]
        pack.save(update_fields=["shared"])
        track("ready_shared", request.user, item=item, theme=pack.theme)
    return Response(payload(pack))
