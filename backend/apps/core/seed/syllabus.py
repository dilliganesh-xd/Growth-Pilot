"""The syllabus: 8 modules of topics. One topic = one day: a recorded video, 3 key points, a knowledge check,
then 3-4 tasks (Do -> Run), about 20-40 minutes in all.

Each owner gets their own order (apps/learning/path.py): the goal sets the order of modules, intermediate owners
skip what they already have, learning interests come first inside a module, the weakest Growth Score area gets a
"fix first" topic, and every 7th day is the weekly review.

Topics 1-28 reuse the day content in daily.py (title, idea, points and their poster / video / message tasks).
Tamil and Hindi are AI-drafted and need native-speaker review before launch.
"""
from .daily import DAILY, EXTRA_TASKS
from .learning import L

MODULES = [
    (1, "storefront", L("Get set up online", "ஆன்லைனில் தயாராகுங்கள்", "ऑनलाइन तैयार हों"),
     L("Profiles, catalog, and teaching AI about your shop", "Profiles, catalog, உங்கள் கடையைப் பற்றி AI-க்குக் கற்பித்தல்", "Profiles, catalog और AI को अपनी दुकान के बारे में बताना")),
    (2, "image", L("Content that sells", "விற்கும் content", "बिकने वाला content"),
     L("Photos, posters and posts that bring messages", "Messages கொண்டுவரும் photos, posters, posts", "Messages लाने वाली photos, posters और posts")),
    (3, "film", L("Short videos", "சிறிய videos", "छोटे videos"),
     L("Reels and status videos made from your photos", "உங்கள் photos-லிருந்து Reels, status videos", "आपकी photos से Reels और status videos")),
    (4, "whatsapp", L("Selling on WhatsApp", "WhatsApp-ல் விற்பனை", "WhatsApp पर बिक्री"),
     L("Status, broadcasts, quick replies and follow-ups", "Status, broadcasts, quick replies, follow-ups", "Status, broadcasts, quick replies और follow-ups")),
    (5, "tag", L("Offers and festivals", "Offers & விழாக்கள்", "Offers और त्योहार"),
     L("Offers, combos and festival sales", "Offers, combos, விழா விற்பனை", "Offers, combos और त्योहार की बिक्री")),
    (6, "heart", L("Bring customers back", "வாடிக்கையாளர்களைத் திரும்ப வரவழையுங்கள்", "ग्राहकों को वापस लाएँ"),
     L("Thank-yous, reviews and repeat offers", "நன்றி, reviews, மீண்டும் வாங்க offers", "धन्यवाद, reviews और दोबारा खरीद के offers")),
    (7, "sparkle", L("AI for your business", "உங்கள் வணிகத்துக்கு AI", "आपके बिज़नेस के लिए AI"),
     L("Use AI for words, replies and plans", "வார்த்தைகள், பதில்கள், plans-க்கு AI", "शब्दों, जवाबों और plans के लिए AI")),
    (8, "chart", L("Measure and grow", "அளந்து வளருங்கள்", "मापें और बढ़ें"),
     L("Count what works, plan next month, simple ads", "எது வேலை செய்கிறது என்று எண்ணுங்கள், அடுத்த மாத plan, எளிய ads", "क्या काम आया गिनें, अगले महीने का plan, आसान ads")),
]

# Day content in daily.py -> topic: day: (key, module, order, skip_if, interest, area)
FROM_DAYS = {
    1: ("first-post", 2, 2, "", "instagram", "consistency"),
    2: ("status-sells", 4, 1, "", "whatsapp", ""),
    3: ("first-reel", 3, 1, "", "instagram", ""),
    4: ("tip-post", 2, 3, "", "instagram", ""),
    5: ("old-customers", 4, 2, "", "whatsapp", "reactivation"),
    6: ("weekend-offer", 5, 1, "", "offers", ""),
    7: ("face-behind", 3, 2, "", "photos", ""),
    8: ("better-photos", 2, 1, "", "photos", ""),
    9: ("show-price", 5, 2, "", "offers", ""),
    10: ("happy-customer", 6, 1, "", "repeat", ""),
    11: ("styling-reel", 3, 3, "", "instagram", ""),
    12: ("best-seller", 4, 3, "", "whatsapp", ""),
    13: ("new-stock-status", 4, 4, "", "whatsapp", ""),
    14: ("offer-of-week", 5, 3, "", "offers", ""),
    15: ("easy-to-order", 2, 4, "", "", ""),
    16: ("few-left", 5, 4, "", "offers", ""),
    17: ("details-reel", 3, 4, "", "photos", ""),
    18: ("follow-up", 4, 5, "", "whatsapp", "conversion"),
    19: ("combo", 5, 5, "", "offers", ""),
    20: ("common-question", 4, 6, "", "whatsapp", ""),
    21: ("sale-reel", 5, 6, "", "offers", ""),
    22: ("thank-you", 6, 2, "", "repeat", ""),
    23: ("thank-you-offer", 6, 3, "", "repeat", "repeat_business"),
    24: ("coming-soon", 5, 7, "", "offers", ""),
    25: ("gift-idea", 5, 8, "", "offers", ""),
    26: ("ask-review", 6, 4, "", "google", "engagement"),
    27: ("top-picks", 3, 5, "", "instagram", ""),
    28: ("plan-next-month", 8, 3, "", "", ""),
}

# Text tasks: (make "text", ai_kind, channel, minutes, level). AI writes them from the owner's product and profile.
T = lambda kind, channel, minutes, level="": ("text", kind, channel, minutes, level)  # noqa: E731
NUMBERS = ("numbers", "", "numbers", 3, "")

