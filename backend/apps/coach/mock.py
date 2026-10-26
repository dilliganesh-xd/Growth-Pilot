"""Template answers used when LLM_PROVIDER=mock (development and demos).

They follow the same shape as real model output so every screen can be built
and tested without an API key or any cost."""
import re


def _product(topic, user):
    biz = getattr(user, "business", None)
    return (topic or (biz.products.split(",")[0] if biz and biz.products else "") or "new collection").strip()


T = {
    "posts": {
        "en": [("Show", "New arrival: {p} ✨ Soft, comfortable and made for everyday wear. Message us to order."),
               ("Help", "3 ways to style your {p}: for office, for festivals and for weekend outings. Save this post!"),
               ("Sell", "Limited pieces this week: {p}. Message us on WhatsApp today and we'll hold your size.")],
        "ta": [("Show", "புதிய வரவு: {p} ✨ மென்மையானது, தினமும் அணிய ஏற்றது. ஆர்டர் செய்ய message செய்யுங்கள்."),
               ("Help", "உங்கள் {p}-ஐ 3 விதமாக அணியலாம்: office-க்கு, விழாக்களுக்கு, வார இறுதிக்கு. இந்த post-ஐ save செய்யுங்கள்!"),
               ("Sell", "இந்த வாரம் குறைந்த அளவே: {p}. இன்றே WhatsApp-ல் message செய்யுங்கள், உங்கள் size-ஐ எடுத்து வைக்கிறோம்.")],
        "hi": [("Show", "नया आगमन: {p} ✨ मुलायम, आरामदायक और रोज़ पहनने के लिए। ऑर्डर के लिए message करें।"),
               ("Help", "अपने {p} को 3 तरीकों से पहनें: office के लिए, त्योहारों के लिए और weekend के लिए। इस post को save करें!"),
               ("Sell", "इस हफ्ते सीमित पीस: {p}. आज ही WhatsApp पर message करें, हम आपका size रख लेंगे।")],
    },
    "caption": {
        "en": [("Short", "{p} that feels as good as it looks ✨ DM to order."),
               ("Story", "Every {p} we sell is picked by hand. This one is a customer favourite, and we can see why. Message us to see it on video."),
               ("Offer", "This week only: a free gift with every {p}. Message us on WhatsApp to book yours.")],
    },
    "offer": {
        "en": [("WhatsApp", "Hello! This week only: 10% off on {p} 🎉 Reply 'YES' and we'll send you the photos. Offer ends Sunday."),
               ("Instagram", "Weekend offer on {p} ✨ 10% off till Sunday. Message us on WhatsApp to order. Limited pieces.")],
        "ta": [("WhatsApp", "வணக்கம்! இந்த வாரம் மட்டும்: {p}-க்கு 10% offer 🎉 'YES' என reply செய்யுங்கள், photos அனுப்புகிறோம். ஞாயிறு வரை மட்டும்."),
               ("Instagram", "வார இறுதி offer: {p} ✨ ஞாயிறு வரை 10% தள்ளுபடி. ஆர்டர் செய்ய WhatsApp-ல் message செய்யுங்கள்.")],
        "hi": [("WhatsApp", "नमस्ते! सिर्फ इस हफ्ते: {p} पर 10% offer 🎉 'YES' reply करें, हम photos भेज देंगे। Offer रविवार तक।"),
               ("Instagram", "Weekend offer: {p} ✨ रविवार तक 10% छूट। ऑर्डर के लिए WhatsApp पर message करें।")],
    },
    "followup": {
        "en": [("After 1 day", "Hi! You asked about the {p} yesterday. It's still available in your size. Shall I keep one for you?"),
               ("After 3 days", "Hello again! We just got a few more {p} in new colours. Would you like to see photos?"),
               ("After they buy", "Thank you for shopping with us! 💛 Hope you love your {p}. Send us a photo when you wear it, we'd love to see it.")],
        "ta": [("After 1 day", "வணக்கம்! நேற்று {p} பற்றி கேட்டீர்கள். உங்கள் size இன்னும் இருக்கிறது. ஒன்று எடுத்து வைக்கட்டுமா?"),
               ("After 3 days", "மீண்டும் வணக்கம்! புதிய நிறங்களில் {p} வந்துள்ளது. photos பார்க்க விரும்புகிறீர்களா?"),
               ("After they buy", "எங்களிடம் வாங்கியதற்கு நன்றி! 💛 உங்கள் {p} பிடித்திருக்கும் என நம்புகிறோம். அணிந்த photo அனுப்புங்கள்!")],
        "hi": [("After 1 day", "नमस्ते! कल आपने {p} के बारे में पूछा था। आपका size अभी उपलब्ध है। क्या मैं एक रख दूँ?"),
               ("After 3 days", "फिर से नमस्ते! नए रंगों में {p} आए हैं। क्या आप photos देखना चाहेंगे?"),
               ("After they buy", "हमसे खरीदारी के लिए धन्यवाद! 💛 उम्मीद है आपको {p} पसंद आया। पहनकर photo ज़रूर भेजें!")],
    },
    "replies": {
        "en": [("Price", "Thank you for asking! The price is Rs [price]. Shall I share more photos?"),
               ("Size", "We have sizes [S to XXL]. Tell me your usual size and I'll check the fit for you."),
               ("Stock", "Yes, it's in stock right now. Only a few pieces left, so I can hold one for you today."),
               ("Delivery", "We deliver in [city] in [2-3] days. Cash on delivery and UPI both work.")],
        "ta": [("Price", "கேட்டதற்கு நன்றி! விலை Rs [price]. மேலும் photos அனுப்பட்டுமா?"),
               ("Size", "எங்களிடம் [S முதல் XXL] வரை size உள்ளது. உங்கள் size சொல்லுங்கள், சரிபார்க்கிறேன்."),
               ("Stock", "ஆம், இப்போது stock உள்ளது. சில pieces மட்டுமே உள்ளன, இன்று ஒன்று எடுத்து வைக்கலாம்."),
               ("Delivery", "[city]-ல் [2-3] நாளில் delivery. Cash on delivery, UPI இரண்டும் உண்டு.")],
        "hi": [("Price", "पूछने के लिए धन्यवाद! कीमत Rs [price] है। क्या और photos भेजूँ?"),
               ("Size", "हमारे पास [S से XXL] तक size हैं। अपना size बताइए, मैं fit check कर दूँगी।"),
               ("Stock", "हाँ, अभी stock में है। कुछ ही पीस बचे हैं, आज एक रख सकती हूँ।"),
               ("Delivery", "[city] में [2-3] दिन में delivery। Cash on delivery और UPI दोनों चलते हैं।")],
    },
    "reel": {
        "en": [("Hook", "\"Stop scrolling if you love {p}!\" (hold the product close to the camera)"),
               ("Shots", "1. Fold-open reveal of the {p}\n2. Close-up of the fabric and detail\n3. Customer or model wearing it\n4. Price tag and 'Message us' text on screen"),
               ("Caption", "Which colour would you pick? Comment 1, 2 or 3 👇 Message us on WhatsApp to order.")],
    },
    "description": {
        "en": [("Short", "{p}: soft, breathable fabric, easy to wear all day. Available in 3 colours."),
               ("Detailed", "Meet our {p}. Made from soft, breathable fabric with neat finishing, it works for office days and family functions alike. Easy to wash, keeps its colour. Message us for sizes and colours.")],
    },
    "complaint": {
        "en": [("Reply", "I'm really sorry about this. Thank you for telling us. Please send a photo, and we will replace it or refund you, whichever you prefer."),
               ("What to do next", "1. Reply within 1 hour\n2. Offer a replacement or refund without arguing\n3. Check the rest of that batch before selling more")],
    },
    "profile": {
        "en": [("Who we are", "A women's boutique in your city with handpicked {p} for everyday and festive wear. Order easily on WhatsApp."),
               ("Our ideal customer", "Working women aged 25-40\nWant good quality without mall prices\nShop on Instagram and WhatsApp"),
               ("What makes us different", "Handpicked pieces, not bulk stock\nPersonal size help on WhatsApp\nFast local delivery")],
    },
    "plan": {
        "en": [("Week 1", "Fix your Instagram bio and Google profile\nSave 4 WhatsApp quick replies\nPost 3 times: show, help, sell"),
               ("Week 2", "Post 3 times\nMessage everyone who asked, within 24 hours\nMake 1 Reel"),
               ("Week 3", "Give one weekend offer\nTell old customers about new stock\nPost 3 times"),
               ("Week 4", "Check: which posts made people ask?\nAsk 5 happy customers for reviews\nPlan next month's offer")],
    },
}

