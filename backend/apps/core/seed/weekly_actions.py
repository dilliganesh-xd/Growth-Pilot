"""Weekly plan content (after the 4-week path): actions to pick from, and festivals to plan for.

Tamil and Hindi are AI-drafted and need native-speaker review before launch.
Festival dates that move each year (Diwali) must be checked in the admin every year.
Row: (key, area, ai_kind, title, why)
"""
import datetime

from .learning import L

ACTIONS = [
    ("posts-3", "social_media", "posts",
     L("Post 3 times this week", "இந்த வாரம் 3 முறை post செய்யுங்கள்", "इस हफ्ते 3 बार post करें"),
     L("Show, help, sell. Posting often keeps you in customers' minds.", "காட்டு, உதவு, விற்று. அடிக்கடி post செய்தால் வாடிக்கையாளர்கள் உங்களை நினைவில் வைப்பார்கள்.", "दिखाएँ, मदद करें, बेचें। बार-बार post करने से ग्राहक आपको याद रखते हैं।")),
    ("reel-1", "social_media", "reel",
     L("Make 1 Reel", "1 Reel செய்யுங்கள்", "1 Reel बनाएँ"),
     L("Reels reach people who do not follow you yet.", "இன்னும் உங்களைப் பின்தொடராதவர்களையும் Reels சென்றடையும்.", "Reels उन लोगों तक पहुँचती हैं जो अभी आपको follow नहीं करते।")),
    ("happy-customer", "social_media", "posts",
     L("Post a happy customer photo", "மகிழ்ச்சியான வாடிக்கையாளர் photo post செய்யுங்கள்", "खुश ग्राहक की photo post करें"),
     L("Real customers build trust faster than any ad. Always ask first.", "உண்மையான வாடிக்கையாளர்கள் எந்த ad-ஐயும் விட வேகமாக நம்பிக்கை தருவார்கள். முதலில் அனுமதி கேளுங்கள்.", "असली ग्राहक किसी भी ad से जल्दी भरोसा बनाते हैं। पहले पूछ लें।")),
    ("followup-5", "customer_followup", "followup",
     L("Message 5 people who asked but did not buy", "கேட்டு வாங்காத 5 பேருக்கு message செய்யுங்கள்", "जिन्होंने पूछा पर खरीदा नहीं, ऐसे 5 लोगों को message करें"),
     L("They are already interested. A kind message brings many of them back.", "அவர்கள் ஏற்கனவே ஆர்வமாக உள்ளனர். அன்பான message பலரை மீண்டும் கொண்டுவரும்.", "वे पहले से इच्छुक हैं। एक अच्छा message कई को वापस लाता है।")),
    ("reply-fast", "customer_followup", "replies",
     L("Answer every chat within 1 hour", "ஒவ்வொரு chat-க்கும் 1 மணி நேரத்தில் பதில்", "हर chat का 1 घंटे में जवाब दें"),
     L("Fast replies win the sale. Slow ones send people to someone else.", "விரைவான பதில் விற்பனையைப் பெறும். தாமதம் வாடிக்கையாளரை வேறு இடத்துக்கு அனுப்பும்.", "जल्दी जवाब से बिक्री होती है। देर से लोग किसी और के पास चले जाते हैं।")),
    ("weekend-offer", "offers_promotions", "offer",
     L("Run a weekend offer with an end date", "முடியும் தேதியுடன் வார இறுதி offer", "आख़िरी तारीख वाला weekend offer चलाएँ"),
     L("An end date gives people a reason to buy now, not later.", "முடியும் தேதி இருந்தால் \"இப்போதே\" வாங்க ஒரு காரணம் கிடைக்கும்.", "आख़िरी तारीख से लोगों को \"अभी\" खरीदने की वजह मिलती है।")),
    ("slow-stock", "offers_promotions", "offer",
     L("Make an offer on stock that is not selling", "விற்காத stock-க்கு offer கொடுங்கள்", "न बिकने वाले stock पर offer दें"),
     L("Turn slow stock into cash before it gets old.", "பழையதாகும் முன் விற்காத stock-ஐ பணமாக்குங்கள்.", "पुराना होने से पहले न बिकने वाले stock को पैसे में बदलें।")),
    ("old-buyers", "repeat_business", "followup",
     L("Tell 5 old customers about new stock", "5 பழைய வாடிக்கையாளர்களுக்கு புதிய வரவைச் சொல்லுங்கள்", "5 पुराने ग्राहकों को नए stock के बारे में बताएँ"),
     L("Someone who bought once is the easiest person to sell to again.", "ஒருமுறை வாங்கியவருக்கு மீண்டும் விற்பது தான் மிக எளிது.", "जिसने एक बार खरीदा, उसे दोबारा बेचना सबसे आसान है।")),
    ("come-back", "repeat_business", "offer",
     L("Give a \"come back\" gift with every bill", "ஒவ்வொரு bill-உடனும் \"மீண்டும் வாருங்கள்\" பரிசு", "हर bill के साथ \"फिर आइए\" तोहफ़ा"),
     L("A small reason to return brings customers back sooner.", "திரும்பி வர ஒரு சிறிய காரணம் வாடிக்கையாளர்களை விரைவில் கொண்டுவரும்.", "लौटने की छोटी वजह ग्राहकों को जल्दी वापस लाती है।")),
    ("reviews-3", "online_presence", "followup",
     L("Ask 3 happy customers for a Google review", "3 மகிழ்ச்சியான வாடிக்கையாளர்களிடம் Google review கேளுங்கள்", "3 खुश ग्राहकों से Google review माँगें"),
     L("Reviews help new people trust you and find you on Google Maps.", "Reviews புதியவர்கள் உங்களை நம்பவும் Google Maps-ல் கண்டுபிடிக்கவும் உதவும்.", "Reviews से नए लोग आप पर भरोसा करते हैं और Google Maps पर ढूँढ पाते हैं।")),
    ("google-photos", "online_presence", "",
     L("Add 5 new photos to your Google profile", "Google profile-ல் 5 புதிய photos சேருங்கள்", "Google profile में 5 नई photos जोड़ें"),
     L("Fresh photos show people you are open and active.", "புதிய photos நீங்கள் செயல்படுகிறீர்கள் என்று காட்டும்.", "नई photos से लोगों को पता चलता है कि आप खुले और सक्रिय हैं।")),
    ("ai-details", "ai_usage", "description",
     L("Let AI write details for 3 products", "3 products-க்கு AI விவரம் எழுதட்டும்", "3 products का विवरण AI से लिखवाएँ"),
     L("Clear details answer questions before customers ask.", "தெளிவான விவரம் வாடிக்கையாளர் கேட்கும் முன்பே பதில் சொல்லும்.", "साफ़ विवरण ग्राहक के पूछने से पहले ही जवाब दे देता है।")),
    ("ai-replies", "ai_usage", "replies",
     L("Save 2 more ready answers", "மேலும் 2 ready answers சேமியுங்கள்", "2 और ready answers save करें"),
     L("Every saved answer saves you time on every chat.", "ஒவ்வொரு சேமித்த பதிலும் ஒவ்வொரு chat-லும் நேரம் மிச்சப்படுத்தும்.", "हर saved जवाब हर chat में समय बचाता है।")),
]

