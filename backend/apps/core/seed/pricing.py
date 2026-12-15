"""Plans, Business Packs and credits (v2 pricing: a plan with AI ads and creatives each month).

- 7 days free (no payment): 3 AI ads and 15 AI creatives (1 AI video at most).
- Growth Rs 699/month; Rs 499/month launch price for early users while the launch offer is on.
  8 AI ads and 40 AI creatives a month (4 AI videos at most).
- Growth Pro Rs 1,299/month: 25 AI ads and 100 AI creatives a month (6 AI videos at most), all Business Packs.
- Growth yearly Rs 4,999 and Pro yearly Rs 8,999: offered after the owner's first success.
- 20 credits Rs 199 (one credit = one creative; an extra ad = 5 credits). They do not expire.
- Ad money is paid by the owner to Meta from their own ad account: never through us.
The numbers here must match apps/billing/allowance.py.
Tamil and Hindi are AI-drafted and need native-speaker review before launch.
"""
from .learning import L, PLANS as BASE

_base = {p["code"]: p for p in BASE}
_growth = _base["growth_monthly"]
_yearly = _base["growth_yearly"]
_growth_allow = L("8 AI ads and 40 AI creatives a month, with up to 4 AI videos", "மாதம் 8 AI ads, 40 AI creatives (4 AI videos வரை)",
                  "हर महीने 8 AI ads और 40 AI creatives (4 AI videos तक)")
# v2 (branch v2-marketing): no learning path. Growth = AI ads, content, leads and the enquiry page.
_growth_features = L(
    f"{_growth_allow['en']}\n"
    "AI ads for Facebook & Instagram that bring WhatsApp chats, launched from the app\n"
    "AI posters, posts, captions, festival creatives and short videos with your logo\n"
    "Leads list with follow-up reminders and one-tap WhatsApp\n"
    "Your enquiry page and WhatsApp links that count every click\n"
    "Weekly results: spend, chats, sales and what to do next\n"
    "AI writes in English, Tamil or Hindi",
    f"{_growth_allow['ta']}\n"
    "WhatsApp chats கொண்டுவரும் Facebook & Instagram AI ads, app-லிருந்தே launch\n"
    "உங்கள் logo-வுடன் AI posters, posts, captions, விழா creatives, சிறிய videos\n"
    "Follow-up நினைவூட்டல்களுடன் leads பட்டியல், ஒரே தட்டில் WhatsApp\n"
    "உங்கள் enquiry page, ஒவ்வொரு click-ஐயும் எண்ணும் WhatsApp links\n"
    "வாராந்திர முடிவுகள்: செலவு, chats, விற்பனை, அடுத்து என்ன செய்வது\n"
    "AI தமிழ், English அல்லது இந்தியில் எழுதும்",
    f"{_growth_allow['hi']}\n"
    "WhatsApp chats लाने वाले Facebook & Instagram AI ads, app से ही launch\n"
    "आपके logo के साथ AI posters, posts, captions, त्योहार creatives और छोटे videos\n"
    "Follow-up reminders के साथ leads list, एक tap में WhatsApp\n"
    "आपका enquiry page और हर click गिनने वाले WhatsApp links\n"
    "हर हफ्ते के नतीजे: खर्च, chats, बिक्री और आगे क्या करें\n"
    "AI हिंदी, English या तमिल में लिखेगा",
)


def plan(**kw):
    return {"kind": "access", "images": 0, "launch": False, "after_success": False, "compare": None, "default": False,
            "badge": L("", "", ""), "features": L("", "", ""), "tagline": L("", "", "")} | kw