T["photo"] = {
    "en": [("Instagram", "New in: {p} ✨ Picked by hand for everyday and festive wear. Message us on WhatsApp to order."),
           ("WhatsApp", "Hello! Thank you for asking about the {p}. The price is Rs [price] and we have sizes [sizes]. Shall I keep one for you?"),
           ("Weekend offer", "Weekend offer: 10% off on the {p} 🎉 Till Sunday only. Reply 'YES' on WhatsApp to book yours."),
           ("Reel", "Hook: \"Wait till you see this {p}!\"\n1. Slow reveal of the {p}\n2. Close-up of the detail\n3. Worn or held in daylight\n4. Price and 'Message us' on screen")],
    "ta": [("Instagram", "புதிய வரவு: {p} ✨ தினமும், விழாக்களுக்கும் அணிய கைத்தேர்வு. ஆர்டர் செய்ய WhatsApp-ல் message செய்யுங்கள்."),
           ("WhatsApp", "வணக்கம்! {p} பற்றி கேட்டதற்கு நன்றி. விலை Rs [price], [sizes] size உள்ளது. ஒன்று எடுத்து வைக்கட்டுமா?"),
           ("Weekend offer", "வார இறுதி offer: {p}-க்கு 10% தள்ளுபடி 🎉 ஞாயிறு வரை மட்டும். புக் செய்ய WhatsApp-ல் 'YES' என reply செய்யுங்கள்."),
           ("Reel", "Hook: \"இந்த {p}-ஐப் பாருங்கள்!\"\n1. {p} மெதுவாகக் காட்டுதல்\n2. நுணுக்கத்தின் close-up\n3. பகல் வெளிச்சத்தில் அணிந்து அல்லது கையில்\n4. விலை, 'Message செய்யுங்கள்' திரையில்")],
    "hi": [("Instagram", "नया आगमन: {p} ✨ रोज़ और त्योहार के लिए चुनकर लाए हैं। ऑर्डर के लिए WhatsApp पर message करें।"),
           ("WhatsApp", "नमस्ते! {p} के बारे में पूछने के लिए धन्यवाद। दाम Rs [price] है और [sizes] size हैं। क्या मैं एक रख दूँ?"),
           ("Weekend offer", "Weekend offer: {p} पर 10% छूट 🎉 सिर्फ़ रविवार तक। बुक करने के लिए WhatsApp पर 'YES' लिखें।"),
           ("Reel", "Hook: \"यह {p} ज़रूर देखिए!\"\n1. {p} धीरे से दिखाएँ\n2. बारीकी का close-up\n3. दिन की रोशनी में पहनकर या हाथ में\n4. दाम और 'Message करें' screen पर")],
}

