"""What the Meta Ads Connector tells owners (phone notifications and alerts), in English, Tamil and Hindi.
Tamil and Hindi are AI-drafted and need a native speaker's check before launch."""

TEXT = {
    "ask": {
        "en": "{who} wants to {what} your ad \"{ad}\" (up to ₹{amount}). Open Growth Pilot to approve.",
        "ta": "{who} உங்கள் ad \"{ad}\"-ஐ {what} விரும்புகிறது (₹{amount} வரை). அனுமதிக்க Growth Pilot திறங்கள்.",
        "hi": "{who} आपके ad \"{ad}\" को {what} चाहता है (₹{amount} तक). मंज़ूरी देने के लिए Growth Pilot खोलें.",
    },
    "who_ai": {"en": "Your AI ad manager", "ta": "உங்கள் AI ad manager", "hi": "आपका AI ad manager"},
    "who_staff": {"en": "The Growth Pilot team", "ta": "Growth Pilot குழு", "hi": "Growth Pilot टीम"},
    "what_launch": {"en": "launch", "ta": "launch செய்ய", "hi": "launch करना"},
    "what_resume": {"en": "turn back on", "ta": "மீண்டும் ஓட்ட", "hi": "फिर से चालू करना"},
    "what_budget": {"en": "raise the budget of", "ta": "budget-ஐ உயர்த்த", "hi": "का budget बढ़ाना"},
    "launched": {
        "en": "Your ad \"{ad}\" was sent to Meta (up to ₹{amount}). Meta reviews it first.",
        "ta": "உங்கள் ad \"{ad}\" Meta-க்கு அனுப்பப்பட்டது (₹{amount} வரை). முதலில் Meta சரிபார்க்கும்.",
        "hi": "आपका ad \"{ad}\" Meta को भेजा गया (₹{amount} तक). पहले Meta इसे जाँचेगा.",
    },
    "paused_n": {
        "en": "{n} of your ads were paused. {reason}",
        "ta": "உங்கள் {n} ads நிறுத்தப்பட்டன. {reason}",
        "hi": "आपके {n} ads रोक दिए गए. {reason}",
    },
    "alert_no_chats": {
        "en": "\"{ad}\" spent ₹{spent} with no WhatsApp chats, so we paused it. Try a clearer photo or an offer.",
        "ta": "\"{ad}\" ₹{spent} செலவழித்தும் WhatsApp chats இல்லை, அதனால் நிறுத்தினோம். தெளிவான photo அல்லது offer முயலுங்கள்.",
        "hi": "\"{ad}\" ने ₹{spent} खर्च किए पर कोई WhatsApp chat नहीं आई, इसलिए हमने इसे रोका. साफ़ photo या कोई offer आज़माएँ.",
    },
    "alert_rejected": {
        "en": "Meta did not approve \"{ad}\". {note} Open the ad to change it.",
        "ta": "Meta \"{ad}\"-ஐ அனுமதிக்கவில்லை. {note} மாற்ற ad-ஐத் திறங்கள்.",
        "hi": "Meta ने \"{ad}\" को मंज़ूरी नहीं दी. {note} बदलने के लिए ad खोलें.",
    },
    "alert_cost_rising": {
        "en": "Chats on \"{ad}\" now cost ₹{now} each (₹{before} the week before). A new picture or offer can help.",
        "ta": "\"{ad}\"-ல் ஒரு chat-க்கு இப்போது ₹{now} (முந்தைய வாரம் ₹{before}). புதிய படம் அல்லது offer உதவலாம்.",
        "hi": "\"{ad}\" पर अब हर chat ₹{now} की है (पिछले हफ्ते ₹{before}). नई तस्वीर या offer मदद कर सकता है.",
    },
    "alert_limit_near": {
        "en": "You have used ₹{spent} of your ₹{limit} monthly ad limit.",
        "ta": "உங்கள் ₹{limit} மாத ad வரம்பில் ₹{spent} பயன்படுத்தியுள்ளீர்கள்.",
        "hi": "आपने अपनी ₹{limit} की मासिक ad सीमा में से ₹{spent} इस्तेमाल कर लिए.",
    },
    "alert_limit_reached": {
        "en": "Your ₹{limit} monthly ad limit is used up, so your ads are paused. Raise the limit in Business to continue.",
        "ta": "உங்கள் ₹{limit} மாத ad வரம்பு முடிந்தது, அதனால் ads நிறுத்தப்பட்டன. தொடர Business-ல் வரம்பை உயர்த்துங்கள்.",
        "hi": "आपकी ₹{limit} की मासिक ad सीमा पूरी हो गई, इसलिए ads रोक दिए गए. जारी रखने के लिए Business में सीमा बढ़ाएँ.",
    },
    "alert_account": {
        "en": "There is a problem with your Meta ad account ({what}). Open Business → Meta ads to fix it.",
        "ta": "உங்கள் Meta ad account-ல் ஒரு சிக்கல் ({what}). சரிசெய்ய Business → Meta ads திறங்கள்.",
        "hi": "आपके Meta ad account में एक समस्या है ({what}). ठीक करने के लिए Business → Meta ads खोलें.",
    },
    "alert_connection_lost": {
        "en": "Growth Pilot lost access to your Meta ad account. Connect again in Business → Meta ads.",
        "ta": "உங்கள் Meta ad account-க்கான அணுகலை Growth Pilot இழந்தது. Business → Meta ads-ல் மீண்டும் இணையுங்கள்.",
        "hi": "Growth Pilot की आपके Meta ad account तक पहुँच खत्म हो गई. Business → Meta ads में फिर से जोड़ें.",
    },
}


def say(owner, key, **kw):
    lang = owner.language if getattr(owner, "language", "en") in ("en", "ta", "hi") else "en"
    row = TEXT[key]
    return (row.get(lang) or row["en"]).format(**{k: (f"{v:,}" if isinstance(v, int) else v) for k, v in kw.items()}).strip()