PLANS = [
    plan(code="growth_launch", tier="growth", billing="monthly", price=499, days=30, compare=699, default=True, order=2, launch=True,
         name=L("Growth", "Growth", "Growth"),
         tagline=L("Launch price for early users. Stays Rs 499 while you are subscribed.",
                   "முதல் பயனர்களுக்கான அறிமுக விலை. subscription தொடரும் வரை ₹499.",
                   "शुरुआती users के लिए launch price। subscription चलने तक ₹499।"),
         badge=L("Launch price", "அறிமுக விலை", "Launch price"), features=_growth_features),
    plan(**{k: v for k, v in _growth.items() if k not in ("features", "default", "price")}, price=699, default=True,
         features=_growth_features),
    plan(**{k: v for k, v in _yearly.items() if k != "price"}, price=4999, after_success=True),
    plan(code="pro_monthly", tier="pro", billing="monthly", price=1299, days=30, order=4,
         name=L("Growth Pro", "Growth Pro", "Growth Pro"),
         tagline=L("For businesses that run ads every week. Cancel any time.", "ஒவ்வொரு வாரமும் ads ஓட்டும் வணிகங்களுக்கு. எப்போது வேண்டுமானாலும் நிறுத்தலாம்.",
                   "हर हफ्ते ads चलाने वाले बिज़नेस के लिए। कभी भी बंद करें।"),
         badge=L("Most power", "அதிக வசதி", "सबसे ज़्यादा सुविधा"),
         features=L("Everything in Growth\n25 AI ads and 100 AI creatives a month, with up to 6 AI videos\nAll Business Packs included\nThe AI assistant answers 60 questions a day",
                    "Growth-ல் உள்ள அனைத்தும்\nமாதம் 25 AI ads, 100 AI creatives (6 AI videos வரை)\nஅனைத்து Business Packs சேர்த்து\nAI உதவியாளர் தினமும் 60 கேள்விகளுக்குப் பதில்",
                    "Growth की सारी चीज़ें\nहर महीने 25 AI ads और 100 AI creatives (6 AI videos तक)\nसभी Business Packs शामिल\nAI assistant रोज़ 60 सवालों के जवाब")),
    plan(code="pro_yearly", tier="pro", billing="yearly", price=8999, days=365, compare=15588, order=5, after_success=True,
         name=L("Growth Pro yearly", "Growth Pro வருடம்", "Growth Pro सालाना"),
         tagline=L("Everything in Pro for a year. Save Rs 6,589.", "ஒரு வருடம் முழு Pro. ₹6,589 மிச்சம்.", "पूरे साल Pro। ₹6,589 की बचत।"),
         badge=L("Best value", "சிறந்த மதிப்பு", "सबसे फ़ायदेमंद"),
         features=L("Everything in Growth Pro\n12 months for the price of about 7", "Growth Pro-ல் உள்ள அனைத்தும்\nசுமார் 7 மாத விலையில் 12 மாதங்கள்",
                    "Growth Pro की सारी चीज़ें\nलगभग 7 महीने के दाम में 12 महीने")),
    plan(code="images_20", kind="credits", tier="", billing="once", price=199, days=365, images=20, order=20,
         name=L("20 more credits", "மேலும் 20 credits", "20 और credits"),
         tagline=L("20 more AI creatives, or 4 more AI ads. For busy festival weeks. They do not expire.",
                   "மேலும் 20 AI creatives, அல்லது 4 AI ads. பண்டிகை வாரங்களுக்கு. காலாவதி ஆகாது.",
                   "20 और AI creatives, या 4 और AI ads. त्योहार के व्यस्त हफ्तों के लिए। खत्म नहीं होते।")),
]

# Business Packs: (code, price, icon, included_in, festivals, coming_soon, name, summary, tasks)
# Task: (tool, ai_kind, title, why, topic, message)
T = lambda tool, kind, title, why, topic=None, message=None: (tool, kind, title, why, topic or L("", "", ""), message or L("", "", ""))  # noqa: E731