# Every topic of a module also gets these, so a day is 3-4 tasks (about 20-40 minutes).
MODULE_EXTRAS = {
    2: [T("description", "catalog", 6), T("caption", "save", 5), T("posts", "save", 8, "more")],
    3: [T("reel", "save", 6), T("caption", "save", 5), T("posts", "save", 8, "more")],
    4: [T("replies", "quick", 6), T("followup", "whatsapp", 6), T("offer", "whatsapp", 6, "more")],
    5: [T("offer", "whatsapp", 6), T("caption", "save", 5), T("plan", "save", 8, "more")],
    6: [T("followup", "whatsapp", 6), T("complaint", "save", 5), T("description", "catalog", 6, "more")],
    8: [NUMBERS, T("plan", "save", 8)],
}

# New topics: key, module, order, skip_if, interest, area, title, idea, points, tasks
NEW_TOPICS = [
    dict(key="m1-whatsapp-business", module=1, order=1, skip_if="whatsapp", interest="whatsapp", area="",
         title=L("Set up WhatsApp Business", "WhatsApp Business அமையுங்கள்", "WhatsApp Business सेट करें"),
         idea=L("WhatsApp Business gives you a shop profile, a catalog and quick replies, all free. Customers trust a shop that looks ready.",
                "WhatsApp Business இலவசமாக கடை profile, catalog, quick replies தருகிறது. தயாராகத் தெரியும் கடையை வாடிக்கையாளர்கள் நம்புவார்கள்.",
                "WhatsApp Business मुफ़्त में दुकान का profile, catalog और quick replies देता है। तैयार दिखने वाली दुकान पर ग्राहक भरोसा करते हैं।"),
         points=L("Add your shop name, address, hours and a short description\nPut your 5 best products in the catalog with prices\nSave quick replies for the questions you hear most",
                  "கடைப் பெயர், முகவரி, நேரம், சிறிய விவரம் சேருங்கள்\nஉங்கள் 5 சிறந்த products-ஐ விலையுடன் catalog-ல் வையுங்கள்\nஅடிக்கடி வரும் கேள்விகளுக்கு quick replies சேமியுங்கள்",
                  "दुकान का नाम, पता, समय और छोटा विवरण डालें\nअपने 5 सबसे अच्छे products दाम के साथ catalog में रखें\nबार-बार आने वाले सवालों के quick replies save करें"),
         tasks=[T("profile", "profile", 8), T("description", "catalog", 8), T("replies", "quick", 6)]),
    dict(key="m1-instagram", module=1, order=2, skip_if="instagram", interest="instagram", area="",
         title=L("Make your Instagram look like a shop", "உங்கள் Instagram-ஐ கடை போல் ஆக்குங்கள்", "अपने Instagram को दुकान जैसा बनाएँ"),
         idea=L("A clear bio, a profile photo and a few good posts tell new people what you sell and how to order.",
                "தெளிவான bio, profile photo, சில நல்ல posts புதியவர்களுக்கு நீங்கள் என்ன விற்கிறீர்கள், எப்படி order செய்வது என்று சொல்லும்.",
                "साफ़ bio, profile photo और कुछ अच्छी posts नए लोगों को बताती हैं कि आप क्या बेचते हैं और ऑर्डर कैसे करें।"),
         points=L("Switch to a business account, it is free\nBio: what you sell, your city, and how to order\nUse your logo or shop photo as the profile picture",
                  "Business account-க்கு மாறுங்கள், இலவசம்\nBio: என்ன விற்கிறீர்கள், உங்கள் ஊர், எப்படி order செய்வது\nஉங்கள் logo அல்லது கடை photo-வை profile படமாக வையுங்கள்",
                  "Business account पर बदलें, यह मुफ़्त है\nBio: आप क्या बेचते हैं, आपका शहर और ऑर्डर कैसे करें\nअपना logo या दुकान की photo profile picture रखें"),
         tasks=[T("profile", "profile", 8), T("caption", "save", 5), T("posts", "save", 8)]),
    dict(key="m1-google", module=1, order=3, skip_if="google", interest="google", area="discovery",
         title=L("Get found on Google", "Google-ல் உங்களைக் கண்டுபிடிக்க வையுங்கள்", "Google पर मिलें"),
         idea=L("When people search for a shop near them, Google shows its Business Profiles first. A free profile brings people to your door.",
                "அருகிலுள்ள கடையைத் தேடும்போது Google முதலில் Business Profiles-ஐக் காட்டும். இலவச profile மக்களை உங்கள் கடைக்குக் கொண்டுவரும்.",
                "जब लोग पास की दुकान खोजते हैं, Google पहले Business Profiles दिखाता है। मुफ़्त profile लोगों को आपकी दुकान तक लाता है।"),
         points=L("Create or claim your Google Business Profile\nAdd photos, hours, phone and a short description\nPost once a week and reply to every review",
                  "உங்கள் Google Business Profile-ஐ உருவாக்குங்கள் அல்லது உரிமை கோருங்கள்\nPhotos, நேரம், phone, சிறிய விவரம் சேருங்கள்\nவாரம் ஒருமுறை post செய்து, ஒவ்வொரு review-க்கும் பதில் சொல்லுங்கள்",
                  "अपना Google Business Profile बनाएँ या claim करें\nPhotos, समय, phone और छोटा विवरण जोड़ें\nहफ्ते में एक बार post करें और हर review का जवाब दें"),
         tasks=[T("profile", "google", 8), T("posts", "google", 8), T("replies", "save", 6)]),
    dict(key="m1-teach-ai", module=1, order=4, skip_if="ai", interest="ai_tools", area="",
         title=L("Teach AI about your business", "உங்கள் வணிகத்தைப் பற்றி AI-க்குக் கற்பியுங்கள்", "AI को अपने बिज़नेस के बारे में बताएँ"),
         idea=L("AI writes much better when it knows your shop: what you sell, who buys, your prices and how you talk.",
                "உங்கள் கடை, என்ன விற்கிறீர்கள், யார் வாங்குகிறார்கள், விலை, உங்கள் பேச்சு முறை தெரிந்தால் AI மிகச் சிறப்பாக எழுதும்.",
                "AI आपकी दुकान जानता हो तो बहुत बेहतर लिखता है: आप क्या बेचते हैं, कौन खरीदता है, दाम और आपका बोलने का तरीका।"),
         points=L("Fill your business profile in this app once\nTell AI who your customers are\nAlways check prices and dates before you post",
                  "இந்த app-ல் உங்கள் business profile-ஐ ஒருமுறை நிரப்புங்கள்\nஉங்கள் வாடிக்கையாளர்கள் யார் என்று AI-க்குச் சொல்லுங்கள்\nPost செய்யும் முன் விலை, தேதிகளை எப்போதும் சரிபாருங்கள்",
                  "इस app में अपना business profile एक बार भरें\nAI को बताएँ आपके ग्राहक कौन हैं\nPost करने से पहले दाम और तारीख़ें हमेशा जाँचें"),
         tasks=[T("profile", "save", 8), T("caption", "save", 5), T("description", "save", 6)]),
    dict(key="m7-ask-ai", module=7, order=1, skip_if="ai", interest="ai_tools", area="",
         title=L("Ask AI the right way", "AI-இடம் சரியாகக் கேளுங்கள்", "AI से सही तरीके से पूछें"),
         idea=L("Good answers come from good questions: say what you want, for whom, and in what tone.",
                "நல்ல கேள்விகளிலிருந்து நல்ல பதில்கள்: என்ன வேண்டும், யாருக்காக, எந்த தொனியில் என்று சொல்லுங்கள்.",
                "अच्छे जवाब अच्छे सवालों से आते हैं: बताएँ क्या चाहिए, किसके लिए और किस अंदाज़ में।"),
         points=L("Name the product and the customer\nAsk for 3 options, then pick one\nEdit the words so they sound like you",
                  "Product, வாடிக்கையாளரைக் குறிப்பிடுங்கள்\n3 options கேட்டு, ஒன்றைத் தேர்ந்தெடுங்கள்\nஉங்களைப் போல் ஒலிக்க வார்த்தைகளைத் திருத்துங்கள்",
                  "Product और ग्राहक का नाम लें\n3 options माँगें, फिर एक चुनें\nशब्द ऐसे बदलें कि आप जैसे लगें"),
         tasks=[T("posts", "save", 8), T("caption", "save", 5), T("offer", "whatsapp", 6)]),
    dict(key="m7-ai-words", module=7, order=2, skip_if="", interest="ai_tools", area="",
         title=L("AI for captions and product details", "Captions, product விவரங்களுக்கு AI", "Captions और product details के लिए AI"),
         idea=L("Let AI write the first draft of every caption and product detail. You add the truth: fabric, size, price.",
                "ஒவ்வொரு caption, product விவரத்தின் முதல் வரைவை AI எழுதட்டும். நீங்கள் உண்மைகளைச் சேருங்கள்: துணி, size, விலை.",
                "हर caption और product detail का पहला ड्राफ़्ट AI से लिखवाएँ। सच्ची बातें आप जोड़ें: कपड़ा, size, दाम।"),
         points=L("One product at a time gives the best words\nKeep captions short with one call to action\nPut details in your catalog so you answer less",
                  "ஒரே நேரத்தில் ஒரு product சிறந்த வார்த்தைகள் தரும்\nCaptions-ஐ ஒரு செயலுடன் சுருக்கமாக வையுங்கள்\nவிவரங்களை catalog-ல் வைத்தால் குறைவாகப் பதில் சொல்லலாம்",
                  "एक बार में एक product से सबसे अच्छे शब्द मिलते हैं\nCaption छोटे रखें, एक call to action के साथ\nDetails catalog में डालें ताकि कम जवाब देने पड़ें"),
         tasks=[T("caption", "save", 5), T("description", "catalog", 6), T("reel", "save", 6)]),
    dict(key="m7-ai-replies", module=7, order=3, skip_if="", interest="ai_tools", area="",
         title=L("AI for customer replies", "வாடிக்கையாளர் பதில்களுக்கு AI", "ग्राहकों के जवाबों के लिए AI"),
         idea=L("Fast, kind replies sell. AI can draft replies for common questions and even for unhappy customers.",
                "விரைவான, அன்பான பதில்கள் விற்கும். பொதுவான கேள்விகளுக்கும் வருத்தமான வாடிக்கையாளர்களுக்கும் AI பதில் வரைவுகள் தரும்.",
                "जल्दी और अच्छे जवाब बेचते हैं। AI आम सवालों और नाराज़ ग्राहकों के लिए भी जवाब तैयार कर सकता है।"),
         points=L("Save replies for price, delivery and sizes\nReply within an hour when you can\nFor complaints: say sorry, fix it, thank them",
                  "விலை, delivery, sizes-க்கு பதில்களைச் சேமியுங்கள்\nமுடிந்தவரை ஒரு மணி நேரத்தில் பதில் சொல்லுங்கள்\nபுகார்களுக்கு: மன்னிப்பு, சரிசெய்தல், நன்றி",
                  "दाम, delivery और sizes के जवाब save करें\nहो सके तो एक घंटे में जवाब दें\nशिकायत पर: माफ़ी, ठीक करना, धन्यवाद"),
         tasks=[T("replies", "quick", 6), T("complaint", "save", 5), T("followup", "whatsapp", 6)]),
    dict(key="m7-assistant", module=7, order=4, skip_if="", interest="ai_tools", area="",
         title=L("Plan with your AI Business Assistant", "உங்கள் AI Business Assistant-உடன் திட்டமிடுங்கள்", "अपने AI Business Assistant के साथ योजना बनाएँ"),
         idea=L("Your Assistant knows your shop. Ask it for a plan, ideas for slow days, or what to fix first.",
                "உங்கள் Assistant-க்கு உங்கள் கடை தெரியும். ஒரு plan, மந்தமான நாட்களுக்கான ideas, முதலில் எதைச் சரிசெய்வது என்று கேளுங்கள்.",
                "आपका Assistant आपकी दुकान जानता है। उससे plan, सुस्त दिनों के ideas या पहले क्या ठीक करें, पूछें।"),
         points=L("Ask one clear question at a time\nAsk for steps, not just ideas\nDo the first step today",
                  "ஒரு நேரத்தில் ஒரு தெளிவான கேள்வி கேளுங்கள்\nIdeas மட்டுமல்ல, படிகளைக் கேளுங்கள்\nமுதல் படியை இன்றே செய்யுங்கள்",
                  "एक बार में एक साफ़ सवाल पूछें\nसिर्फ़ ideas नहीं, कदम पूछें\nपहला कदम आज ही करें"),
         tasks=[T("plan", "save", 8), T("followup", "whatsapp", 6), T("replies", "quick", 6)]),
    dict(key="m8-count", module=8, order=1, skip_if="", interest="", area="",
         title=L("Count what works", "எது வேலை செய்கிறது என்று எண்ணுங்கள்", "क्या काम आया, गिनें"),
         idea=L("Two numbers a week, enquiries and orders, show you which posts and messages really bring sales.",
                "வாரம் இரண்டு எண்கள், விசாரணைகளும் orders-உம், எந்த posts, messages உண்மையில் விற்பனை தருகின்றன என்று காட்டும்.",
                "हफ्ते में दो नंबर, enquiries और orders, दिखाते हैं कि कौन सी posts और messages सच में बिक्री लाते हैं।"),
         points=L("Count enquiries and orders every week\nNote which post got the most replies\nDo more of what worked",
                  "ஒவ்வொரு வாரமும் விசாரணைகள், orders-ஐ எண்ணுங்கள்\nஎந்த post அதிக பதில் பெற்றது என்று குறியுங்கள்\nவேலை செய்ததை அதிகம் செய்யுங்கள்",
                  "हर हफ्ते enquiries और orders गिनें\nलिखें किस post पर सबसे ज़्यादा जवाब आए\nजो काम आया, वही ज़्यादा करें"),
         tasks=[NUMBERS, T("plan", "save", 8), T("posts", "save", 8)]),
    dict(key="m8-ads", module=8, order=2, skip_if="", interest="", area="",
         title=L("Simple ads, the safe way", "எளிய ads, பாதுகாப்பாக", "आसान ads, सुरक्षित तरीके से"),
         idea=L("Only boost a post that already got messages. Start with a small amount, a few days, and people near you.",
                "ஏற்கனவே messages பெற்ற post-ஐ மட்டும் boost செய்யுங்கள். சிறிய தொகை, சில நாட்கள், அருகிலுள்ளவர்களுடன் தொடங்குங்கள்.",
                "सिर्फ़ वही post boost करें जिस पर पहले से messages आए हों। छोटी रक़म, कुछ दिन और पास के लोगों से शुरू करें।"),
         points=L("Boost your best post, not a new one\nStart with a small budget for 3 days\nSend people to WhatsApp, not to a website",
                  "புதியதை அல்ல, உங்கள் சிறந்த post-ஐ boost செய்யுங்கள்\n3 நாட்களுக்கு சிறிய budget-உடன் தொடங்குங்கள்\nWebsite-க்கு அல்ல, WhatsApp-க்கு அனுப்புங்கள்",
                  "नई नहीं, अपनी सबसे अच्छी post boost करें\n3 दिन के लिए छोटे budget से शुरू करें\nलोगों को website नहीं, WhatsApp पर भेजें"),
         tasks=[T("caption", "ads", 5), T("offer", "ads", 6), T("description", "save", 6)]),
]