# What photo to take for each post: one line per item, in the same order as T.
PHOTO = {
    "posts": {
        "en": ["The {p} folded neatly or on a hanger, by a window in daylight, plain wall behind.",
               "The {p} worn 3 ways, side by side: office, festival, weekend.",
               "A close-up of the fabric, with the price tag in view."],
        "ta": ["{p} நேர்த்தியாக மடித்து அல்லது hanger-ல், ஜன்னல் அருகே பகல் வெளிச்சத்தில், வெற்றுச் சுவர் பின்னணி.",
               "{p}-ஐ 3 விதமாக அணிந்த photos அருகருகே: office, விழா, வார இறுதி.",
               "துணியின் close-up, விலை tag தெரியும்படி."],
        "hi": ["{p} को अच्छे से तह करके या hanger पर, खिड़की के पास दिन की रोशनी में, सादी दीवार पीछे।",
               "{p} को 3 तरह से पहने हुए photos साथ-साथ: office, त्योहार, weekend।",
               "कपड़े का close-up, price tag दिखता हुआ।"],
    },
    "caption": {
        "en": ["A close-up of the {p} in daylight.", "You holding the {p}, smiling, in daylight.",
               "The {p} with a small card that says 'This week only'."],
        "ta": ["பகல் வெளிச்சத்தில் {p}-ன் close-up.", "நீங்கள் {p}-ஐ கையில் பிடித்து, புன்னகையுடன்.",
               "'இந்த வாரம் மட்டும்' என்ற சிறிய card-உடன் {p}."],
        "hi": ["दिन की रोशनी में {p} का close-up।", "आप {p} हाथ में लिए, मुस्कुराते हुए।",
               "'सिर्फ़ इस हफ्ते' लिखे छोटे card के साथ {p}।"],
    },
    "offer": {
        "en": ["The {p} with a handwritten card showing the offer and the last day.",
               "The {p} laid out neatly, with the offer price written on a card in front."],
        "ta": ["Offer-ம் கடைசி நாளும் எழுதிய card-உடன் {p}.", "நேர்த்தியாக வைத்த {p}, முன்னால் offer விலை எழுதிய card."],
        "hi": ["Offer और आख़िरी दिन लिखे card के साथ {p}।", "अच्छे से सजाया {p}, सामने offer price लिखा card।"],
    },
}