REVIEW_ASK = L(
    "Hi [name], thank you for shopping with us! If you liked it, could you leave us a short Google review? It helps other people find us: [link]",
    "வணக்கம் [name], எங்களிடம் வாங்கியதற்கு நன்றி! பிடித்திருந்தால், ஒரு சிறிய Google review தர முடியுமா? மற்றவர்கள் எங்களைக் கண்டுபிடிக்க உதவும்: [link]",
    "नमस्ते [name], हमसे खरीदारी के लिए धन्यवाद! अगर पसंद आया हो, तो एक छोटा Google review दे सकते हैं? इससे दूसरों को हमें ढूँढने में मदद मिलती है: [link]")

PACKS = [
    ("pack_festival", 499, "calendar", "growth", True, False,
     L("Festival Campaign Pack", "விழா Campaign Pack", "त्योहार Campaign Pack"),
     L("A ready pack for every festival in the next 4 months: posts, poster, WhatsApp broadcast and greeting.",
       "அடுத்த 4 மாதங்களின் ஒவ்வொரு விழாவுக்கும் தயார் pack: posts, poster, WhatsApp broadcast, வாழ்த்து.",
       "अगले 4 महीनों के हर त्योहार के लिए तैयार pack: posts, poster, WhatsApp broadcast और बधाई।"),
     [T("", "", L("Make a WhatsApp list of your 50 best customers", "உங்கள் 50 சிறந்த வாடிக்கையாளர்களின் WhatsApp list உருவாக்குங்கள்", "अपने 50 सबसे अच्छे ग्राहकों की WhatsApp list बनाएँ"),
        L("Festival wishes and offers go to them in one tap.", "விழா வாழ்த்தும் offers-ம் ஒரே tap-ல் அவர்களுக்குச் செல்லும்.", "त्योहार की बधाई और offers एक tap में उन तक पहुँचेंगे।")),
      T("", "followup", L("Thank your customers after the festival", "விழாவுக்குப் பிறகு வாடிக்கையாளர்களுக்கு நன்றி சொல்லுங்கள்", "त्योहार के बाद ग्राहकों को धन्यवाद कहें"),
        L("A warm thank-you brings them back for the next one.", "அன்பான நன்றி அடுத்த முறையும் அவர்களைக் கொண்டுவரும்.", "प्यार भरा धन्यवाद उन्हें अगली बार फिर लाता है।"),
        L("a thank-you message after the festival", "விழாவுக்குப் பிறகு நன்றி message", "त्योहार के बाद धन्यवाद message"))]),
    ("pack_instagram30", 299, "images", "", False, False,
     L("30-Day Instagram Pack", "30 நாள் Instagram Pack", "30 दिन Instagram Pack"),
     L("30 days of posts in 10 steps: posters, Reels, tips, offers and customer stories.",
       "10 படிகளில் 30 நாள் posts: posters, Reels, tips, offers, வாடிக்கையாளர் கதைகள்.",
       "10 कदमों में 30 दिन की posts: posters, Reels, tips, offers और ग्राहक कहानियाँ।"),
     [T("posters", "", L("Days 1-3: 3 posters for your best seller", "நாள் 1-3: அதிகம் விற்கும் பொருளுக்கு 3 posters", "दिन 1-3: सबसे ज़्यादा बिकने वाली चीज़ के 3 posters"),
        L("Start strong with clear, bright posters.", "தெளிவான, பளிச்சென்ற posters-உடன் தொடங்குங்கள்.", "साफ़, चमकदार posters से अच्छी शुरुआत करें।")),
      T("", "posts", L("Days 4-6: show your 3 best sellers", "நாள் 4-6: உங்கள் 3 சிறந்த பொருட்களைக் காட்டுங்கள்", "दिन 4-6: अपनी 3 सबसे अच्छी चीज़ें दिखाएँ"),
        L("People buy what they can see clearly.", "தெளிவாகப் பார்ப்பதையே மக்கள் வாங்குவார்கள்.", "लोग वही खरीदते हैं जो उन्हें साफ़ दिखता है।"),
        L("our 3 best sellers", "எங்கள் 3 சிறந்த பொருட்கள்", "हमारी 3 सबसे ज़्यादा बिकने वाली चीज़ें")),
      T("", "reel", L("Days 7-9: a 'how to style it' Reel", "நாள் 7-9: 'எப்படி அணிவது' Reel", "दिन 7-9: 'कैसे पहनें' Reel"),
        L("Tips get saved and shared.", "Tips save செய்யப்பட்டு பகிரப்படும்.", "Tips save और share होते हैं।"),
        L("3 ways to style one piece", "ஒரே பொருளை 3 விதமாக அணிவது", "एक चीज़ को 3 तरह से पहनना")),
      T("", "posts", L("Days 10-12: how you pick your stock", "நாள் 10-12: உங்கள் stock-ஐ எப்படித் தேர்ந்தெடுக்கிறீர்கள்", "दिन 10-12: आप अपना stock कैसे चुनते हैं"),
        L("Behind-the-scenes posts build trust.", "பின்னணி posts நம்பிக்கையை உருவாக்கும்.", "पर्दे के पीछे की posts भरोसा बनाती हैं।"),
        L("how we pick our collection", "எங்கள் collection-ஐ எப்படித் தேர்ந்தெடுக்கிறோம்", "हम अपना collection कैसे चुनते हैं")),
      T("", "caption", L("Days 13-15: customer favourite of the week", "நாள் 13-15: இந்த வாரத்தின் வாடிக்கையாளர் விருப்பம்", "दिन 13-15: इस हफ्ते ग्राहकों की पसंद"),
        L("Show what others love: it helps people decide.", "மற்றவர்கள் விரும்புவதைக் காட்டுங்கள்: முடிவெடுக்க உதவும்.", "दूसरों की पसंद दिखाएँ: इससे फैसला आसान होता है।")),
      T("", "posts", L("Days 16-18: answer the 3 questions people always ask", "நாள் 16-18: மக்கள் எப்போதும் கேட்கும் 3 கேள்விகளுக்குப் பதில்", "दिन 16-18: लोग हमेशा जो 3 सवाल पूछते हैं, उनके जवाब"),
        L("Price, sizes and delivery, answered before they ask.", "விலை, size, delivery: கேட்கும் முன்பே பதில்.", "दाम, size और delivery: पूछने से पहले जवाब।"),
        L("price, sizes and delivery questions", "விலை, size, delivery கேள்விகள்", "दाम, size और delivery के सवाल")),
      T("", "reel", L("Days 19-21: new arrivals in 15 seconds", "நாள் 19-21: 15 நொடியில் புதிய வரவுகள்", "दिन 19-21: 15 सेकंड में नए आगमन"),
        L("Short Reels reach new people.", "சிறிய Reels புதியவர்களைச் சென்றடையும்.", "छोटी Reels नए लोगों तक पहुँचती हैं।"),
        L("new arrivals this week", "இந்த வாரப் புதிய வரவுகள்", "इस हफ्ते के नए आगमन")),
      T("", "offer", L("Days 22-24: a weekend offer post", "நாள் 22-24: வார இறுதி offer post", "दिन 22-24: weekend offer post"),
        L("An end date gives a reason to buy now.", "முடியும் தேதி இப்போதே வாங்க காரணம் தரும்.", "आख़िरी तारीख अभी खरीदने की वजह देती है।")),
      T("", "posts", L("Days 25-27: a happy customer story (ask first)", "நாள் 25-27: மகிழ்ச்சியான வாடிக்கையாளர் கதை (முதலில் அனுமதி)", "दिन 25-27: खुश ग्राहक की कहानी (पहले पूछ लें)"),
        L("Real customers build trust faster than any ad.", "உண்மையான வாடிக்கையாளர்கள் எந்த ad-ஐயும் விட வேகமாக நம்பிக்கை தருவார்கள்.", "असली ग्राहक किसी भी ad से जल्दी भरोसा बनाते हैं।"),
        L("a happy customer's review", "மகிழ்ச்சியான வாடிக்கையாளரின் review", "खुश ग्राहक का review")),
      T("", "plan", L("Days 28-30: plan next month's posts", "நாள் 28-30: அடுத்த மாத posts திட்டமிடுங்கள்", "दिन 28-30: अगले महीने की posts plan करें"),
        L("Keep the habit going.", "பழக்கத்தைத் தொடருங்கள்.", "आदत बनाए रखें।"))]),
    ("pack_google", 199, "map", "", False, False,
     L("Google Business Booster", "Google Business Booster", "Google Business Booster"),
     L("Be easy to find on Google Maps: profile, photos, updates and reviews in 6 steps.",
       "Google Maps-ல் எளிதாகக் கண்டுபிடிக்கப்படுங்கள்: 6 படிகளில் profile, photos, updates, reviews.",
       "Google Maps पर आसानी से मिलें: 6 कदमों में profile, photos, updates और reviews।"),
     [T("", "", L("Claim or check your Google Business Profile", "உங்கள் Google Business Profile-ஐ உரிமை கோருங்கள் அல்லது சரிபாருங்கள்", "अपना Google Business Profile claim करें या जाँचें"),
        L("Open google.com/business. Check your name, address, hours and phone.", "google.com/business திறங்கள். பெயர், முகவரி, நேரம், phone சரிபாருங்கள்.", "google.com/business खोलें। नाम, पता, समय और phone जाँचें।")),
      T("", "profile", L("Write your business description", "உங்கள் வணிக விவரம் எழுதுங்கள்", "अपने बिज़नेस का विवरण लिखें"),
        L("Two clear lines on what you sell and for whom.", "என்ன விற்கிறீர்கள், யாருக்கு என்று இரண்டு தெளிவான வரிகள்.", "आप क्या बेचते हैं और किसके लिए, दो साफ़ लाइनें।")),
      T("", "", L("Add 10 clear photos", "10 தெளிவான photos சேருங்கள்", "10 साफ़ photos जोड़ें"),
        L("Shop front, inside, and your best sellers in daylight.", "கடை முன்புறம், உள்ளே, பகல் வெளிச்சத்தில் சிறந்த பொருட்கள்.", "दुकान का सामने का हिस्सा, अंदर, और दिन की रोशनी में सबसे अच्छी चीज़ें।")),
      T("", "offer", L("Post an update on Google", "Google-ல் ஒரு update post செய்யுங்கள்", "Google पर एक update post करें"),
        L("Updates show people you are open and active.", "Updates நீங்கள் செயல்படுகிறீர்கள் என்று காட்டும்.", "Updates से पता चलता है कि आप खुले और सक्रिय हैं।"),
        L("this week's new arrivals", "இந்த வாரப் புதிய வரவுகள்", "इस हफ्ते के नए आगमन")),
      T("message", "", L("Ask 5 happy customers for a review", "5 மகிழ்ச்சியான வாடிக்கையாளர்களிடம் review கேளுங்கள்", "5 खुश ग्राहकों से review माँगें"),
        L("Reviews help new people trust you.", "Reviews புதியவர்கள் உங்களை நம்ப உதவும்.", "Reviews से नए लोग आप पर भरोसा करते हैं।"), None, REVIEW_ASK),
      T("message", "", L("Reply to every review", "ஒவ்வொரு review-க்கும் பதில் சொல்லுங்கள்", "हर review का जवाब दें"),
        L("A short thank-you shows you care.", "ஒரு சிறிய நன்றி நீங்கள் அக்கறை கொள்வதைக் காட்டும்.", "छोटा-सा धन्यवाद दिखाता है कि आपको परवाह है।"), None,
        L("Thank you so much, [name]! We are happy you liked the [product]. See you again soon.",
          "மிக்க நன்றி, [name]! [product] உங்களுக்குப் பிடித்ததில் மகிழ்ச்சி. விரைவில் மீண்டும் சந்திப்போம்.",
          "बहुत धन्यवाद, [name]! हमें खुशी है कि आपको [product] पसंद आया। जल्द फिर मिलेंगे।"))]),
    ("pack_wedding", 499, "rings", "", False, False,
     L("Wedding Season Pack", "திருமண சீசன் Pack", "शादी सीज़न Pack"),
     L("Reach families with weddings coming: bridal posters, lookbook, Reels, bundle offer and follow-ups.",
       "திருமணம் வரும் குடும்பங்களைச் சென்றடையுங்கள்: bridal posters, lookbook, Reels, bundle offer, follow-ups.",
       "जिन परिवारों में शादी है, उन तक पहुँचें: bridal posters, lookbook, Reels, bundle offer और follow-ups।"),
     [T("posters", "", L("Bridal collection posters", "Bridal collection posters", "Bridal collection posters"),
        L("Let people see your bridal range at a glance.", "உங்கள் bridal தொகுப்பை ஒரே பார்வையில் காட்டுங்கள்.", "अपनी bridal range एक नज़र में दिखाएँ।"),
        L("bridal collection", "bridal collection", "bridal collection")),
      T("", "posts", L("Bridal lookbook posts", "Bridal lookbook posts", "Bridal lookbook posts"),
        L("Show full looks: saree or lehenga, blouse and jewellery together.", "முழு look காட்டுங்கள்: saree அல்லது lehenga, blouse, நகைகள் சேர்த்து.", "पूरा look दिखाएँ: साड़ी या लहंगा, blouse और गहने साथ में।"),
        L("bridal sarees and lehengas", "bridal sarees, lehengas", "bridal साड़ियाँ और लहंगे")),
      T("", "reel", L("A bride's full look Reel", "மணமகளின் முழு look Reel", "दुल्हन के पूरे look की Reel"),
        L("Brides and families love to watch the full look come together.", "முழு look உருவாவதைப் பார்க்க மணமகள்களும் குடும்பங்களும் விரும்புவார்கள்.", "दुल्हनें और परिवार पूरा look बनते देखना पसंद करते हैं।"),
        L("a bride's full look from saree to jewellery", "saree முதல் நகை வரை மணமகளின் முழு look", "साड़ी से गहनों तक दुल्हन का पूरा look")),
      T("", "offer", L("A wedding family bundle offer", "திருமணக் குடும்ப bundle offer", "शादी के परिवार के लिए bundle offer"),
        L("Families buy many pieces at once. Make it easy.", "குடும்பங்கள் ஒரே நேரத்தில் பல பொருட்கள் வாங்கும். எளிதாக்குங்கள்.", "परिवार एक साथ कई चीज़ें खरीदते हैं। आसान बनाएँ।"),
        L("a family bundle for weddings: 3 or more pieces", "திருமணக் குடும்ப bundle: 3 அல்லது அதற்கு மேல்", "शादी के लिए family bundle: 3 या ज़्यादा पीस")),
      T("message", "", L("Message families with weddings coming", "திருமணம் வரும் குடும்பங்களுக்கு message செய்யுங்கள்", "जिन परिवारों में शादी है, उन्हें message करें"),
        L("Ask your regular customers. Most know a wedding coming up.", "உங்கள் வழக்கமான வாடிக்கையாளர்களிடம் கேளுங்கள். பெரும்பாலோருக்கு வரும் திருமணம் தெரியும்.", "अपने नियमित ग्राहकों से पूछें। ज़्यादातर को किसी आने वाली शादी का पता होता है।"), None,
        L("Hi [name]! Is there a wedding in your family this season? Our new bridal and family collection is here. Reply 'YES' and we will send photos.",
          "வணக்கம் [name]! இந்த சீசனில் உங்கள் குடும்பத்தில் திருமணம் உண்டா? எங்கள் புதிய bridal, family collection வந்துவிட்டது. 'YES' என reply செய்யுங்கள், photos அனுப்புகிறோம்.",
          "नमस्ते [name]! क्या इस सीज़न आपके परिवार में शादी है? हमारा नया bridal और family collection आ गया है। 'YES' reply करें, हम photos भेजेंगे।")),
      T("", "followup", L("Follow up every wedding enquiry", "ஒவ்வொரு திருமண விசாரணைக்கும் follow-up", "हर शादी की enquiry का follow-up करें"),
        L("Wedding buyers compare shops. The one who follows up wins.", "திருமணத்துக்கு வாங்குபவர்கள் கடைகளை ஒப்பிடுவார்கள். follow-up செய்பவரே வெல்வார்.", "शादी के खरीदार दुकानों की तुलना करते हैं। जो follow-up करता है, वही जीतता है।"),
        L("a bridal saree enquiry", "bridal saree விசாரணை", "bridal साड़ी की enquiry")),
      T("message", "", L("Ask brides for a photo and a review", "மணமகள்களிடம் photo-வும் review-வும் கேளுங்கள்", "दुल्हनों से photo और review माँगें"),
        L("A real bride's photo is your best advert (always ask first).", "உண்மையான மணமகளின் photo தான் சிறந்த விளம்பரம் (எப்போதும் முதலில் அனுமதி).", "असली दुल्हन की photo आपका सबसे अच्छा विज्ञापन है (हमेशा पहले पूछें)।"), None,
        L("Congratulations, [name]! You looked beautiful. Could you share one photo and a short review for us? Only if you are happy to.",
          "வாழ்த்துகள், [name]! நீங்கள் மிக அழகாக இருந்தீர்கள். ஒரு photo-வும் சிறிய review-வும் பகிர முடியுமா? உங்களுக்குச் சம்மதம் என்றால் மட்டும்.",
          "बधाई हो, [name]! आप बहुत सुंदर लग रही थीं। क्या आप एक photo और छोटा review share कर सकती हैं? सिर्फ़ अगर आप चाहें।"))]),
    ("pack_reactivation", 399, "users", "", False, False,
     L("Customer Reactivation Pack", "வாடிக்கையாளர் மீள்வருகை Pack", "ग्राहक वापसी Pack"),
     L("Bring back customers who have not visited in a while: list, messages, a come-back offer and referrals.",
       "நீண்ட நாள் வராத வாடிக்கையாளர்களைத் திரும்பக் கொண்டுவாருங்கள்: list, messages, come-back offer, referrals.",
       "जो ग्राहक काफ़ी समय से नहीं आए, उन्हें वापस लाएँ: list, messages, come-back offer और referrals।"),
     [T("", "", L("List 20 customers who have not come in 3 months", "3 மாதமாக வராத 20 வாடிக்கையாளர்களைப் பட்டியலிடுங்கள்", "3 महीने से न आए 20 ग्राहकों की list बनाएँ"),
        L("Check your WhatsApp chats and bills.", "உங்கள் WhatsApp chats, bills-ஐப் பாருங்கள்.", "अपनी WhatsApp chats और bills देखें।")),
      T("message", "", L("Send a 'we miss you' message", "'உங்களை மிஸ் செய்கிறோம்' message அனுப்புங்கள்", "'हम आपको याद करते हैं' message भेजें"),
        L("Friendly, short, no selling yet.", "நட்பாக, சுருக்கமாக, இப்போது விற்பனை வேண்டாம்.", "दोस्ताना, छोटा, अभी बेचना नहीं।"), None,
        L("Hi [name], it has been a while! We hope you are well. We have some lovely new pieces we think you will like. Shall I send a few photos?",
          "வணக்கம் [name], நீண்ட நாள் ஆகிவிட்டது! நீங்கள் நலமாக இருப்பீர்கள் என நம்புகிறோம். உங்களுக்குப் பிடிக்கும் என நினைக்கும் சில புதிய பொருட்கள் வந்துள்ளன. சில photos அனுப்பட்டுமா?",
          "नमस्ते [name], काफ़ी समय हो गया! उम्मीद है आप ठीक हैं। हमारे पास कुछ नई चीज़ें हैं जो आपको पसंद आएँगी। कुछ photos भेजूँ?")),
      T("", "offer", L("Give a come-back offer", "come-back offer கொடுங்கள்", "come-back offer दें"),
        L("A small reason to visit this week.", "இந்த வாரம் வர ஒரு சிறிய காரணம்.", "इस हफ्ते आने की एक छोटी वजह।"),
        L("a come-back offer for old customers, this week only", "பழைய வாடிக்கையாளர்களுக்கு இந்த வாரம் மட்டும் come-back offer", "पुराने ग्राहकों के लिए सिर्फ़ इस हफ्ते का come-back offer")),
      T("", "followup", L("Tell them about new stock", "புதிய stock பற்றிச் சொல்லுங்கள்", "उन्हें नए stock के बारे में बताएँ"),
        L("New things are the best reason to come back.", "புதியவை தான் திரும்ப வர சிறந்த காரணம்.", "नई चीज़ें वापस आने की सबसे अच्छी वजह हैं।"),
        L("new arrivals", "புதிய வரவுகள்", "नए आगमन")),
      T("message", "", L("Ask happy customers to refer a friend", "மகிழ்ச்சியான வாடிக்கையாளர்களிடம் நண்பரை அறிமுகப்படுத்தக் கேளுங்கள்", "खुश ग्राहकों से किसी दोस्त को भेजने को कहें"),
        L("Friends of happy customers buy faster.", "மகிழ்ச்சியான வாடிக்கையாளர்களின் நண்பர்கள் விரைவாக வாங்குவார்கள்.", "खुश ग्राहकों के दोस्त जल्दी खरीदते हैं।"), None,
        L("Hi [name], thank you for coming back! If a friend would like our collection, share our number. You both get [gift] on your next visit.",
          "வணக்கம் [name], மீண்டும் வந்ததற்கு நன்றி! உங்கள் நண்பருக்கு எங்கள் collection பிடிக்கும் என்றால், எங்கள் number-ஐப் பகிருங்கள். அடுத்த முறை இருவருக்கும் [gift].",
          "नमस्ते [name], वापस आने के लिए धन्यवाद! अगर किसी दोस्त को हमारा collection पसंद आए, तो हमारा number share करें। अगली बार आप दोनों को [gift] मिलेगा।")),
      T("", "", L("Note who came back", "யார் திரும்ப வந்தார்கள் என்று குறியுங்கள்", "लिखें कौन वापस आया"),
        L("Add it to your weekly numbers: it shows what worked.", "உங்கள் வார எண்களில் சேருங்கள்: எது வேலை செய்தது என்று காட்டும்.", "अपने हफ्ते के नंबरों में जोड़ें: इससे पता चलता है क्या काम आया।"))]),
    ("pack_salon", 499, "scissors", "", False, True,
     L("Salon Growth Pack", "Salon Growth Pack", "Salon Growth Pack"),
     L("For salons and beauty parlours. Coming soon.", "Salons, beauty parlours-க்கு. விரைவில்.", "Salons और beauty parlours के लिए। जल्द आ रहा है।"), []),
]

for i, (code, price, *_rest) in enumerate(PACKS):
    name, summary = _rest[4], _rest[5]
    PLANS.append(plan(code=code, kind="pack", tier="", billing="once", price=price, days=365, order=10 + i, name=name, tagline=summary))

# The free trial is an entitlement, not something on sale: its plan row is kept inactive.
TRIAL = dict(code="trial", tier="trial", days=7,
             name=L("7-day free trial", "7 நாள் இலவச trial", "7 दिन का free trial"),
             tagline=L("Everything for 7 days: 3 AI ads and 15 AI creatives (1 AI video at most). No payment.",
                       "7 நாள் அனைத்தும்: 3 AI ads, 15 AI creatives. பணம் இல்லை.",
                       "7 दिन सब कुछ: 3 AI ads और 15 AI creatives. कोई payment नहीं।"))