REVIEW = dict(
    key="weekly-review", module=8, order=9,
    title=L("Your weekly review", "உங்கள் வாராந்திர review", "आपका साप्ताहिक review"),
    idea=L("Look back at your week: count enquiries and orders, see what worked, and plan next week's posts.",
           "உங்கள் வாரத்தைத் திரும்பிப் பாருங்கள்: விசாரணைகள், orders-ஐ எண்ணி, எது வேலை செய்தது என்று பார்த்து, அடுத்த வார posts-ஐத் திட்டமிடுங்கள்.",
           "अपने हफ्ते पर नज़र डालें: enquiries और orders गिनें, देखें क्या काम आया, और अगले हफ्ते की posts की योजना बनाएँ।"),
    points=L("Write down this week's enquiries and orders\nPick the post that got the most replies\nPlan 3 posts for next week",
             "இந்த வார விசாரணைகள், orders-ஐ எழுதுங்கள்\nஅதிக பதில் பெற்ற post-ஐத் தேர்ந்தெடுங்கள்\nஅடுத்த வாரத்துக்கு 3 posts திட்டமிடுங்கள்",
             "इस हफ्ते की enquiries और orders लिखें\nसबसे ज़्यादा जवाब वाली post चुनें\nअगले हफ्ते की 3 posts की योजना बनाएँ"),
    tasks=[NUMBERS, T("plan", "save", 8), T("caption", "save", 5)],
)