# Name, date, offer topic. Check moving festivals (Diwali) every year in the admin.
FESTIVALS = [
    (L("Diwali", "தீபாவளி", "दिवाली"), datetime.date(2026, 11, 8)),
    (L("Christmas", "கிறிஸ்துமஸ்", "क्रिसमस"), datetime.date(2026, 12, 25)),
    (L("New Year", "புத்தாண்டு", "नया साल"), datetime.date(2027, 1, 1)),
    (L("Pongal", "பொங்கல்", "पोंगल"), datetime.date(2027, 1, 14)),
    (L("Republic Day", "குடியரசு தினம்", "गणतंत्र दिवस"), datetime.date(2027, 1, 26)),
    (L("Valentine's Day", "காதலர் தினம்", "वैलेंटाइन डे"), datetime.date(2027, 2, 14)),
    (L("Women's Day", "மகளிர் தினம்", "महिला दिवस"), datetime.date(2027, 3, 8)),
    (L("Tamil New Year", "தமிழ்ப் புத்தாண்டு", "तमिल नव वर्ष"), datetime.date(2027, 4, 14)),
    (L("Independence Day", "சுதந்திர தினம்", "स्वतंत्रता दिवस"), datetime.date(2027, 8, 15)),
    (L("Diwali", "தீபாவளி", "दिवाली"), datetime.date(2027, 10, 29)),
]


def offer_topic(name):
    return L(f"{name['en']} offer for your best sellers", f"உங்கள் அதிகம் விற்கும் பொருட்களுக்கு {name['ta']} offer",
             f"आपकी सबसे ज़्यादा बिकने वाली चीज़ों पर {name['hi']} offer")