FOLLOWUP_Q = {
    "en": "You said people ask but don't buy. Last week, about how many people asked, and how many bought?",
    "ta": "விசாரிப்பவர்கள் வாங்குவதில்லை என்றீர்கள். கடந்த வாரம் எத்தனை விசாரணைகள் விற்பனையாக மாறின?",
    "hi": "आपने कहा लोग पूछते हैं पर खरीदते नहीं। पिछले हफ्ते कितनी enquiries sale में बदलीं?",
}
FOLLOWUP_GENERIC = {
    "en": "Tell me a little more. What have you already tried to fix this?",
    "ta": "இன்னும் கொஞ்சம் சொல்லுங்கள். இதை சரிசெய்ய ஏற்கனவே என்ன முயற்சி செய்தீர்கள்?",
    "hi": "थोड़ा और बताइए। इसे ठीक करने के लिए आपने पहले क्या कोशिश की है?",
}

COACH = {
    "ads": {
        "en": "Not yet. Ads bring more people who ask. But right now, many people ask and do not buy.\n\nFirst, for 2 weeks:\n1. Reply to everyone within 1 hour. Use ready answers.\n2. If they do not buy, message them again the next day.\n3. Post 3 times a week.\n\nAfter that, try a small ad of about Rs 200 a day.",
        "ta": "இப்போது வேண்டாம். Ads அதிக விசாரணைகளைத் தரும், ஆனால் இப்போது சில விசாரணைகள் விற்பனையாக மாறவில்லை.\n\nமுதலில் 2 வாரங்கள்:\n1. ஒவ்வொரு விசாரணைக்கும் 1 மணி நேரத்தில் quick reply.\n2. 24 மணி நேரம் கழித்து follow-up.\n3. வாரம் 3 post.\n\nபிறகு ஒரு நாளைக்கு சுமார் Rs 200 ad முயற்சிக்கலாம்.",
        "hi": "अभी नहीं। Ads से enquiries बढ़ेंगी, पर अभी कुछ enquiries sale में नहीं बदल रहीं।\n\nपहले 2 हफ्ते:\n1. हर enquiry का 1 घंटे में quick reply से जवाब दें।\n2. 24 घंटे बाद follow-up करें।\n3. हफ्ते में 3 post करें।\n\nफिर रोज़ लगभग Rs 200 का छोटा ad आज़माएँ।",
    },
    "default": {
        "en": "Good question, {name}. This week, do these 3 things:\n\n1. Take your best-selling product. Post it 3 ways: show it, give a tip, then ask people to message you.\n2. Reply to everyone within an hour. If they do not buy, message them again the next day.\n3. On Saturday, tell 10 old customers about your new stock.\n\nShall I write the posts or the messages for you?",
        "ta": "நல்ல கேள்வி, {name}. இந்த வாரம் நான் செய்வது:\n\n1. அதிகம் விற்கும் product-ஐ 3 விதமாக post செய்யுங்கள்: காட்டுங்கள், styling tip, பிறகு 'message செய்யுங்கள்' post.\n2. ஒவ்வொரு விசாரணைக்கும் 1 மணி நேரத்தில் பதில், 24 மணி நேரத்தில் follow-up.\n3. சனிக்கிழமை பழைய 10 வாடிக்கையாளர்களுக்கு புதிய வரவு பற்றி message.\n\nPosts அல்லது messages எழுதித் தரட்டுமா?",
        "hi": "अच्छा सवाल, {name}। इस हफ्ते मैं यह करूँगी:\n\n1. सबसे ज़्यादा बिकने वाले product को 3 तरह post करें: दिखाएँ, styling tip दें, फिर 'message करें' post।\n2. हर enquiry का 1 घंटे में जवाब और 24 घंटे में follow-up।\n3. शनिवार को 10 पुराने ग्राहकों को नए आगमन के बारे में message करें।\n\nक्या मैं posts या messages लिख दूँ?",
    },
}