# Knowledge checks: key -> (question, three answers, right answer index)
CHECKS = {
    "m1-whatsapp-business": (L("What should go in your WhatsApp catalog first?", "உங்கள் WhatsApp catalog-ல் முதலில் என்ன வர வேண்டும்?", "WhatsApp catalog में सबसे पहले क्या डालें?"),
                             L("Your 5 best products with prices\nEvery product you have\nOnly your shop photo", "விலையுடன் உங்கள் 5 சிறந்த products\nஉங்களிடம் உள்ள எல்லா products\nகடை photo மட்டும்", "दाम के साथ आपके 5 सबसे अच्छे products\nआपके सारे products\nसिर्फ़ दुकान की photo"), 0),
    "m1-instagram": (L("What must your Instagram bio say?", "உங்கள் Instagram bio என்ன சொல்ல வேண்டும்?", "आपके Instagram bio में क्या होना चाहिए?"),
                     L("What you sell, your city and how to order\nA long story about you\nOnly hashtags", "என்ன விற்கிறீர்கள், உங்கள் ஊர், எப்படி order செய்வது\nஉங்களைப் பற்றிய நீண்ட கதை\nHashtags மட்டும்", "आप क्या बेचते हैं, शहर और ऑर्डर कैसे करें\nआपके बारे में लंबी कहानी\nसिर्फ़ hashtags"), 0),
    "m1-google": (L("How often should you post on your Google profile?", "Google profile-ல் எவ்வளவு அடிக்கடி post செய்ய வேண்டும்?", "Google profile पर कितनी बार post करें?"),
                  L("Never\nOnce a week\nOnly at Diwali", "ஒருபோதும் இல்லை\nவாரம் ஒருமுறை\nதீபாவளிக்கு மட்டும்", "कभी नहीं\nहफ्ते में एक बार\nसिर्फ़ दिवाली पर"), 1),
    "m1-teach-ai": (L("Before posting what AI wrote, you should...", "AI எழுதியதை post செய்யும் முன் நீங்கள்...", "AI का लिखा post करने से पहले आपको..."),
                    L("Post it without reading\nCheck prices and dates\nAdd more hashtags", "படிக்காமல் post செய்ய வேண்டும்\nவிலை, தேதிகளைச் சரிபார்க்க வேண்டும்\nஅதிக hashtags சேர்க்க வேண்டும்", "बिना पढ़े post करना चाहिए\nदाम और तारीख़ें जाँचनी चाहिए\nऔर hashtags जोड़ने चाहिए"), 1),
    "first-post": (L("A good product post shows...", "ஒரு நல்ல product post காட்டுவது...", "एक अच्छी product post में होता है..."),
                   L("Ten products at once\nOne product, big words and one thing to do\nOnly your logo", "ஒரே நேரத்தில் பத்து products\nஒரு product, பெரிய வார்த்தைகள், ஒரு செயல்\nஉங்கள் logo மட்டும்", "एक साथ दस products\nएक product, बड़े शब्द और एक काम\nसिर्फ़ आपका logo"), 1),
    "better-photos": (L("The best light for product photos is...", "Product photos-க்கு சிறந்த வெளிச்சம்...", "Product photos के लिए सबसे अच्छी रोशनी है..."),
                      L("Camera flash at night\nDaylight near a window\nA coloured bulb", "இரவில் camera flash\nஜன்னல் அருகே பகல் வெளிச்சம்\nவண்ண விளக்கு", "रात में camera flash\nखिड़की के पास दिन की रोशनी\nरंगीन बल्ब"), 1),
    "tip-post": (L("Why share a tip post?", "Tip post ஏன் பகிர வேண்டும்?", "Tip post क्यों डालें?"),
                 L("People save and share it, so more people find you\nIt sells at once\nIt is the only post that works", "மக்கள் save, share செய்வார்கள், அதனால் அதிகம் பேர் உங்களைக் கண்டுபிடிப்பார்கள்\nஉடனே விற்கும்\nவேலை செய்யும் ஒரே post அதுதான்", "लोग save और share करते हैं, तो ज़्यादा लोग आपको ढूँढते हैं\nतुरंत बिकती है\nसिर्फ़ यही post काम करती है"), 0),
    "easy-to-order": (L("Where should your WhatsApp number be?", "உங்கள் WhatsApp number எங்கே இருக்க வேண்டும்?", "आपका WhatsApp number कहाँ होना चाहिए?"),
                      L("Nowhere, people will find it\nIn your bio and on every post\nOnly on your shop board", "எங்கும் இல்லை, மக்கள் கண்டுபிடிப்பார்கள்\nBio-விலும் ஒவ்வொரு post-லும்\nகடை board-ல் மட்டும்", "कहीं नहीं, लोग ढूँढ लेंगे\nBio में और हर post पर\nसिर्फ़ दुकान के बोर्ड पर"), 1),
    "first-reel": (L("What decides if people keep watching a Reel?", "Reel-ஐ மக்கள் தொடர்ந்து பார்ப்பதை எது முடிவு செய்யும்?", "Reel लोग देखते रहेंगे या नहीं, यह क्या तय करता है?"),
                   L("The first 2 seconds\nThe music only\nHow long it is", "முதல் 2 விநாடிகள்\nMusic மட்டும்\nஅதன் நீளம்", "पहले 2 सेकंड\nसिर्फ़ music\nउसकी लंबाई"), 0),
    "face-behind": (L("Why show yourself and your shop?", "உங்களையும் கடையையும் ஏன் காட்ட வேண்டும்?", "खुद को और दुकान को क्यों दिखाएँ?"),
                    L("People buy from people they trust\nIt is a rule on Instagram\nTo hide the products", "நம்புபவர்களிடம் மக்கள் வாங்குவார்கள்\nஅது Instagram விதி\nProducts-ஐ மறைக்க", "लोग भरोसे वालों से खरीदते हैं\nयह Instagram का नियम है\nProducts छिपाने के लिए"), 0),
    "styling-reel": (L("A styling Reel shows...", "Styling Reel காட்டுவது...", "Styling Reel दिखाती है..."),
                     L("One product used in different ways\nAll your stock\nYour price list", "ஒரு product-ஐ வெவ்வேறு விதமாக\nஉங்கள் முழு stock\nஉங்கள் விலைப் பட்டியல்", "एक product अलग-अलग तरीकों से\nआपका सारा stock\nआपकी price list"), 0),
    "details-reel": (L("A details video answers...", "விவர video பதில் சொல்வது...", "Details video जवाब देता है..."),
                     L("Fabric, size, colours and price\nYour opening hours\nNothing, it is only music", "துணி, size, colours, விலை\nஉங்கள் கடை நேரம்\nஒன்றுமில்லை, music மட்டும்", "कपड़ा, size, colours और दाम\nआपकी दुकान का समय\nकुछ नहीं, सिर्फ़ music"), 0),
    "top-picks": (L("Why share your top picks?", "உங்கள் top picks-ஐ ஏன் பகிர வேண்டும்?", "अपनी top picks क्यों दिखाएँ?"),
                  L("People trust what others are buying\nTo clear old stock only\nIt is free advertising on TV", "மற்றவர்கள் வாங்குவதை மக்கள் நம்புவார்கள்\nபழைய stock-ஐ மட்டும் காலி செய்ய\nஅது TV-ல் இலவச விளம்பரம்", "लोग वही भरोसा करते हैं जो दूसरे खरीद रहे हैं\nसिर्फ़ पुराना stock निकालने के लिए\nयह TV पर मुफ़्त विज्ञापन है"), 0),
    "status-sells": (L("A status that sells has...", "விற்கும் status-ல் இருப்பது...", "बिकने वाले status में होता है..."),
                     L("One product, its price and 'reply to order'\nTen photos at once\nOnly a good morning message", "ஒரு product, அதன் விலை, 'order-க்கு reply'\nஒரே நேரத்தில் பத்து photos\nகாலை வணக்கம் மட்டும்", "एक product, उसका दाम और 'ऑर्डर के लिए reply'\nएक साथ दस photos\nसिर्फ़ good morning message"), 0),
    "old-customers": (L("Who is easiest to sell to again?", "யாருக்கு மீண்டும் விற்பது எளிது?", "किसे दोबारा बेचना सबसे आसान है?"),
                      L("People who bought before\nStrangers\nOther shop owners", "முன்பு வாங்கியவர்கள்\nஅறியாதவர்கள்\nமற்ற கடைக்காரர்கள்", "जिन्होंने पहले खरीदा\nअनजान लोग\nदूसरे दुकानदार"), 0),
    "best-seller": (L("To send to many customers, use...", "பல வாடிக்கையாளர்களுக்கு அனுப்ப பயன்படுத்துங்கள்...", "कई ग्राहकों को भेजने के लिए इस्तेमाल करें..."),
                    L("A broadcast list\nA big group\nMessages at midnight", "Broadcast list\nபெரிய group\nநள்ளிரவு messages", "Broadcast list\nबड़ा group\nआधी रात के messages"), 0),
    "new-stock-status": (L("How long should a status video be?", "Status video எவ்வளவு நீளம் இருக்க வேண்டும்?", "Status video कितना लंबा हो?"),
                         L("Under 15 seconds\n5 minutes\nAs long as possible", "15 விநாடிக்குள்\n5 நிமிடம்\nமுடிந்தவரை நீளமாக", "15 सेकंड से कम\n5 मिनट\nजितना हो सके लंबा"), 0),
    "follow-up": (L("People who asked but did not buy are...", "கேட்டு வாங்காதவர்கள்...", "जिन्होंने पूछा पर खरीदा नहीं, वे..."),
                  L("Already interested, a kind reminder helps\nNot worth messaging\nAngry customers", "ஏற்கனவே ஆர்வமுள்ளவர்கள், அன்பான நினைவூட்டல் உதவும்\nMessage செய்யத் தகுதியற்றவர்கள்\nகோபமான வாடிக்கையாளர்கள்", "पहले से interested हैं, प्यार भरा reminder मदद करता है\nmessage करने लायक नहीं\nनाराज़ ग्राहक"), 0),
    "common-question": (L("If many people ask the same thing...", "பலர் ஒரே கேள்வி கேட்டால்...", "अगर बहुत लोग एक ही बात पूछें..."),
                        L("Answer it once for everyone\nIgnore it\nReply only on Sundays", "அனைவருக்கும் ஒருமுறை பதில் சொல்லுங்கள்\nகண்டுகொள்ளாதீர்கள்\nஞாயிறு மட்டும் பதில் சொல்லுங்கள்", "सबके लिए एक बार जवाब दें\nअनदेखा करें\nसिर्फ़ रविवार को जवाब दें"), 0),
    "weekend-offer": (L("A good offer has...", "ஒரு நல்ல offer-ல் இருப்பது...", "एक अच्छे offer में होता है..."),
                      L("One clear deal and a last date\nThree different discounts\nNo end date", "ஒரு தெளிவான deal, கடைசி தேதி\nமூன்று வெவ்வேறு தள்ளுபடிகள்\nமுடிவு தேதி இல்லை", "एक साफ़ deal और आख़िरी तारीख़\nतीन अलग छूट\nकोई आख़िरी तारीख़ नहीं"), 0),
    "show-price": (L("Why show the price?", "விலையை ஏன் காட்ட வேண்டும்?", "दाम क्यों दिखाएँ?"),
                   L("It brings the right buyers\nIt is not allowed\nTo make the poster colourful", "சரியான வாங்குபவர்களைக் கொண்டுவரும்\nஅது அனுமதிக்கப்படவில்லை\nPoster-ஐ வண்ணமயமாக்க", "सही ख़रीदार आते हैं\nयह मना है\nPoster रंगीन बनाने के लिए"), 0),
    "offer-of-week": (L("How many offers a week is enough?", "வாரத்துக்கு எத்தனை offers போதும்?", "हफ्ते में कितने offers काफ़ी हैं?"),
                      L("One clear offer\nOne every day\nNone ever", "ஒரு தெளிவான offer\nதினமும் ஒன்று\nஒருபோதும் இல்லை", "एक साफ़ offer\nरोज़ एक\nकभी नहीं"), 0),
    "few-left": (L("When can you say 'few pieces left'?", "'சில pieces மட்டுமே' என்று எப்போது சொல்லலாம்?", "'कुछ ही pieces बचे' कब कह सकते हैं?"),
                 L("Only when it is true\nAlways, it sells\nNever", "உண்மையாக இருக்கும்போது மட்டும்\nஎப்போதும், அது விற்கும்\nஒருபோதும் இல்லை", "सिर्फ़ जब सच हो\nहमेशा, इससे बिकता है\nकभी नहीं"), 0),
    "combo": (L("A combo offer pairs...", "Combo offer இணைப்பது...", "Combo offer में जोड़ते हैं..."),
              L("Two things that go well together\nAny two slow items\nYour shop and another shop", "ஒன்றாகப் பொருந்தும் இரண்டு பொருட்கள்\nஏதாவது இரண்டு மந்தமான பொருட்கள்\nஉங்கள் கடையும் மற்றொரு கடையும்", "दो चीज़ें जो साथ अच्छी लगें\nकोई भी दो धीमे items\nआपकी दुकान और दूसरी दुकान"), 0),
    "sale-reel": (L("A sale video must say...", "Sale video கண்டிப்பாகச் சொல்ல வேண்டியது...", "Sale video में ज़रूर बताएँ..."),
                  L("When the sale ends\nYour home address\nNothing about the sale", "Sale எப்போது முடியும்\nஉங்கள் வீட்டு முகவரி\nSale பற்றி எதுவும் இல்லை", "Sale कब ख़त्म होगी\nआपके घर का पता\nSale के बारे में कुछ नहीं"), 0),
    "coming-soon": (L("Why post 'coming soon'?", "'விரைவில் வருகிறது' ஏன் post செய்ய வேண்டும்?", "'जल्द आ रहा है' क्यों post करें?"),
                    L("People follow and come back to see it\nTo hide new stock\nIt is required", "மக்கள் follow செய்து பார்க்கத் திரும்ப வருவார்கள்\nபுதிய stock-ஐ மறைக்க\nஅது கட்டாயம்", "लोग follow करते हैं और देखने वापस आते हैं\nनया stock छिपाने के लिए\nयह ज़रूरी है"), 0),
    "gift-idea": (L("A gift post should say...", "Gift post சொல்ல வேண்டியது...", "Gift post में बताएँ..."),
                  L("Who it is a gift for\nOnly the price\nNothing, just a photo", "யாருக்கான பரிசு\nவிலை மட்டும்\nஒன்றுமில்லை, photo மட்டும்", "Gift किसके लिए है\nसिर्फ़ दाम\nकुछ नहीं, सिर्फ़ photo"), 0),
    "happy-customer": (L("Before sharing a customer's message...", "வாடிக்கையாளரின் message-ஐப் பகிரும் முன்...", "ग्राहक का message शेयर करने से पहले..."),
                       L("Ask them and hide their number\nShare it with their number\nChange their words", "அவர்களிடம் கேட்டு number-ஐ மறையுங்கள்\nஅவர்கள் number-உடன் பகிருங்கள்\nஅவர்கள் வார்த்தைகளை மாற்றுங்கள்", "उनसे पूछें और number छिपाएँ\nउनके number के साथ शेयर करें\nउनके शब्द बदल दें"), 0),
    "thank-you": (L("A thank-you post makes customers...", "நன்றி post வாடிக்கையாளர்களை...", "धन्यवाद post से ग्राहक..."),
                  L("Feel part of your shop and come back\nAngry\nForget you", "உங்கள் கடையின் பகுதியாக உணர வைத்து திரும்ப வர வைக்கும்\nகோபப்பட வைக்கும்\nஉங்களை மறக்க வைக்கும்", "दुकान का हिस्सा महसूस करते हैं और लौटते हैं\nनाराज़ होते हैं\nआपको भूल जाते हैं"), 0),
    "thank-you-offer": (L("A 'just for you' offer goes to...", "'உங்களுக்காக மட்டும்' offer செல்வது...", "'सिर्फ़ आपके लिए' offer भेजें..."),
                        L("People who bought before\nEveryone on Instagram\nNo one", "முன்பு வாங்கியவர்களுக்கு\nInstagram-ல் அனைவருக்கும்\nயாருக்கும் இல்லை", "जिन्होंने पहले खरीदा\nInstagram पर सबको\nकिसी को नहीं"), 0),
    "ask-review": (L("To get more reviews...", "அதிக reviews பெற...", "ज़्यादा reviews पाने के लिए..."),
                   L("Ask happy customers and send the link\nWait and hope\nWrite them yourself", "மகிழ்ச்சியான வாடிக்கையாளர்களிடம் கேட்டு link அனுப்புங்கள்\nகாத்திருந்து நம்புங்கள்\nநீங்களே எழுதுங்கள்", "ख़ुश ग्राहकों से पूछें और link भेजें\nइंतज़ार करें\nखुद लिख दें"), 0),
    "m7-ask-ai": (L("A good question to AI includes...", "AI-க்கான நல்ல கேள்வியில் இருப்பது...", "AI से अच्छे सवाल में होता है..."),
                  L("The product, the customer and the tone\nOnly one word\nYour password", "Product, வாடிக்கையாளர், தொனி\nஒரே ஒரு வார்த்தை\nஉங்கள் password", "Product, ग्राहक और अंदाज़\nसिर्फ़ एक शब्द\nआपका password"), 0),
    "m7-ai-words": (L("Who adds the true details like fabric and price?", "துணி, விலை போன்ற உண்மை விவரங்களைச் சேர்ப்பது யார்?", "कपड़ा और दाम जैसी सही जानकारी कौन जोड़ता है?"),
                    L("You do\nAI guesses them\nNobody", "நீங்கள்\nAI ஊகிக்கும்\nயாரும் இல்லை", "आप\nAI अंदाज़ा लगाता है\nकोई नहीं"), 0),
    "m7-ai-replies": (L("For a complaint, first...", "புகாருக்கு முதலில்...", "शिकायत पर पहले..."),
                      L("Say sorry and offer to fix it\nArgue\nBlock them", "மன்னிப்பு கேட்டு சரிசெய்ய முன்வாருங்கள்\nவாதிடுங்கள்\nBlock செய்யுங்கள்", "माफ़ी माँगें और ठीक करने की पेशकश करें\nबहस करें\nBlock करें"), 0),
    "m7-assistant": (L("The best way to use the Assistant is...", "Assistant-ஐப் பயன்படுத்த சிறந்த வழி...", "Assistant इस्तेमाल करने का सबसे अच्छा तरीका..."),
                     L("Ask for steps and do the first one today\nAsk many questions at once\nNever act on it", "படிகளைக் கேட்டு முதல் படியை இன்றே செய்யுங்கள்\nஒரே நேரத்தில் பல கேள்விகள்\nஎதையும் செய்யாதீர்கள்", "कदम पूछें और पहला आज करें\nएक साथ कई सवाल पूछें\nकभी अमल न करें"), 0),
    "m8-count": (L("Which two numbers should you count every week?", "ஒவ்வொரு வாரமும் எந்த இரண்டு எண்களை எண்ண வேண்டும்?", "हर हफ्ते कौन से दो नंबर गिनें?"),
                 L("Enquiries and orders\nLikes and followers\nPhotos and videos", "விசாரணைகள், orders\nLikes, followers\nPhotos, videos", "Enquiries और orders\nLikes और followers\nPhotos और videos"), 0),
    "m8-ads": (L("Which post should you boost?", "எந்த post-ஐ boost செய்ய வேண்டும்?", "कौन सी post boost करें?"),
               L("One that already got messages\nA brand new post\nYour oldest post", "ஏற்கனவே messages பெற்ற post\nபுதிய post\nஉங்கள் பழைய post", "जिस पर पहले से messages आए\nबिल्कुल नई post\nसबसे पुरानी post"), 0),
    "plan-next-month": (L("To plan next month, start from...", "அடுத்த மாதத்தைத் திட்டமிட, தொடங்க வேண்டியது...", "अगले महीने की योजना के लिए शुरू करें..."),
                        L("What worked this month\nA new idea only\nWhat other shops did", "இந்த மாதம் எது வேலை செய்தது\nபுதிய idea மட்டும்\nமற்ற கடைகள் செய்தது", "इस महीने क्या काम आया\nसिर्फ़ नया idea\nदूसरी दुकानों ने क्या किया"), 0),
    "weekly-review": (L("What do you do with the post that got the most replies?", "அதிக பதில் பெற்ற post-ஐ என்ன செய்வீர்கள்?", "सबसे ज़्यादा जवाब वाली post का क्या करें?"),
                      L("Do more like it next week\nDelete it\nNothing", "அடுத்த வாரம் அது போல் அதிகம் செய்யுங்கள்\nநீக்குங்கள்\nஒன்றுமில்லை", "अगले हफ्ते वैसी और करें\nहटा दें\nकुछ नहीं"), 0),
}

# The order of modules for each goal. Module 1 (set up) always comes first.
GOAL_MODULES = {
    "orders": [1, 2, 4, 5, 3, 6, 7, 8],
    "reach": [1, 2, 3, 5, 7, 4, 6, 8],
    "repeat": [1, 4, 6, 5, 2, 3, 7, 8],
    "walkins": [1, 2, 5, 6, 4, 3, 7, 8],
}

MINUTES = {"poster": 10, "video": 12, "message": 6}


def topics():
    """Every topic as a dict: key, module, order, skip_if, interest, area, review, title, idea, points, tasks, check."""
    out = []
    for (day, week, minutes, make, layout, channel, title, idea, points, headline, cta, caption) in DAILY:
        key, module, order, skip_if, interest, area = FROM_DAYS[day]
        tasks = [(make, layout, channel, headline, cta, caption), *EXTRA_TASKS.get(day, [])]
        tasks = [("content",) + t for t in tasks] + list(MODULE_EXTRAS.get(module, []))
        out.append(dict(key=key, module=module, order=order, skip_if=skip_if, interest=interest, area=area, review=False,
                        title=title, idea=idea, points=points, tasks=tasks))
    for t in NEW_TOPICS:
        out.append(dict(t, review=False))
    out.append(dict(REVIEW, skip_if="", interest="", area="", review=True))
    for t in out:
        t["check"] = CHECKS[t["key"]]
    return out