def _fill(text, p):
    """Lower-case a product taken from the owner's answers ("Sarees" -> "sarees"), capitalised at a sentence start."""
    lower = p[:1].lower() + p[1:]
    return re.sub(r"(^|[.!?]\s+|\n)\{p\}", lambda m: m.group(1) + p[:1].upper() + p[1:], text).replace("{p}", lower)


def generate(kind, topic, language, user):
    p = _product(topic, user)
    by_lang = T.get(kind, T["posts"])
    rows = by_lang.get(language) or by_lang["en"]
    # A topic the owner typed is used as typed; a product from their answers is a label, so it reads better lower-case.
    fill = (lambda t: t.format(p=p)) if topic else (lambda t: _fill(t, p))
    photos = PHOTO.get(kind, {})
    photos = photos.get(language) or photos.get("en") or []
    return [{"label": label, "text": fill(text), "photo": fill(photos[i]) if i < len(photos) else ""}
            for i, (label, text) in enumerate(rows)]


def followup_question(user, language):
    biz = getattr(user, "business", None)
    challenge = ""
    if biz is not None:
        ans = biz.answers.filter(question__key="challenge").first()
        challenge = (ans.values or [""])[0] if ans else ""
    table = FOLLOWUP_Q if challenge == "enquire_no_buy" else FOLLOWUP_GENERIC
    return table.get(language, table["en"])


def coach_reply(user, message, language):
    asks_ads = re.search(r"\bads?\b", message.lower()) or "விளம்பர" in message or "विज्ञापन" in message
    key = "ads" if asks_ads else "default"
    text = COACH[key].get(language) or COACH[key]["en"]
    return "(Demo reply) " + text.format(name=user.first_name or "")


# --- Campaign Studio -----------------------------------------------------------------

def _from_profile(product, user):
    """A product picked from the owner's own answers is a label ("Sarees"), so it reads better lower-case."""
    biz = getattr(user, "business", None)
    names = f"{biz.products},{biz.best_sellers},{biz.slow_movers}" if biz else ""
    return product.strip().lower() in {n.strip().lower() for n in names.split(",") if n.strip()}


# Poster words: (headline, cta, caption). {p} is the product, {o} the owner's own offer text.
POSTERS = {
    "en": [("New arrival", "Message us to order", "New arrival: {p} ✨ Soft, comfortable and made for everyday wear. Message us to order."),
           ("3 ways to style", "Save this post", "3 ways to style your {p}: with jhumkas for office, with a dupatta for festivals, with flats for weekends. Save this post!"),
           ("Limited pieces", "WhatsApp us today", "Limited pieces this week: {p}. {o}. Message us on WhatsApp today and we will keep yours.")],
    "ta": [("புதிய வரவு", "ஆர்டருக்கு message செய்யுங்கள்", "புதிய வரவு: {p} ✨ மென்மையானது, தினமும் அணிய ஏற்றது. ஆர்டர் செய்ய message செய்யுங்கள்."),
           ("3 விதமாக அணியலாம்", "இந்த post-ஐ save செய்யுங்கள்", "உங்கள் {p}-ஐ 3 விதமாக அணியலாம்: office-க்கு jhumka-வுடன், விழாவுக்கு dupatta-வுடன், வார இறுதிக்கு flats-உடன். Save செய்யுங்கள்!"),
           ("குறைந்த அளவே", "இன்றே WhatsApp செய்யுங்கள்", "இந்த வாரம் குறைந்த அளவே: {p}. {o}. இன்றே WhatsApp-ல் message செய்யுங்கள், உங்களுக்கு எடுத்து வைக்கிறோம்.")],
    "hi": [("नया आगमन", "ऑर्डर के लिए message करें", "नया आगमन: {p} ✨ मुलायम, आरामदायक और रोज़ पहनने के लिए। ऑर्डर के लिए message करें।"),
           ("पहनने के 3 तरीके", "इस post को save करें", "अपने {p} को 3 तरह से पहनें: office के लिए झुमकों के साथ, त्योहार के लिए दुपट्टे के साथ, weekend के लिए flats के साथ। Save करें!"),
           ("सीमित पीस", "आज ही WhatsApp करें", "इस हफ्ते सीमित पीस: {p}. {o}. आज ही WhatsApp पर message करें, हम आपके लिए रख लेंगे।")],
}
NO_OFFER = {"en": "Few pieces left", "ta": "சில பீஸ்கள் மட்டுமே", "hi": "कुछ ही पीस बचे हैं"}


def posters(product, offer, language, user):
    p = _product(product, user)
    o = offer or NO_OFFER.get(language, NO_OFFER["en"])
    rows = POSTERS.get(language) or POSTERS["en"]
    typed = product and not _from_profile(product, user)
    fill = (lambda t: t.replace("{p}", p).replace("{o}", o)) if typed else (lambda t: _fill(t, p).replace("{o}", o))
    return [{"headline": h, "cta": c, "caption": fill(cap)} for h, c, cap in rows]


# Festival pack: (label, text, photo). {f} festival, {p} product, {o} the owner's offer.
PACK = {
    "en": [("Countdown post", "{f} is one week away ✨ Our new {p} is here for your celebrations. Message us to see the full collection.", "Your {p} laid out with diyas or flowers, in warm light."),
           ("Offer post", "{f} offer on {p}: {o} 🎉 Message us on WhatsApp to book yours before the festival.", "The {p} with a small card showing the offer."),
           ("Style post", "How to style your {p} for {f}: add bright bangles, a simple bun with flowers, and gold jhumkas. Save this for the festival!", "The {p} worn with festive jewellery, in daylight."),
           ("Thank-you post", "Thank you for celebrating {f} with us 🙏 Your love made this season special. New stock coming soon!", "Your shop or counter with festive lights."),
           ("WhatsApp broadcast", "Hello! Our {f} offer is here: {o} on {p} 🎉 Reply 'YES' and we will send you photos. Book before the festival!", ""),
           ("Greeting", "Wishing you and your family a very happy {f} ✨ May this festival bring light, joy and good health to your home. With love, from all of us.", "")],
    "ta": [("Countdown post", "{f}-க்கு இன்னும் ஒரு வாரம் ✨ உங்கள் கொண்டாட்டத்துக்கு எங்கள் புதிய {p} வந்துவிட்டது. முழு collection பார்க்க message செய்யுங்கள்.", "விளக்குகள் அல்லது பூக்களுடன் {p}, இதமான வெளிச்சத்தில்."),
           ("Offer post", "{f} offer: {p} - {o} 🎉 விழாவுக்கு முன் WhatsApp-ல் message செய்து உங்களுக்கானதை book செய்யுங்கள்.", "Offer எழுதிய சிறிய card-உடன் {p}."),
           ("Style post", "{f}-க்கு உங்கள் {p}-ஐ இப்படி அணியுங்கள்: பளிச்சென்ற வளையல்கள், பூவுடன் கொண்டை, தங்க jhumka. விழாவுக்காக save செய்யுங்கள்!", "விழா நகைகளுடன் அணிந்த {p}, பகல் வெளிச்சத்தில்."),
           ("Thank-you post", "எங்களுடன் {f} கொண்டாடியதற்கு நன்றி 🙏 உங்கள் அன்பு இந்தப் பருவத்தை சிறப்பாக்கியது. புதிய stock விரைவில்!", "விழா விளக்குகளுடன் உங்கள் கடை."),
           ("WhatsApp broadcast", "வணக்கம்! எங்கள் {f} offer: {p} - {o} 🎉 'YES' என reply செய்யுங்கள், photos அனுப்புகிறோம். விழாவுக்கு முன் book செய்யுங்கள்!", ""),
           ("Greeting", "உங்களுக்கும் உங்கள் குடும்பத்துக்கும் இனிய {f} வாழ்த்துகள் ✨ இந்த விழா உங்கள் வீட்டுக்கு ஒளியும் மகிழ்ச்சியும் ஆரோக்கியமும் தரட்டும். அன்புடன், நாங்கள் அனைவரும்.", "")],
    "hi": [("Countdown post", "{f} में बस एक हफ्ता ✨ आपके जश्न के लिए हमारा नया {p} आ गया है। पूरा collection देखने के लिए message करें।", "दीयों या फूलों के साथ {p}, गर्म रोशनी में।"),
           ("Offer post", "{f} offer: {p} पर {o} 🎉 त्योहार से पहले WhatsApp पर message करके अपना book करें।", "Offer लिखे छोटे card के साथ {p}।"),
           ("Style post", "{f} के लिए अपना {p} ऐसे पहनें: चमकीली चूड़ियाँ, फूलों वाला जूड़ा और सोने के झुमके। त्योहार के लिए save करें!", "त्योहार के गहनों के साथ पहना {p}, दिन की रोशनी में।"),
           ("Thank-you post", "हमारे साथ {f} मनाने के लिए धन्यवाद 🙏 आपके प्यार ने यह मौसम ख़ास बना दिया। नया stock जल्द आ रहा है!", "त्योहार की रोशनी के साथ आपकी दुकान।"),
           ("WhatsApp broadcast", "नमस्ते! हमारा {f} offer आ गया: {p} पर {o} 🎉 'YES' reply करें, हम photos भेज देंगे। त्योहार से पहले book करें!", ""),
           ("Greeting", "आपको और आपके परिवार को {f} की हार्दिक शुभकामनाएँ ✨ यह त्योहार आपके घर में रोशनी, खुशी और अच्छी सेहत लाए। प्यार सहित, हम सब की ओर से।", "")],
}
PACK_NO_OFFER = {"en": "a special festival price", "ta": "சிறப்பு விழா விலை", "hi": "ख़ास त्योहार दाम"}


def pack(festival, product, offer, language, user):
    p = _product(product, user)
    o = offer or PACK_NO_OFFER.get(language, PACK_NO_OFFER["en"])
    rows = PACK.get(language) or PACK["en"]
    typed = product and not _from_profile(product, user)

    def fill(t):
        t = t.replace("{p}", p) if typed else _fill(t, p)
        return t.replace("{f}", festival).replace("{o}", o)
    return [{"label": label, "text": fill(text), "photo": fill(photo)} for label, text, photo in rows]
