"""Weekly Missions for Boutique & Fashion: 8 weeks, one finished result and an asset pack each week.

From the Weekly Mission proposal (Jeyaram, 25 Oct 2026). Tamil and Hindi are AI-drafted and need
native-speaker review before launch. Prompt packs for outside image and video tools stay in English,
because those tools follow English prompts best.

Step: (phase, level, tool, ai_kind, title, why, topic, message, have)
  phase "do" or "run"; level "" for everyone or "intermediate"; have = "I already have ..." (skips the step).
Asset: (kind, icon, link, title, summary, body). [shop], [city], [products], [best], [slow], [customers],
[price] and [voice] are filled from the business profile.
"""
from .learning import L


def same(text):
    return L(text, text, text)


SCRIPT_VAULT = same("""ENGLISH
1. "One kurti, three looks. Office: add a jacket. Evening: add jhumkas. Weekend: add sneakers. Which one is you?"
2. "Wearing a silk saree for the first time? Pin the pleats at the waist, keep the pallu short, and you will be comfortable all day."
3. "The secret to a blouse that fits: tell us your measurements once. We remember them for next time."

தமிழ்
1. "ஒரு குர்தி, மூன்று look. Office-க்கு jacket. மாலைக்கு jhumka. வார இறுதிக்கு sneakers. நீங்கள் எந்த look?"
2. "முதல் முறை பட்டுப் புடவை கட்டுகிறீர்களா? இடுப்பில் கொசுவத்தை pin செய்யுங்கள், முந்தானையை சிறியதாக வையுங்கள். நாள் முழுதும் வசதியாக இருக்கும்."
3. "சரியாகப் பொருந்தும் blouse-க்கு ரகசியம்: உங்கள் அளவுகளை ஒருமுறை சொல்லுங்கள். அடுத்த முறைக்கும் நாங்கள் நினைவில் வைப்போம்."

हिन्दी
1. "एक कुर्ती, तीन लुक। ऑफ़िस के लिए जैकेट। शाम के लिए झुमके। वीकेंड के लिए स्नीकर्स। आप कौन-सा लुक हैं?"
2. "पहली बार सिल्क साड़ी पहन रही हैं? कमर पर प्लेट्स पिन करें, पल्लू छोटा रखें, पूरा दिन आराम रहेगा।"
3. "सही फ़िट ब्लाउज़ का राज़: अपना नाप एक बार बताइए। अगली बार के लिए हम याद रखेंगे।\"""")

REEL_SCRIPTS = same("""Each script is 15 to 20 seconds: hook, show the piece, one ask.

ENGLISH
1. New arrival: "Just in!" Unfold the piece slowly. Close-up of the print. "Only a few pieces. Message us to book yours."
2. Before and after: plain outfit, then the same person in your piece. "Same person, new look."
3. Fabric test: scrunch the fabric, let it fall. "No ironing needed. Soft all day."
4. 3 ways to wear: one piece, three quick changes. "Which look is yours? Comment 1, 2 or 3."
5. Offer: show the piece, then the end date on screen. "Ends Sunday. WhatsApp us today."

தமிழ்
6. புதிய வரவு: "இப்போது வந்தது!" புடவையை மெதுவாக விரியுங்கள். print-ஐ அருகில் காட்டுங்கள். "சில pieces மட்டும். WhatsApp-ல் book செய்யுங்கள்."
7. துணி சோதனை: துணியைக் கசக்கி விடுங்கள். "Iron தேவையில்லை. நாள் முழுதும் மென்மை."
8. 3 விதமாக அணிய: ஒரு குர்தி, மூன்று மாற்றங்கள். "உங்கள் look எது? 1, 2, 3 என comment செய்யுங்கள்."

हिन्दी
9. नया आया: "अभी-अभी आया!" साड़ी धीरे से खोलें। प्रिंट को पास से दिखाएँ। "कुछ ही पीस हैं। WhatsApp पर बुक करें।"
10. ऑफ़र: पीस दिखाएँ, फिर स्क्रीन पर आख़िरी तारीख। "रविवार तक। आज ही WhatsApp करें।\"""")

MISSIONS = [
    dict(
        number=1, icon="hanger", minutes=45, lesson="make-ai-understand",
        title=L("AI Boutique Kickstart", "AI Boutique தொடக்கம்", "AI Boutique किकस्टार्ट"),
        subtitle=None,
        goal=L("Set up your boutique's brand on AI and publish your first reel.",
               "உங்கள் boutique-இன் brand-ஐ AI-ல் அமைத்து, முதல் reel-ஐ வெளியிடுங்கள்.",
               "AI पर अपने boutique का brand सेट करें और पहली reel डालें।"),
        outcome=L("Your brand voice saved, and your first reel posted.",
                  "உங்கள் brand voice சேமிக்கப்பட்டது, முதல் reel post செய்யப்பட்டது.",
                  "आपकी brand voice सेव हुई, और पहली reel post हुई।"),
        learn=L("AI writes better when it knows your boutique: what you sell, who buys and how you talk.\n"
                "Your brand voice is 3 words that sound like you, for example warm, elegant, honest. Use them in every post.\n"
                "Your first reel does not need to be perfect. 15 seconds, good light, your best piece.",
                "நீங்கள் என்ன விற்கிறீர்கள், யார் வாங்குகிறார்கள், எப்படிப் பேசுகிறீர்கள் என்று தெரிந்தால் AI சிறப்பாக எழுதும்.\n"
                "உங்கள் brand voice என்பது உங்களைப் போல ஒலிக்கும் 3 வார்த்தைகள்: அன்பான, நேர்த்தியான, நேர்மையான. ஒவ்வொரு post-லும் பயன்படுத்துங்கள்.\n"
                "முதல் reel சரியாக இருக்க வேண்டியதில்லை. 15 வினாடி, நல்ல வெளிச்சம், உங்கள் சிறந்த piece.",
                "AI तब बेहतर लिखता है जब उसे आपके boutique के बारे में पता हो: आप क्या बेचते हैं, कौन खरीदता है, आप कैसे बात करते हैं।\n"
                "आपकी brand voice 3 शब्द हैं जो आपके जैसे लगें, जैसे गर्मजोशी भरा, सुरुचिपूर्ण, ईमानदार। हर post में इन्हें इस्तेमाल करें।\n"
                "पहली reel perfect नहीं होनी चाहिए। 15 सेकंड, अच्छी रोशनी, आपका सबसे अच्छा पीस।"),
        steps=[
            ("do", "", "", "profile",
             L("Teach the coach about your boutique", "உங்கள் boutique பற்றி coach-க்குச் சொல்லுங்கள்", "Coach को अपने boutique के बारे में बताएँ"),
             L("What you sell, who buys, your prices and your brand voice. Every helper uses it from now on.",
               "என்ன விற்கிறீர்கள், யார் வாங்குகிறார்கள், விலை, brand voice. இனி ஒவ்வொரு helper-உம் இதைப் பயன்படுத்தும்.",
               "क्या बेचते हैं, कौन खरीदता है, कीमतें और brand voice। अब से हर helper इसे इस्तेमाल करेगा।"),
             None, None, L("My business details and brand voice are filled in", "என் வணிக விவரங்களும் brand voice-உம் நிரப்பப்பட்டுள்ளன", "मेरे बिज़नेस की जानकारी और brand voice भरी हुई है")),
            ("do", "", "", "reel",
             L("Plan your first reel", "உங்கள் முதல் reel-ஐத் திட்டமிடுங்கள்", "अपनी पहली reel plan करें"),
             L("A 15-second shot list for [best].", "[best]-க்கு 15 வினாடி shot list.", "[best] के लिए 15 सेकंड की shot list।"),
             same("[best]"), None, L("I already post reels", "நான் ஏற்கனவே reels post செய்கிறேன்", "मैं पहले से reels post करती/करता हूँ")),
            ("do", "", "", "caption",
             L("Write the caption for your reel", "உங்கள் reel-க்கு caption எழுதுங்கள்", "अपनी reel का caption लिखें"),
             L("In your brand voice, ending with how to order.", "உங்கள் brand voice-ல், எப்படி order செய்வது என்று முடியுங்கள்.", "अपनी brand voice में, आख़िर में order का तरीका।"),
             same("[best]"), None, None),
            ("run", "", "", "",
             L("Post the reel and pin it to your profile", "Reel-ஐ post செய்து profile-ல் pin செய்யுங்கள்", "Reel post करें और profile पर pin करें"),
             L("A pinned reel is the first thing new visitors see.", "புதியவர்கள் முதலில் பார்ப்பது pin செய்த reel தான்.", "नए लोग सबसे पहले pinned reel ही देखते हैं।"),
             None, None, None),
            ("run", "intermediate", "", "posts",
             L("Plan 3 more posts for this week", "இந்த வாரத்துக்கு மேலும் 3 posts திட்டமிடுங்கள்", "इस हफ्ते के लिए 3 और posts plan करें"),
             L("Keep the reel's momentum: show, help, sell.", "Reel தந்த வேகத்தைத் தொடருங்கள்: காட்டு, உதவு, விற்று.", "Reel की रफ़्तार बनाए रखें: दिखाएँ, मदद करें, बेचें।"),
             same("[products]"), None, None),
        ],
        assets=[
            ("doc", "file", "", L("Brand voice sheet", "Brand voice தாள்", "Brand voice शीट"),
             L("Who you are and how you sound, filled from your profile.", "நீங்கள் யார், எப்படி ஒலிக்கிறீர்கள்: உங்கள் profile-இலிருந்து.", "आप कौन हैं और कैसे बात करते हैं, आपकी profile से।"),
             L("BRAND VOICE SHEET: [shop]\n\nWho we are: a boutique in [city] for [customers].\nWhat we sell: [products].\nOur best seller: [best].\nPrices: [price].\nHow we sound: [voice].\n\n"
               "Words we use: beautiful, comfortable, made for you, new arrival, limited pieces\nWords we avoid: cheap, copy, guaranteed, best in the world\n"
               "Every post ends with: Message us on WhatsApp to order.\nEmojis: 1 or 2 per post, never more.",
               "BRAND VOICE தாள்: [shop]\n\nநாங்கள் யார்: [city]-ல் [customers]-க்கான boutique.\nஎன்ன விற்கிறோம்: [products].\nஅதிகம் விற்பது: [best].\nவிலை: [price].\nஎப்படி ஒலிக்கிறோம்: [voice].\n\n"
               "பயன்படுத்தும் வார்த்தைகள்: அழகான, வசதியான, உங்களுக்காக, புதிய வரவு, சில pieces மட்டும்\nதவிர்க்கும் வார்த்தைகள்: மலிவு, copy, உத்தரவாதம், உலகிலேயே சிறந்தது\n"
               "ஒவ்வொரு post-உம் முடிவது: Order செய்ய WhatsApp-ல் message செய்யுங்கள்.\nEmoji: ஒரு post-க்கு 1 அல்லது 2 மட்டும்.",
               "BRAND VOICE शीट: [shop]\n\nहम कौन हैं: [city] में [customers] के लिए boutique।\nहम क्या बेचते हैं: [products]।\nसबसे ज़्यादा बिकता है: [best]।\nकीमतें: [price]।\nहम कैसे बोलते हैं: [voice]।\n\n"
               "जो शब्द इस्तेमाल करते हैं: सुंदर, आरामदायक, आपके लिए, नया आया, कुछ ही पीस\nजो शब्द नहीं: सस्ता, कॉपी, गारंटी, दुनिया में सबसे अच्छा\n"
               "हर post का अंत: Order के लिए WhatsApp पर message करें।\nEmoji: एक post में 1 या 2, इससे ज़्यादा नहीं।")),
            ("doc", "calendar", "", L("30-day content calendar", "30 நாள் content நாட்காட்டி", "30 दिन का content कैलेंडर"),
             L("What to post on which day: show, help, sell.", "எந்த நாளில் என்ன post: காட்டு, உதவு, விற்று.", "किस दिन क्या post करें: दिखाएँ, मदद करें, बेचें।"),
             L("Post on Monday, Wednesday, Friday and Sunday.\n\nWEEK 1\nMon: Show [best] up close\nWed: Help: how to choose the right size\nFri: Sell: new arrivals, message to order\nSun: Your first reel\n\n"
               "WEEK 2\nMon: Show a new colour or print\nWed: Help: 3 ways to style one piece\nFri: Sell: weekend offer with an end date\nSun: A happy customer (ask first)\n\n"
               "WEEK 3\nMon: Show the fabric: close-up reel\nWed: Help: care tips (wash, iron, store)\nFri: Sell: limited pieces, few left\nSun: Behind the scenes at [shop]\n\n"
               "WEEK 4\nMon: Show your best seller of the month\nWed: Help: what to wear for the next festival or function\nFri: Sell: festival or wedding pre-booking\nSun: Thank your customers",
               "திங்கள், புதன், வெள்ளி, ஞாயிறு post செய்யுங்கள்.\n\nவாரம் 1\nதிங்: [best]-ஐ அருகில் காட்டுங்கள்\nபுத: உதவி: சரியான size தேர்வு செய்வது எப்படி\nவெள்: விற்பனை: புதிய வரவு, order செய்ய message\nஞாயி: உங்கள் முதல் reel\n\n"
               "வாரம் 2\nதிங்: புதிய நிறம் அல்லது print\nபுத: உதவி: ஒரு piece-ஐ 3 விதமாக அணிய\nவெள்: விற்பனை: முடியும் தேதியுடன் வார இறுதி offer\nஞாயி: மகிழ்ச்சியான வாடிக்கையாளர் (அனுமதி கேட்டு)\n\n"
               "வாரம் 3\nதிங்: துணியைக் காட்டுங்கள்: close-up reel\nபுத: உதவி: பராமரிப்பு (துவைத்தல், iron, வைத்தல்)\nவெள்: விற்பனை: சில pieces மட்டும்\nஞாயி: [shop]-ன் பின்னணிக் காட்சிகள்\n\n"
               "வாரம் 4\nதிங்: இந்த மாதம் அதிகம் விற்றது\nபுத: உதவி: அடுத்த விழா அல்லது விசேஷத்துக்கு என்ன அணிவது\nவெள்: விற்பனை: விழா அல்லது திருமண முன்பதிவு\nஞாயி: வாடிக்கையாளர்களுக்கு நன்றி",
               "सोमवार, बुधवार, शुक्रवार और रविवार को post करें।\n\nहफ्ता 1\nसोम: [best] को पास से दिखाएँ\nबुध: मदद: सही साइज़ कैसे चुनें\nशुक्र: बिक्री: नया आया, order के लिए message\nरवि: आपकी पहली reel\n\n"
               "हफ्ता 2\nसोम: नया रंग या प्रिंट\nबुध: मदद: एक पीस को 3 तरह से पहनें\nशुक्र: बिक्री: आख़िरी तारीख वाला weekend offer\nरवि: खुश ग्राहक (पहले पूछ लें)\n\n"
               "हफ्ता 3\nसोम: कपड़ा दिखाएँ: close-up reel\nबुध: मदद: देखभाल (धुलाई, प्रेस, रखना)\nशुक्र: बिक्री: कुछ ही पीस बचे\nरवि: [shop] के पीछे की झलक\n\n"
               "हफ्ता 4\nसोम: महीने का बेस्ट सेलर\nबुध: मदद: अगले त्योहार या फ़ंक्शन में क्या पहनें\nशुक्र: बिक्री: त्योहार या शादी की प्री-बुकिंग\nरवि: ग्राहकों को धन्यवाद")),
            ("prompts", "chat", "", L("Caption prompt pack", "Caption prompt தொகுப்பு", "Caption prompt पैक"),
             L("Paste any line into Ask Coach. It already knows your boutique.", "எந்த வரியையும் Ask Coach-ல் ஒட்டுங்கள். அதற்கு உங்கள் boutique தெரியும்.", "कोई भी लाइन Ask Coach में पेस्ट करें। उसे आपका boutique पता है।"),
             L("1. Write a caption for [best] for office wear, under 40 words.\n2. Write a caption for a new arrival, ending with \"Message us to order\".\n"
               "3. Write a caption with 3 styling tips for one kurti.\n4. Write a caption thanking a happy customer (I will add their photo with permission).\n"
               "5. Write a caption for a weekend offer. I will type the offer myself.\n6. Write a caption about the fabric and how it feels.\n"
               "7. Write a caption for a festival look.\n8. Write a caption asking followers which colour they like more.",
               "1. Office-க்கு அணிய [best]-க்கு 40 வார்த்தைக்குள் caption எழுதுங்கள்.\n2. புதிய வரவுக்கு caption, \"Order செய்ய message செய்யுங்கள்\" என்று முடியும்படி.\n"
               "3. ஒரு குர்திக்கு 3 styling tips உடன் caption.\n4. மகிழ்ச்சியான வாடிக்கையாளருக்கு நன்றி caption (அனுமதியுடன் photo சேர்ப்பேன்).\n"
               "5. வார இறுதி offer caption. Offer-ஐ நானே type செய்வேன்.\n6. துணியும் அதன் உணர்வும் பற்றி caption.\n7. விழா look-க்கு caption.\n8. எந்த நிறம் பிடிக்கும் என்று கேட்கும் caption.",
               "1. ऑफ़िस वियर के लिए [best] का 40 शब्दों से कम में caption लिखें।\n2. नए पीस का caption, आख़िर में \"Order के लिए message करें\"।\n"
               "3. एक कुर्ती के 3 styling tips वाला caption।\n4. खुश ग्राहक को धन्यवाद वाला caption (photo उनकी अनुमति से लगाऊँगी)।\n"
               "5. Weekend offer का caption। Offer मैं खुद लिखूँगी।\n6. कपड़े और उसके एहसास के बारे में caption।\n7. त्योहार लुक का caption।\n8. Followers से पूछें कौन-सा रंग ज़्यादा पसंद है।")),
        ],
    ),
    dict(
        number=2, icon="dress", minutes=60, lesson="product-descriptions",
        title=L("AI Model & Lookbook", "AI Model & Lookbook", "AI मॉडल और लुकबुक"),
        subtitle=L("Sarees, kurtis, bridal, kids", "சேலைகள், குர்திகள், bridal, குழந்தைகள்", "साड़ियाँ, कुर्तियाँ, ब्राइडल, बच्चे"),
        goal=L("Turn your garment photos into model-style pictures and a lookbook.",
               "உங்கள் ஆடை photos-ஐ model அணிந்த படங்களாகவும் lookbook-ஆகவும் மாற்றுங்கள்.",
               "अपने कपड़ों की photos को मॉडल वाली तस्वीरों और लुकबुक में बदलें।"),
        outcome=L("A 6-piece lookbook shared on WhatsApp.", "WhatsApp-ல் பகிர்ந்த 6 piece lookbook.", "WhatsApp पर भेजी गई 6 पीस की लुकबुक।"),
        learn=L("Good product photos come first: daylight near a window, a plain wall, the full piece in frame, no filters.\n"
                "AI photo tools can show your garment on a model. The colour, print and border must stay exactly as the real piece.\n"
                "Tell customers when a picture is AI-made, and never use a real person's face without their permission.",
                "நல்ல product photos முதலில்: ஜன்னல் அருகே பகல் வெளிச்சம், வெற்றுச் சுவர், முழு piece frame-ல், filter இல்லை.\n"
                "AI photo tools உங்கள் ஆடையை model அணிந்தது போல் காட்டும். நிறம், print, border உண்மையான piece போலவே இருக்க வேண்டும்.\n"
                "படம் AI-ல் செய்தது என்று வாடிக்கையாளர்களிடம் சொல்லுங்கள். அனுமதி இல்லாமல் யாருடைய முகத்தையும் பயன்படுத்தாதீர்கள்.",
                "पहले अच्छी product photos: खिड़की के पास दिन की रोशनी, सादी दीवार, पूरा पीस फ़्रेम में, कोई filter नहीं।\n"
                "AI photo tools आपके कपड़े को मॉडल पर दिखा सकते हैं। रंग, प्रिंट और बॉर्डर बिल्कुल असली पीस जैसे रहने चाहिए।\n"
                "ग्राहकों को बताएँ कि तस्वीर AI से बनी है, और बिना अनुमति किसी असली व्यक्ति का चेहरा इस्तेमाल न करें।"),
        steps=[
            ("do", "", "", "",
             L("Photograph 6 pieces with the photo guide", "Photo guide படி 6 pieces-ஐ photo எடுங்கள்", "Photo guide से 6 पीस की photo लें"),
             L("Flat on a bed sheet or on a hanger, in daylight. The Photo-to-model guide below shows how.",
               "படுக்கை விரிப்பில் அல்லது hanger-ல், பகல் வெளிச்சத்தில். கீழே உள்ள Photo-to-model guide காட்டும்.",
               "चादर पर या हैंगर पर, दिन की रोशनी में। नीचे Photo-to-model guide में तरीका है।"),
             None, None, L("I already have clear photos of my pieces", "என் pieces-க்கு ஏற்கனவே தெளிவான photos உள்ளன", "मेरे पास पहले से साफ़ photos हैं")),
            ("do", "", "", "",
             L("Make model pictures with an AI photo tool", "AI photo tool-ல் model படங்கள் செய்யுங்கள்", "AI photo tool से मॉडल वाली तस्वीरें बनाएँ"),
             L("Copy a prompt from the Brand model prompt pack. Check every picture against the real piece before you use it.",
               "Brand model prompt தொகுப்பிலிருந்து ஒரு prompt-ஐ copy செய்யுங்கள். பயன்படுத்தும் முன் ஒவ்வொரு படத்தையும் உண்மையான piece-உடன் ஒப்பிடுங்கள்.",
               "Brand model prompt पैक से एक prompt copy करें। इस्तेमाल से पहले हर तस्वीर को असली पीस से मिलाएँ।"),
             None, None, L("I already have model or worn pictures", "என்னிடம் ஏற்கனவே model அணிந்த படங்கள் உள்ளன", "मेरे पास पहले से मॉडल वाली तस्वीरें हैं")),
            ("do", "", "", "description",
             L("Write the lookbook descriptions", "Lookbook விவரங்களை எழுதுங்கள்", "लुकबुक के विवरण लिखें"),
             L("Fabric, fit, occasion and care for each piece.", "ஒவ்வொரு piece-க்கும் துணி, fit, சந்தர்ப்பம், பராமரிப்பு.", "हर पीस का कपड़ा, फ़िट, मौका और देखभाल।"),
             same("[best]"), None, None),
            ("run", "", "message", "",
             L("Share the lookbook on WhatsApp", "Lookbook-ஐ WhatsApp-ல் பகிருங்கள்", "लुकबुक WhatsApp पर भेजें"),
             L("Send the 6 pictures, then this message to your customers or your status.", "6 படங்களை அனுப்பி, பிறகு இந்த message-ஐ வாடிக்கையாளர்களுக்கு அல்லது status-க்கு.", "6 तस्वीरें भेजें, फिर यह message ग्राहकों को या status पर।"),
             None,
             L("New lookbook from [shop]! 6 new pieces this week. Reply with the number of the piece you like and we will send the price and sizes.",
               "[shop]-இலிருந்து புதிய lookbook! இந்த வாரம் 6 புதிய pieces. பிடித்த piece-இன் எண்ணை reply செய்யுங்கள், விலையும் size-உம் அனுப்புகிறோம்.",
               "[shop] की नई लुकबुक! इस हफ्ते 6 नए पीस। पसंद वाले पीस का नंबर reply करें, हम कीमत और साइज़ भेज देंगे।"),
             None),
            ("run", "intermediate", "", "posts",
             L("Post 3 lookbook pieces on Instagram", "3 lookbook pieces-ஐ Instagram-ல் post செய்யுங்கள்", "लुकबुक के 3 पीस Instagram पर post करें"),
             L("Show, help, sell, using your new pictures.", "புதிய படங்களுடன் காட்டு, உதவு, விற்று.", "नई तस्वीरों से दिखाएँ, मदद करें, बेचें।"),
             same("[products]"), None, None),
        ],
        assets=[
            ("doc", "camera", "", L("Photo-to-model guide", "Photo-to-model வழிகாட்டி", "Photo-to-model गाइड"),
             L("How to shoot a piece so an AI tool can put it on a model.", "AI tool model மேல் காட்ட, piece-ஐ எப்படி photo எடுப்பது.", "पीस की photo कैसे लें ताकि AI tool उसे मॉडल पर दिखा सके।"),
             L("1. Light: daylight near a window, between 10 am and 3 pm. No flash.\n2. Background: a plain light wall or a clean bed sheet.\n"
               "3. Lay the piece flat or hang it. Show the full length, the border and the pallu.\n4. Take 3 photos: full piece, close-up of the print, close-up of the border or work.\n"
               "5. Hold the phone straight above or in front. Do not use filters or beauty mode.\n6. Upload the full-piece photo to the AI tool with a prompt from the pack.\n"
               "7. Check: same colour, same print, same border, same length. If anything changed, do not use it.\n8. Write \"AI model picture\" in the caption or on the lookbook.",
               "1. வெளிச்சம்: ஜன்னல் அருகே பகல் வெளிச்சம், காலை 10 முதல் மாலை 3 வரை. Flash வேண்டாம்.\n2. பின்னணி: வெளிர் வெற்றுச் சுவர் அல்லது சுத்தமான விரிப்பு.\n"
               "3. Piece-ஐ விரித்து வையுங்கள் அல்லது தொங்கவிடுங்கள். முழு நீளம், border, முந்தானை தெரிய வேண்டும்.\n4. 3 photos: முழு piece, print close-up, border அல்லது வேலைப்பாடு close-up.\n"
               "5. Phone-ஐ நேராகப் பிடியுங்கள். Filter, beauty mode வேண்டாம்.\n6. முழு piece photo-வை AI tool-ல் upload செய்து, தொகுப்பிலிருந்து prompt கொடுங்கள்.\n"
               "7. சரிபாருங்கள்: அதே நிறம், print, border, நீளம். ஏதாவது மாறியிருந்தால் பயன்படுத்தாதீர்கள்.\n8. Caption-ல் அல்லது lookbook-ல் \"AI model படம்\" என்று எழுதுங்கள்.",
               "1. रोशनी: खिड़की के पास दिन की रोशनी, सुबह 10 से दोपहर 3 बजे तक। Flash नहीं।\n2. पीछे: हल्की सादी दीवार या साफ़ चादर।\n"
               "3. पीस को बिछाएँ या टाँगें। पूरी लंबाई, बॉर्डर और पल्लू दिखे।\n4. 3 photos: पूरा पीस, प्रिंट का close-up, बॉर्डर या काम का close-up।\n"
               "5. फ़ोन सीधा रखें। Filter या beauty mode नहीं।\n6. पूरे पीस की photo AI tool में upload करें, पैक से prompt दें।\n"
               "7. जाँचें: वही रंग, वही प्रिंट, वही बॉर्डर, वही लंबाई। कुछ भी बदला हो तो इस्तेमाल न करें।\n8. Caption या लुकबुक में \"AI मॉडल तस्वीर\" लिखें।")),
            ("prompts", "user", "", L("Brand model prompt pack", "Brand model prompt தொகுப்பு", "Brand model prompt पैक"),
             L("For AI photo tools. In English, because these tools follow English best.", "AI photo tools-க்கு. இந்த tools ஆங்கிலத்தை நன்றாகப் பின்பற்றுவதால் ஆங்கிலத்தில்.", "AI photo tools के लिए। अंग्रेज़ी में, क्योंकि ये tools अंग्रेज़ी सबसे अच्छी समझते हैं।"),
             same("Use with the photo of your piece. Replace the words in brackets.\n\n"
                  "1. Saree: \"Show this exact saree worn by an Indian woman model, standing, full length, plain studio background, soft daylight. "
                  "Keep the colour, print, border and pallu exactly as in the photo. Do not add text or logos.\"\n\n"
                  "2. Kurti: \"Show this exact kurti on an Indian woman model, front view, knee length, white background, natural light. Keep the fabric pattern and colour unchanged.\"\n\n"
                  "3. Bridal: \"Show this exact bridal lehenga on a model in a warm, festive setting with soft lights. Keep every detail of the embroidery and colour as in the photo.\"\n\n"
                  "4. Kids: \"Show this exact kids' dress on a mannequin for a child, plain pastel background. Do not show a real child's face.\"\n\n"
                  "5. Flat lay: \"Arrange this exact piece as a neat flat lay on a light wooden floor with a few flowers. Top view. Keep colours true.\"\n\n"
                  "Always check the result against the real piece before you use it.")),
            ("tracker", "grid", "", L("Catalogue template", "Catalogue வார்ப்புரு", "कैटलॉग टेम्पलेट"),
             L("One row per piece. Fill it once, then use it for WhatsApp and Instagram.", "ஒரு piece-க்கு ஒரு வரி. ஒருமுறை நிரப்பி WhatsApp, Instagram-க்குப் பயன்படுத்துங்கள்.", "हर पीस की एक लाइन। एक बार भरें, फिर WhatsApp और Instagram पर इस्तेमाल करें।"),
             L("No,Piece,Fabric,Colours,Sizes,Price,Occasion,Care\n1,,,,,,,\n2,,,,,,,\n3,,,,,,,\n4,,,,,,,\n5,,,,,,,\n6,,,,,,,",
               "எண்,Piece,துணி,நிறங்கள்,Sizes,விலை,சந்தர்ப்பம்,பராமரிப்பு\n1,,,,,,,\n2,,,,,,,\n3,,,,,,,\n4,,,,,,,\n5,,,,,,,\n6,,,,,,,",
               "नंबर,पीस,कपड़ा,रंग,साइज़,कीमत,मौका,देखभाल\n1,,,,,,,\n2,,,,,,,\n3,,,,,,,\n4,,,,,,,\n5,,,,,,,\n6,,,,,,,")),
        ],
    ),
    dict(
        number=3, icon="clapper", minutes=45, lesson="simple-reels",
        title=L("Product Ad Films", "Product Ad படங்கள்", "प्रोडक्ट ऐड फ़िल्में"),
        subtitle=L("New arrivals, offers, collections", "புதிய வரவு, offers, collections", "नए पीस, ऑफ़र, कलेक्शन"),
        goal=L("Go from idea to ad fast. Make short fashion ads you can post today.",
               "யோசனையிலிருந்து ad வரை வேகமாக. இன்றே post செய்யக்கூடிய சிறிய fashion ads.",
               "आइडिया से ऐड तक तेज़ी से। छोटे फ़ैशन ऐड जो आज ही post हो सकें।"),
        outcome=L("2 ad reels planned and 1 posted, with 3 posters.", "2 ad reels திட்டமிடப்பட்டு 1 post செய்யப்பட்டது, 3 posters உடன்.", "2 ऐड reels plan हुईं और 1 post हुई, 3 posters के साथ।"),
        learn=L("An ad reel has 3 parts: a hook in the first 2 seconds, the piece in motion, and one clear ask.\n"
                "Show the fabric up close, the drape, and the piece being worn. Movement sells clothes.\n"
                "One offer per ad, with an end date. Never promise what you cannot give.",
                "ஒரு ad reel-க்கு 3 பகுதிகள்: முதல் 2 வினாடியில் ஈர்ப்பு, அசையும் piece, ஒரு தெளிவான கோரிக்கை.\n"
                "துணியை அருகில், அதன் விழுதலை, அணிந்திருப்பதைக் காட்டுங்கள். அசைவு ஆடைகளை விற்கும்.\n"
                "ஒரு ad-க்கு ஒரு offer, முடியும் தேதியுடன். கொடுக்க முடியாததை வாக்களிக்காதீர்கள்.",
                "ऐड reel के 3 हिस्से: पहले 2 सेकंड में hook, चलता हुआ पीस, और एक साफ़ बात।\n"
                "कपड़े को पास से, उसका गिरना, और पहना हुआ दिखाएँ। हरकत से कपड़े बिकते हैं।\n"
                "एक ऐड में एक ऑफ़र, आख़िरी तारीख के साथ। जो न दे सकें, उसका वादा न करें।"),
        steps=[
            ("do", "", "", "reel",
             L("Write a new-arrival ad reel", "புதிய வரவு ad reel எழுதுங்கள்", "नए पीस की ऐड reel लिखें"),
             L("Hook, the piece in motion, one ask.", "ஈர்ப்பு, அசையும் piece, ஒரு கோரிக்கை.", "Hook, चलता हुआ पीस, एक बात।"),
             L("New arrival: [best]", "புதிய வரவு: [best]", "नया आया: [best]"), None, None),
            ("do", "", "", "reel",
             L("Write an offer ad reel", "Offer ad reel எழுதுங்கள்", "ऑफ़र वाली ऐड reel लिखें"),
             L("For [slow]. You type the offer; the AI never adds prices.", "[slow]-க்கு. Offer-ஐ நீங்களே type செய்யுங்கள்; AI விலை சேர்க்காது.", "[slow] के लिए। ऑफ़र आप लिखें; AI कीमत नहीं जोड़ता।"),
             L("Offer on [slow]", "[slow] மீது offer", "[slow] पर ऑफ़र"), None, None),
            ("do", "", "posters", "",
             L("Create 3 posters for the same piece", "அதே piece-க்கு 3 posters செய்யுங்கள்", "उसी पीस के 3 posters बनाएँ"),
             L("New arrival, styling, offer: ready for Instagram and WhatsApp status.", "புதிய வரவு, styling, offer: Instagram, WhatsApp status-க்குத் தயார்.", "नया पीस, स्टाइलिंग, ऑफ़र: Instagram और WhatsApp status के लिए तैयार।"),
             same("[best]"), None, None),
            ("run", "", "", "",
             L("Post 1 ad reel and note its views after 2 days", "1 ad reel post செய்து 2 நாள் கழித்து views-ஐக் குறியுங்கள்", "1 ऐड reel post करें और 2 दिन बाद views लिखें"),
             L("Next week you will know which kind works for your boutique.", "எந்த வகை உங்களுக்கு வேலை செய்கிறது என்று அடுத்த வாரம் தெரியும்.", "अगले हफ्ते पता चलेगा कि आपके boutique के लिए क्या काम करता है।"),
             None, None, None),
            ("run", "intermediate", "", "",
             L("Post the second reel and compare the two", "இரண்டாவது reel-ஐ post செய்து இரண்டையும் ஒப்பிடுங்கள்", "दूसरी reel post करें और दोनों की तुलना करें"),
             L("Views, saves and messages. Make more of the winner.", "Views, saves, messages. வென்றதை அதிகம் செய்யுங்கள்.", "Views, saves और messages। जो जीते, वैसी और बनाएँ।"),
             None, None, None),
        ],
        assets=[
            ("doc", "folder", "", L("Fashion ad swipe file", "Fashion ad யோசனைகள்", "फ़ैशन ऐड आइडिया फ़ाइल"),
             L("10 hooks that stop the scroll. Borrow one for every ad.", "Scroll-ஐ நிறுத்தும் 10 ஈர்ப்புகள். ஒவ்வொரு ad-க்கும் ஒன்றை எடுங்கள்.", "स्क्रॉल रोकने वाले 10 hooks। हर ऐड में एक लें।"),
             L("1. \"Only 5 pieces of this one.\"\n2. \"The kurti everyone asked about.\"\n3. \"Watch this fabric fall.\"\n4. \"Office to evening in 10 seconds.\"\n5. \"Your mother will ask where you bought this.\"\n"
               "6. \"The colour of this season.\"\n7. \"Wedding guest? Start here.\"\n8. \"Comfort you can wear all day.\"\n9. \"Back in stock.\"\n10. \"Which one would you pick: 1 or 2?\"",
               "1. \"இது 5 pieces மட்டும்.\"\n2. \"எல்லோரும் கேட்ட குர்தி.\"\n3. \"இந்தத் துணி விழுவதைப் பாருங்கள்.\"\n4. \"10 வினாடியில் office-இலிருந்து மாலைக்கு.\"\n5. \"எங்கே வாங்கினாய் என்று அம்மா கேட்பார்.\"\n"
               "6. \"இந்தப் பருவத்தின் நிறம்.\"\n7. \"கல்யாணத்துக்குப் போகிறீர்களா? இங்கே தொடங்குங்கள்.\"\n8. \"நாள் முழுதும் வசதி.\"\n9. \"மீண்டும் வந்துவிட்டது.\"\n10. \"நீங்கள் எதைத் தேர்வு செய்வீர்கள்: 1 அல்லது 2?\"",
               "1. \"इसके सिर्फ़ 5 पीस।\"\n2. \"वह कुर्ती जिसके बारे में सबने पूछा।\"\n3. \"इस कपड़े का गिरना देखिए।\"\n4. \"10 सेकंड में ऑफ़िस से शाम तक।\"\n5. \"मम्मी पूछेंगी, कहाँ से लिया।\"\n"
               "6. \"इस मौसम का रंग।\"\n7. \"शादी में जा रही हैं? यहाँ से शुरू करें।\"\n8. \"पूरे दिन का आराम।\"\n9. \"फिर से स्टॉक में।\"\n10. \"आप कौन-सा चुनेंगी: 1 या 2?\"")),
            ("scripts", "play", "", L("10 reel scripts (Tamil / Hindi / English)", "10 reel scripts (தமிழ் / இந்தி / ஆங்கிலம்)", "10 reel scripts (तमिल / हिन्दी / अंग्रेज़ी)"),
             L("Ready to shoot. Change the piece and the words to fit yours.", "Shoot செய்யத் தயார். உங்கள் piece-க்கு ஏற்ப மாற்றுங்கள்.", "शूट के लिए तैयार। अपने पीस के हिसाब से बदलें।"),
             REEL_SCRIPTS),
            ("doc", "tag", "", L("Offer ad kit", "Offer ad தொகுப்பு", "ऑफ़र ऐड किट"),
             L("3 offer shapes that work for boutiques, and the words to go with them.", "Boutique-களுக்கு வேலை செய்யும் 3 offer வடிவங்களும் வார்த்தைகளும்.", "Boutique के लिए काम करने वाले 3 ऑफ़र और उनके शब्द।"),
             L("1. Gift with purchase: \"Free matching dupatta with every kurti this weekend.\"\n2. Bundle: \"Buy 2 kurtis, get the third at a special price.\" (You decide the price.)\n"
               "3. Early booking: \"Book your festival blouse stitching before [date] and skip the rush.\"\n\nRules: one offer per ad, an end date, and only what you can really give.",
               "1. வாங்கினால் பரிசு: \"இந்த வார இறுதி ஒவ்வொரு குர்தியுடனும் பொருந்தும் dupatta இலவசம்.\"\n2. Bundle: \"2 குர்தி வாங்கினால் மூன்றாவது சிறப்பு விலையில்.\" (விலையை நீங்களே முடிவு செய்யுங்கள்.)\n"
               "3. முன்பதிவு: \"[date]-க்கு முன் விழா blouse தையல் book செய்து கூட்டத்தைத் தவிர்க்கவும்.\"\n\nவிதிகள்: ஒரு ad-க்கு ஒரு offer, முடியும் தேதி, உண்மையில் கொடுக்கக்கூடியது மட்டும்.",
               "1. खरीद पर तोहफ़ा: \"इस weekend हर कुर्ती के साथ मैचिंग दुपट्टा मुफ़्त।\"\n2. बंडल: \"2 कुर्तियाँ लें, तीसरी खास कीमत पर।\" (कीमत आप तय करें।)\n"
               "3. पहले बुकिंग: \"[date] से पहले त्योहार ब्लाउज़ की सिलाई बुक करें, भीड़ से बचें।\"\n\nनियम: एक ऐड में एक ऑफ़र, आख़िरी तारीख, और वही जो सच में दे सकें।")),
        ],
    ),
    dict(
        number=4, icon="face", minutes=45, lesson=None,
        title=L("Owner as Brand Face", "நீங்களே Brand முகம்", "आप ही ब्रांड का चेहरा"),
        subtitle=L("AI voice / avatar", "AI குரல் / avatar", "AI आवाज़ / अवतार"),
        goal=L("Make a styling-tip video in your own voice, or with your own AI voice or avatar.",
               "உங்கள் சொந்தக் குரலில், அல்லது உங்கள் AI குரல் / avatar உடன் ஒரு styling-tip video செய்யுங்கள்.",
               "अपनी आवाज़ में, या अपनी AI आवाज़ या अवतार से एक स्टाइलिंग-टिप वीडियो बनाएँ।"),
        outcome=L("1 styling-tip video posted, with you as the face of your boutique.", "நீங்களே boutique-இன் முகமாக 1 styling-tip video post செய்யப்பட்டது.", "1 स्टाइलिंग-टिप वीडियो post हुआ, आप अपने boutique का चेहरा।"),
        learn=L("People buy from people. Your face and voice build trust faster than any ad.\n"
                "Shy on camera? Record only your voice over the clothes, or use an AI avatar made from your own photo and voice.\n"
                "Only ever use your own face and voice, and say in the caption when a video uses AI.",
                "மக்கள் மனிதர்களிடம் வாங்குகிறார்கள். உங்கள் முகமும் குரலும் எந்த ad-ஐயும் விட வேகமாக நம்பிக்கை தரும்.\n"
                "Camera-க்கு வெட்கமா? ஆடைகள் மேல் உங்கள் குரலை மட்டும் பதிவு செய்யுங்கள், அல்லது உங்கள் photo, குரலில் செய்த AI avatar பயன்படுத்துங்கள்.\n"
                "உங்கள் சொந்த முகம், குரல் மட்டுமே. Video AI பயன்படுத்தினால் caption-ல் சொல்லுங்கள்.",
                "लोग लोगों से खरीदते हैं। आपका चेहरा और आवाज़ किसी भी ऐड से जल्दी भरोसा बनाते हैं।\n"
                "कैमरे से झिझक? कपड़ों पर सिर्फ़ अपनी आवाज़ रिकॉर्ड करें, या अपनी photo और आवाज़ से बना AI अवतार इस्तेमाल करें।\n"
                "सिर्फ़ अपना चेहरा और अपनी आवाज़। वीडियो में AI हो तो caption में बताएँ।"),
        steps=[
            ("do", "", "", "reel",
             L("Write a 30-second styling-tip script", "30 வினாடி styling-tip script எழுதுங்கள்", "30 सेकंड की स्टाइलिंग-टिप स्क्रिप्ट लिखें"),
             L("One tip, one piece, one ask. Use the Script vault for ideas.", "ஒரு tip, ஒரு piece, ஒரு கோரிக்கை. யோசனைகளுக்கு Script தொகுப்பு.", "एक टिप, एक पीस, एक बात। आइडिया के लिए Script vault।"),
             L("A styling tip for [best]", "[best]-க்கு ஒரு styling tip", "[best] के लिए एक स्टाइलिंग टिप"), None, None),
            ("do", "", "", "",
             L("Record it: on camera, voice only, or with your AI avatar", "பதிவு செய்யுங்கள்: camera-வில், குரல் மட்டும், அல்லது AI avatar உடன்", "रिकॉर्ड करें: कैमरे पर, सिर्फ़ आवाज़, या अपने AI अवतार से"),
             L("Follow the Voice consistency guide. An avatar must be made from your own photo and voice only.",
               "Voice consistency வழிகாட்டியைப் பின்பற்றுங்கள். Avatar உங்கள் சொந்த photo, குரலில் மட்டுமே.",
               "Voice consistency गाइड देखें। अवतार सिर्फ़ आपकी अपनी photo और आवाज़ से बने।"),
             None, None, L("I already make videos of myself", "நான் ஏற்கனவே என் videos செய்கிறேன்", "मैं पहले से अपने वीडियो बनाती/बनाता हूँ")),
            ("do", "", "", "caption",
             L("Write the caption", "Caption எழுதுங்கள்", "Caption लिखें"),
             L("Say it is you. If you used AI, say so.", "இது நீங்கள் என்று சொல்லுங்கள். AI பயன்படுத்தினால் அதையும்.", "बताएँ कि यह आप हैं। AI इस्तेमाल किया हो तो वह भी।"),
             L("Styling tip video from the owner of [shop]", "[shop] உரிமையாளரின் styling tip video", "[shop] की मालकिन का स्टाइलिंग टिप वीडियो"), None, None),
            ("run", "", "", "",
             L("Post it and reply to every comment within a day", "Post செய்து ஒவ்வொரு comment-க்கும் ஒரு நாளில் பதில் சொல்லுங்கள்", "Post करें और हर comment का एक दिन में जवाब दें"),
             L("Replies tell Instagram people like your video, so it shows it to more of them.", "பதில்கள் உங்கள் video பிடித்திருக்கிறது என்று Instagram-க்குச் சொல்லும், அது மேலும் பலருக்குக் காட்டும்.", "जवाब देने से Instagram समझता है कि लोगों को वीडियो पसंद है, और ज़्यादा लोगों को दिखाता है।"),
             None, None, None),
            ("run", "intermediate", "", "reel",
             L("Make it a weekly series: plan the next 3 tips", "வாரத் தொடராக்குங்கள்: அடுத்த 3 tips திட்டமிடுங்கள்", "इसे हफ्तेवार सीरीज़ बनाएँ: अगली 3 टिप्स plan करें"),
             L("Same day, same time, every week. People start to wait for it.", "ஒவ்வொரு வாரமும் அதே நாள், அதே நேரம். மக்கள் காத்திருக்கத் தொடங்குவார்கள்.", "हर हफ्ते वही दिन, वही समय। लोग इंतज़ार करने लगते हैं।"),
             L("3 more styling tips for [products]", "[products]-க்கு மேலும் 3 styling tips", "[products] के लिए 3 और स्टाइलिंग टिप्स"), None, None),
        ],
        assets=[
            ("scripts", "file", "", L("Script vault in 3 languages", "3 மொழிகளில் Script தொகுப்பு", "3 भाषाओं में Script vault"),
             L("Styling-tip scripts in English, Tamil and Hindi.", "ஆங்கிலம், தமிழ், இந்தியில் styling-tip scripts.", "अंग्रेज़ी, तमिल और हिन्दी में स्टाइलिंग-टिप स्क्रिप्ट।"),
             SCRIPT_VAULT),
            ("doc", "mic", "", L("Voice consistency guide", "Voice consistency வழிகாட்டி", "Voice consistency गाइड"),
             L("Sound the same in every video, so people know it is you.", "ஒவ்வொரு video-விலும் ஒரே மாதிரி ஒலியுங்கள், அது நீங்கள் என்று தெரியும்.", "हर वीडियो में एक जैसी आवाज़, ताकि लोग पहचानें कि यह आप हैं।"),
             L("1. Start the same way every time: \"Hi, I am from [shop]. Today's tip...\"\n2. Speak slowly, as if to one customer in your shop.\n"
               "3. Use your brand voice: [voice].\n4. Record in a quiet room, phone 30 cm from your mouth.\n5. Keep it under 30 seconds.\n"
               "6. End the same way every time: \"Message us on WhatsApp to order.\"\n7. AI voice or avatar: make it only from your own voice and photo, and write \"made with AI\" in the caption.",
               "1. ஒவ்வொரு முறையும் ஒரே மாதிரி தொடங்குங்கள்: \"வணக்கம், நான் [shop]-இலிருந்து. இன்றைய tip...\"\n2. கடையில் ஒரு வாடிக்கையாளரிடம் பேசுவது போல் மெதுவாகப் பேசுங்கள்.\n"
               "3. உங்கள் brand voice: [voice].\n4. அமைதியான அறையில், phone வாயிலிருந்து 30 செ.மீ.\n5. 30 வினாடிக்குள்.\n"
               "6. ஒவ்வொரு முறையும் ஒரே முடிவு: \"Order செய்ய WhatsApp-ல் message செய்யுங்கள்.\"\n7. AI குரல் அல்லது avatar: உங்கள் சொந்தக் குரல், photo-விலிருந்து மட்டும். Caption-ல் \"AI-ல் செய்தது\" என்று எழுதுங்கள்.",
               "1. हर बार एक जैसे शुरू करें: \"नमस्ते, मैं [shop] से हूँ। आज की टिप...\"\n2. धीरे बोलें, जैसे दुकान में एक ग्राहक से बात कर रही हों।\n"
               "3. अपनी brand voice: [voice]।\n4. शांत कमरे में, फ़ोन मुँह से 30 सेमी दूर।\n5. 30 सेकंड से कम।\n"
               "6. हर बार एक जैसा अंत: \"Order के लिए WhatsApp पर message करें।\"\n7. AI आवाज़ या अवतार: सिर्फ़ अपनी आवाज़ और photo से बनाएँ, और caption में \"AI से बना\" लिखें।")),
            ("prompts", "user", "", L("Avatar prompt pack", "Avatar prompt தொகுப்பு", "अवतार prompt पैक"),
             L("For AI avatar and voice tools. Use only your own photo and voice.", "AI avatar, குரல் tools-க்கு. உங்கள் சொந்த photo, குரல் மட்டும்.", "AI अवतार और आवाज़ tools के लिए। सिर्फ़ अपनी photo और आवाज़।"),
             same("Use these only with your own photo and your own recorded voice.\n\n"
                  "1. Avatar: \"Create a talking avatar from my photo. Natural expression, slight smile, plain warm background, shoulders up. Do not change my face.\"\n\n"
                  "2. Voice: \"Use my recorded voice sample to read this script slowly and warmly: [paste your script].\"\n\n"
                  "3. Scene: \"Show my avatar standing beside a rack of sarees in a bright boutique. Keep the clothes exactly as in my product photo.\"\n\n"
                  "4. Subtitles: \"Add large, clear subtitles in [Tamil / Hindi / English] at the bottom. Check every word before posting.\"\n\n"
                  "Always add \"made with AI\" to the caption.")),
        ],
    ),
    dict(
        number=5, icon="lamp", minutes=60, lesson="offers-that-sell",
        title=L("Festive & Wedding Campaign", "விழா & திருமண Campaign", "त्योहार और शादी कैंपेन"),
        subtitle=L("Diwali, Pongal, wedding season", "தீபாவளி, பொங்கல், திருமணப் பருவம்", "दिवाली, पोंगल, शादी का मौसम"),
        goal=L("Plan and create a full seasonal campaign from start to finish.",
               "ஒரு முழு பருவ campaign-ஐத் தொடக்கம் முதல் முடிவு வரை திட்டமிட்டு உருவாக்குங்கள்.",
               "शुरू से आख़िर तक एक पूरा मौसमी कैंपेन plan करें और बनाएँ।"),
        outcome=L("A festival campaign ready: posts, a poster, a WhatsApp broadcast and a greeting.",
                  "விழா campaign தயார்: posts, poster, WhatsApp broadcast, வாழ்த்து.",
                  "त्योहार कैंपेन तैयार: posts, poster, WhatsApp broadcast और बधाई।"),
        learn=L("Start 2 weeks before the festival. People shop for festivals and weddings early.\n"
                "One hero offer is enough. Price it so you still make money: check it with the Offer-pricing sheet.\n"
                "Plan 3 parts: tease the collection, launch the offer, remind in the last days.",
                "விழாவுக்கு 2 வாரம் முன்பே தொடங்குங்கள். விழா, திருமணத்துக்கு மக்கள் முன்பே வாங்குவார்கள்.\n"
                "ஒரு முக்கிய offer போதும். லாபம் இருக்கும்படி விலை வையுங்கள்: Offer-pricing தாளில் சரிபாருங்கள்.\n"
                "3 பகுதிகள்: collection-ஐ அறிமுகம், offer தொடக்கம், கடைசி நாட்களில் நினைவூட்டல்.",
                "त्योहार से 2 हफ्ते पहले शुरू करें। लोग त्योहार और शादी की खरीदारी जल्दी करते हैं।\n"
                "एक मुख्य ऑफ़र काफ़ी है। कीमत ऐसी रखें कि मुनाफ़ा बचे: Offer-pricing शीट से जाँचें।\n"
                "3 हिस्से: कलेक्शन की झलक, ऑफ़र शुरू, आख़िरी दिनों में याद दिलाना।"),
        steps=[
            ("do", "", "pack", "offer",
             L("Make your festival campaign pack", "உங்கள் விழா campaign pack செய்யுங்கள்", "अपना त्योहार कैंपेन पैक बनाएँ"),
             L("4 posts, a poster, a WhatsApp broadcast and a greeting for the next festival.", "அடுத்த விழாவுக்கு 4 posts, poster, WhatsApp broadcast, வாழ்த்து.", "अगले त्योहार के लिए 4 posts, poster, WhatsApp broadcast और बधाई।"),
             None, None, None),
            ("do", "", "", "",
             L("Check your offer price with the Offer-pricing sheet", "Offer-pricing தாளில் உங்கள் offer விலையைச் சரிபாருங்கள்", "Offer-pricing शीट से अपने ऑफ़र की कीमत जाँचें"),
             L("Make sure the offer still leaves you a profit on every piece.", "ஒவ்வொரு piece-லும் லாபம் இருக்கிறதா என்று உறுதி செய்யுங்கள்.", "पक्का करें कि हर पीस पर मुनाफ़ा बचे।"),
             None, None, L("I have priced my festival offer", "என் விழா offer-க்கு விலை வைத்துவிட்டேன்", "मैंने त्योहार ऑफ़र की कीमत तय कर ली है")),
            ("do", "", "posters", "",
             L("Create 3 festival posters", "3 விழா posters செய்யுங்கள்", "3 त्योहार posters बनाएँ"),
             L("Tease, launch and last days: one poster for each.", "அறிமுகம், தொடக்கம், கடைசி நாட்கள்: ஒவ்வொன்றுக்கும் ஒரு poster.", "झलक, शुरुआत और आख़िरी दिन: हर एक के लिए एक poster।"),
             same("[best]"), None, None),
            ("run", "", "message", "",
             L("Send the broadcast to your customers", "Broadcast-ஐ வாடிக்கையாளர்களுக்கு அனுப்புங்கள்", "Broadcast ग्राहकों को भेजें"),
             L("Add your offer and end date where it says so, then send.", "குறிப்பிட்ட இடத்தில் offer, முடியும் தேதி சேர்த்து அனுப்புங்கள்.", "जहाँ लिखा है वहाँ ऑफ़र और आख़िरी तारीख जोड़ें, फिर भेजें।"),
             None,
             L("Festival collection now at [shop]! New [products] for the season. [your offer] till [end date]. Reply to see the collection, or visit us.",
               "[shop]-ல் விழா collection இப்போது! பருவத்துக்கான புதிய [products]. [உங்கள் offer] [முடியும் தேதி] வரை. Collection பார்க்க reply செய்யுங்கள், அல்லது நேரில் வாருங்கள்.",
               "[shop] पर त्योहार कलेक्शन अब! मौसम के लिए नए [products]। [आपका ऑफ़र] [आख़िरी तारीख] तक। कलेक्शन देखने के लिए reply करें, या आइए।"),
             None),
            ("run", "intermediate", "", "followup",
             L("Follow up with brides who enquired this season", "இந்தப் பருவத்தில் விசாரித்த மணப்பெண்களைத் தொடர்பு கொள்ளுங்கள்", "इस मौसम में पूछने वाली दुल्हनों से follow-up करें"),
             L("Wedding shopping is planned months ahead. A kind message keeps you on their list.", "திருமண ஷாப்பிங் மாதங்களுக்கு முன்பே திட்டமிடப்படும். அன்பான message உங்களை அவர்கள் பட்டியலில் வைக்கும்.", "शादी की खरीदारी महीनों पहले plan होती है। एक अच्छा message आपको उनकी लिस्ट में रखता है।"),
             L("Bridal enquiries for the wedding season", "திருமணப் பருவ bridal விசாரணைகள்", "शादी के मौसम की ब्राइडल पूछताछ"), None, None),
        ],
        assets=[
            ("festivals", "calendar", "", L("Festival calendar", "விழா நாட்காட்டி", "त्योहार कैलेंडर"),
             L("The festivals in the next 12 months. Start each campaign 2 weeks before.", "அடுத்த 12 மாத விழாக்கள். ஒவ்வொரு campaign-ஐயும் 2 வாரம் முன்பே தொடங்குங்கள்.", "अगले 12 महीनों के त्योहार। हर कैंपेन 2 हफ्ते पहले शुरू करें।"),
             None),
            ("doc", "list", "", L("Campaign planner", "Campaign திட்டம்", "कैंपेन प्लानर"),
             L("3 weeks, what to post and send each week.", "3 வாரங்கள், ஒவ்வொரு வாரமும் என்ன post, என்ன அனுப்புவது.", "3 हफ्ते, हर हफ्ते क्या post और क्या भेजें।"),
             L("WEEK 1: TEASE (2 weeks before)\n- Post: a sneak peek of the festival collection\n- Status: \"Something special is coming\"\n- Start taking pre-bookings\n\n"
               "WEEK 2: LAUNCH\n- Post: the collection and your one hero offer, with an end date\n- Broadcast to your customer list\n- Poster on WhatsApp status every day\n\n"
               "WEEK 3: LAST DAYS\n- Post: \"Only 3 days left\" and a happy customer\n- Follow up with everyone who asked\n- On the festival day: send your greeting, no selling",
               "வாரம் 1: அறிமுகம் (2 வாரம் முன்)\n- Post: விழா collection-இன் சிறு காட்சி\n- Status: \"சிறப்பான ஒன்று வருகிறது\"\n- முன்பதிவு எடுக்கத் தொடங்குங்கள்\n\n"
               "வாரம் 2: தொடக்கம்\n- Post: collection, முடியும் தேதியுடன் ஒரு முக்கிய offer\n- வாடிக்கையாளர் பட்டியலுக்கு broadcast\n- தினமும் WhatsApp status-ல் poster\n\n"
               "வாரம் 3: கடைசி நாட்கள்\n- Post: \"இன்னும் 3 நாட்கள் மட்டும்\", மகிழ்ச்சியான வாடிக்கையாளர்\n- கேட்ட அனைவரையும் தொடர்பு கொள்ளுங்கள்\n- விழா அன்று: வாழ்த்து மட்டும், விற்பனை வேண்டாம்",
               "हफ्ता 1: झलक (2 हफ्ते पहले)\n- Post: त्योहार कलेक्शन की झलक\n- Status: \"कुछ खास आ रहा है\"\n- प्री-बुकिंग शुरू करें\n\n"
               "हफ्ता 2: शुरुआत\n- Post: कलेक्शन और आख़िरी तारीख वाला एक मुख्य ऑफ़र\n- ग्राहक लिस्ट को broadcast\n- रोज़ WhatsApp status पर poster\n\n"
               "हफ्ता 3: आख़िरी दिन\n- Post: \"सिर्फ़ 3 दिन बचे\" और एक खुश ग्राहक\n- जिसने भी पूछा, उससे follow-up\n- त्योहार के दिन: सिर्फ़ बधाई, बिक्री नहीं")),
            ("doc", "tag", "", L("Offer-pricing sheet", "Offer-pricing தாள்", "Offer-pricing शीट"),
             L("Check that an offer still leaves you a profit.", "Offer-க்குப் பிறகும் லாபம் இருக்கிறதா என்று பாருங்கள்.", "जाँचें कि ऑफ़र के बाद भी मुनाफ़ा बचे।"),
             L("For each piece, write 3 numbers:\nA. What it cost you (cloth, stitching, transport)\nB. Your normal price\nC. Your offer price\n\n"
               "Profit with the offer = C - A. It must be more than zero, and enough to be worth it.\n\n"
               "Example (sample numbers): cost 600, price 1,000, offer 900. Profit 300 instead of 400.\n\n"
               "Tips:\n- A free gift you already have (a dupatta, a pouch) often costs less than a discount.\n- Put the offer on pieces with a good margin, or on slow stock.\n- Always give an end date.",
               "ஒவ்வொரு piece-க்கும் 3 எண்கள்:\nA. உங்களுக்கு ஆன செலவு (துணி, தையல், போக்குவரத்து)\nB. வழக்கமான விலை\nC. Offer விலை\n\n"
               "Offer-உடன் லாபம் = C - A. இது பூஜ்யத்தை விட அதிகமாகவும், மதிப்புள்ளதாகவும் இருக்க வேண்டும்.\n\n"
               "உதாரணம் (மாதிரி எண்கள்): செலவு 600, விலை 1,000, offer 900. லாபம் 400-க்குப் பதில் 300.\n\n"
               "குறிப்புகள்:\n- உங்களிடம் உள்ள இலவசப் பரிசு (dupatta, pouch) பெரும்பாலும் தள்ளுபடியை விடக் குறைவு.\n- நல்ல லாபம் உள்ள pieces அல்லது விற்காத stock மீது offer.\n- எப்போதும் முடியும் தேதி.",
               "हर पीस के लिए 3 नंबर लिखें:\nA. आपकी लागत (कपड़ा, सिलाई, ढुलाई)\nB. आपकी सामान्य कीमत\nC. ऑफ़र कीमत\n\n"
               "ऑफ़र के साथ मुनाफ़ा = C - A। यह शून्य से ज़्यादा और फ़ायदेमंद होना चाहिए।\n\n"
               "उदाहरण (नमूना नंबर): लागत 600, कीमत 1,000, ऑफ़र 900। मुनाफ़ा 400 की जगह 300।\n\n"
               "टिप्स:\n- पहले से मौजूद मुफ़्त तोहफ़ा (दुपट्टा, पाउच) अक्सर छूट से सस्ता पड़ता है।\n- ऑफ़र अच्छे मुनाफ़े वाले पीस या न बिकने वाले स्टॉक पर रखें।\n- हमेशा आख़िरी तारीख दें।")),
            ("link", "grid", "posters", L("Poster templates", "Poster வார்ப்புருக்கள்", "Poster टेम्पलेट"),
             L("Open Create 3 posters: your words in the right Tamil, Hindi or English font.", "Create 3 posters திறக்கவும்: சரியான தமிழ், இந்தி, ஆங்கில எழுத்துருவில் உங்கள் வார்த்தைகள்.", "Create 3 posters खोलें: सही तमिल, हिन्दी या अंग्रेज़ी font में आपके शब्द।"),
             None),
        ],
    ),
    dict(
        number=6, icon="chat", minutes=45, lesson="whatsapp-sell",
        title=L("WhatsApp Sales System", "WhatsApp விற்பனை முறை", "WhatsApp सेल्स सिस्टम"),
        subtitle=None,
        goal=L("Set up your catalogue, auto-replies, broadcasts and follow-ups.",
               "உங்கள் catalogue, தானியங்கி பதில்கள், broadcasts, follow-ups அமையுங்கள்.",
               "अपना कैटलॉग, ऑटो-रिप्लाई, broadcasts और follow-ups सेट करें।"),
        outcome=L("WhatsApp Business set up with a catalogue, quick replies and a broadcast list.",
                  "Catalogue, quick replies, broadcast list உடன் WhatsApp Business தயார்.",
                  "कैटलॉग, quick replies और broadcast list के साथ WhatsApp Business तैयार।"),
        learn=L("WhatsApp Business is free. It gives you a catalogue, quick replies, a greeting and an away message.\n"
                "Broadcasts reach only people who saved your number. Ask every customer to save it.\n"
                "Reply within an hour. Follow up once after 2 days, and never more than twice.",
                "WhatsApp Business இலவசம். Catalogue, quick replies, வரவேற்பு, away message தரும்.\n"
                "உங்கள் எண்ணைச் சேமித்தவர்களுக்கு மட்டுமே broadcast சேரும். ஒவ்வொரு வாடிக்கையாளரிடமும் சேமிக்கச் சொல்லுங்கள்.\n"
                "ஒரு மணி நேரத்தில் பதில். 2 நாள் கழித்து ஒருமுறை follow-up, இரண்டு முறைக்கு மேல் வேண்டாம்.",
                "WhatsApp Business मुफ़्त है। इसमें कैटलॉग, quick replies, greeting और away message मिलते हैं।\n"
                "Broadcast सिर्फ़ उन्हीं तक पहुँचता है जिन्होंने आपका नंबर सेव किया है। हर ग्राहक से नंबर सेव करने को कहें।\n"
                "एक घंटे में जवाब दें। 2 दिन बाद एक बार follow-up, दो बार से ज़्यादा कभी नहीं।"),
        steps=[
            ("do", "", "", "",
             L("Add 10 pieces to your WhatsApp Business catalogue", "WhatsApp Business catalogue-ல் 10 pieces சேருங்கள்", "WhatsApp Business कैटलॉग में 10 पीस जोड़ें"),
             L("Photo, name, price and a short description. The Catalogue template from week 2 has it ready.", "Photo, பெயர், விலை, சிறு விவரம். வாரம் 2 Catalogue வார்ப்புருவில் தயார்.", "Photo, नाम, कीमत और छोटा विवरण। हफ्ता 2 के कैटलॉग टेम्पलेट में तैयार है।"),
             None, None, L("My catalogue is set up", "என் catalogue அமைக்கப்பட்டுள்ளது", "मेरा कैटलॉग सेट है")),
            ("do", "", "", "replies",
             L("Write your quick replies", "உங்கள் quick replies எழுதுங்கள்", "अपने quick replies लिखें"),
             L("Price, sizes, delivery, address: answer in one tap.", "விலை, sizes, delivery, முகவரி: ஒரே tap-ல் பதில்.", "कीमत, साइज़, डिलीवरी, पता: एक tap में जवाब।"),
             None, None, L("I already use quick replies", "நான் ஏற்கனவே quick replies பயன்படுத்துகிறேன்", "मैं पहले से quick replies इस्तेमाल करती/करता हूँ")),
            ("do", "", "message", "",
             L("Set your greeting message", "உங்கள் வரவேற்பு message அமையுங்கள்", "अपना greeting message सेट करें"),
             L("Settings > Business tools > Greeting message. Paste this.", "Settings > Business tools > Greeting message. இதை ஒட்டுங்கள்.", "Settings > Business tools > Greeting message। यह पेस्ट करें।"),
             None,
             L("Welcome to [shop]! Thank you for your message. Tell us what you are looking for and we will send photos and prices. Please save this number to get our new arrivals.",
               "[shop]-க்கு வரவேற்கிறோம்! Message-க்கு நன்றி. என்ன தேடுகிறீர்கள் என்று சொல்லுங்கள், photos, விலை அனுப்புகிறோம். புதிய வரவுகளைப் பெற இந்த எண்ணைச் சேமியுங்கள்.",
               "[shop] में आपका स्वागत है! Message के लिए धन्यवाद। बताइए क्या ढूँढ रही हैं, हम photos और कीमत भेजेंगे। नए पीस पाने के लिए यह नंबर सेव करें।"),
             None),
            ("run", "", "", "",
             L("Make a broadcast list of your customers", "வாடிக்கையாளர்களின் broadcast list உருவாக்குங்கள்", "ग्राहकों की broadcast list बनाएँ"),
             L("Up to 256 people per list. Keep track in the Customer list tracker.", "ஒரு list-ல் 256 பேர் வரை. Customer list tracker-ல் பதிவு செய்யுங்கள்.", "एक लिस्ट में 256 लोग तक। Customer list tracker में रखें।"),
             None, None, L("I already have a broadcast list", "என்னிடம் ஏற்கனவே broadcast list உள்ளது", "मेरे पास पहले से broadcast list है")),
            ("run", "", "", "followup",
             L("Follow up with 5 people who asked but did not buy", "கேட்டு வாங்காத 5 பேரைத் தொடர்பு கொள்ளுங்கள்", "जिन्होंने पूछा पर खरीदा नहीं, ऐसे 5 लोगों से follow-up करें"),
             L("They are already interested. One kind message brings many back.", "அவர்கள் ஏற்கனவே ஆர்வமாக உள்ளனர். ஒரு அன்பான message பலரைக் கொண்டுவரும்.", "वे पहले से इच्छुक हैं। एक अच्छा message कई को वापस लाता है।"),
             None, None, None),
            ("run", "intermediate", "message", "",
             L("Send one broadcast with a new arrival", "புதிய வரவுடன் ஒரு broadcast அனுப்புங்கள்", "नए पीस के साथ एक broadcast भेजें"),
             L("Send the photo first, then this message.", "முதலில் photo, பிறகு இந்த message.", "पहले photo, फिर यह message।"),
             None,
             L("Just in at [shop]: [best]. Only a few pieces. Reply \"YES\" and we will keep one for you.",
               "[shop]-ல் புதிதாக: [best]. சில pieces மட்டும். \"YES\" என்று reply செய்தால் உங்களுக்கு ஒன்று எடுத்து வைக்கிறோம்.",
               "[shop] पर नया: [best]। कुछ ही पीस। \"YES\" reply करें, हम आपके लिए एक रख देंगे।"),
             None),
        ],
        assets=[
            ("scripts", "chat", "", L("Reply templates", "பதில் வார்ப்புருக்கள்", "जवाब टेम्पलेट"),
             L("Save each one as a quick reply in WhatsApp Business.", "ஒவ்வொன்றையும் WhatsApp Business-ல் quick reply ஆகச் சேமியுங்கள்.", "हर एक को WhatsApp Business में quick reply के रूप में सेव करें।"),
             L("/price  Thank you for asking! The price is ___. It is available in sizes ___. Shall I keep one for you?\n\n"
               "/sizes  We have S, M, L, XL and XXL. Tell us your usual size, or send your measurements and we will help.\n\n"
               "/delivery  We deliver across [city] in 2 days and send by courier to other towns. Charges depend on the place.\n\n"
               "/stitching  Yes, we stitch blouses. Send your measurements or visit us. It takes about ___ days.\n\n"
               "/away  Thank you for your message! We are closed now and will reply first thing in the morning.",
               "/price  கேட்டதற்கு நன்றி! விலை ___. Sizes ___-ல் உள்ளது. உங்களுக்கு ஒன்று எடுத்து வைக்கட்டுமா?\n\n"
               "/sizes  S, M, L, XL, XXL உள்ளன. உங்கள் வழக்கமான size சொல்லுங்கள், அல்லது அளவுகளை அனுப்புங்கள், உதவுகிறோம்.\n\n"
               "/delivery  [city] முழுவதும் 2 நாளில் delivery, மற்ற ஊர்களுக்கு courier. கட்டணம் இடத்தைப் பொறுத்தது.\n\n"
               "/stitching  ஆம், blouse தைக்கிறோம். அளவுகளை அனுப்புங்கள் அல்லது நேரில் வாருங்கள். சுமார் ___ நாட்கள் ஆகும்.\n\n"
               "/away  Message-க்கு நன்றி! இப்போது கடை மூடியுள்ளது, காலையில் முதலில் பதில் சொல்கிறோம்.",
               "/price  पूछने के लिए धन्यवाद! कीमत ___ है। साइज़ ___ में उपलब्ध है। आपके लिए एक रख दूँ?\n\n"
               "/sizes  हमारे पास S, M, L, XL और XXL हैं। अपना आम साइज़ बताइए, या नाप भेजिए, हम मदद करेंगे।\n\n"
               "/delivery  [city] में 2 दिन में डिलीवरी, दूसरे शहरों में कूरियर। चार्ज जगह पर निर्भर है।\n\n"
               "/stitching  हाँ, हम ब्लाउज़ सिलते हैं। नाप भेजें या आइए। लगभग ___ दिन लगते हैं।\n\n"
               "/away  Message के लिए धन्यवाद! अभी दुकान बंद है, सुबह सबसे पहले जवाब देंगे।")),
            ("scripts", "megaphone", "", L("Broadcast message pack", "Broadcast message தொகுப்பு", "Broadcast message पैक"),
             L("4 broadcasts for a month. One a week is enough.", "ஒரு மாதத்துக்கு 4 broadcasts. வாரம் ஒன்று போதும்.", "एक महीने के 4 broadcasts। हफ्ते में एक काफ़ी है।"),
             L("1. New arrival: \"New at [shop]: [best]. Reply to see more photos.\"\n2. Styling tip: \"One saree, two looks. Watch our 20-second video and tell us your favourite.\"\n"
               "3. Offer: \"This weekend only at [shop]: [your offer]. Reply to book yours.\"\n4. Thank you: \"Thank you for shopping with [shop] this month. Your support means everything to us.\"",
               "1. புதிய வரவு: \"[shop]-ல் புதிதாக: [best]. மேலும் photos பார்க்க reply செய்யுங்கள்.\"\n2. Styling tip: \"ஒரு புடவை, இரண்டு look. எங்கள் 20 வினாடி video பார்த்து உங்களுக்குப் பிடித்ததைச் சொல்லுங்கள்.\"\n"
               "3. Offer: \"இந்த வார இறுதி மட்டும் [shop]-ல்: [உங்கள் offer]. Book செய்ய reply செய்யுங்கள்.\"\n4. நன்றி: \"இந்த மாதம் [shop]-ல் வாங்கியதற்கு நன்றி. உங்கள் ஆதரவே எங்கள் பலம்.\"",
               "1. नया पीस: \"[shop] पर नया: [best]। और photos देखने के लिए reply करें।\"\n2. स्टाइलिंग टिप: \"एक साड़ी, दो लुक। हमारा 20 सेकंड का वीडियो देखें और बताएँ कौन-सा पसंद आया।\"\n"
               "3. ऑफ़र: \"सिर्फ़ इस weekend [shop] पर: [आपका ऑफ़र]। बुक करने के लिए reply करें।\"\n4. धन्यवाद: \"इस महीने [shop] से खरीदारी के लिए धन्यवाद। आपका साथ हमारे लिए सब कुछ है।\"")),
            ("tracker", "users", "", L("Customer list tracker", "வாடிக்கையாளர் பட்டியல் tracker", "ग्राहक लिस्ट ट्रैकर"),
             L("Who bought what, and when to message them next.", "யார் என்ன வாங்கினார்கள், அடுத்து எப்போது message.", "किसने क्या खरीदा, और अगला message कब।"),
             L("Name,Phone,Last bought,What they bought,Size,Birthday or anniversary,Saved our number?,Next follow-up\n,,,,,,,\n,,,,,,,\n,,,,,,,",
               "பெயர்,Phone,கடைசியாக வாங்கியது,என்ன வாங்கினார்,Size,பிறந்தநாள் அல்லது திருமண நாள்,எண்ணைச் சேமித்தாரா?,அடுத்த follow-up\n,,,,,,,\n,,,,,,,\n,,,,,,,",
               "नाम,फ़ोन,आख़िरी खरीद,क्या खरीदा,साइज़,जन्मदिन या सालगिरह,नंबर सेव किया?,अगला follow-up\n,,,,,,,\n,,,,,,,\n,,,,,,,")),
        ],
    ),
    dict(
        number=7, icon="heart", minutes=40, lesson="online-presence",
        title=L("Customer Reach-out & Reviews", "வாடிக்கையாளர் தொடர்பு & Reviews", "ग्राहक संपर्क और रिव्यू"),
        subtitle=None,
        goal=L("Win back old customers and collect reviews and referrals.",
               "பழைய வாடிக்கையாளர்களை மீண்டும் கொண்டுவந்து reviews, பரிந்துரைகள் பெறுங்கள்.",
               "पुराने ग्राहकों को वापस लाएँ और रिव्यू व रेफ़रल पाएँ।"),
        outcome=L("20 old customers contacted and 3 Google reviews asked for.",
                  "20 பழைய வாடிக்கையாளர்களைத் தொடர்பு கொண்டு, 3 Google reviews கேட்கப்பட்டன.",
                  "20 पुराने ग्राहकों से संपर्क और 3 Google रिव्यू माँगे गए।"),
        learn=L("Someone who bought once is the easiest person to sell to again.\n"
                "Ask for a review right after a happy moment: a delivery, a compliment, a repeat visit.\n"
                "Reply to every review, good or bad, politely and within 2 days.",
                "ஒருமுறை வாங்கியவருக்கு மீண்டும் விற்பது தான் மிக எளிது.\n"
                "மகிழ்ச்சியான தருணத்துக்குப் பிறகு review கேளுங்கள்: delivery, பாராட்டு, மீண்டும் வருகை.\n"
                "நல்லதோ கெட்டதோ, ஒவ்வொரு review-க்கும் 2 நாளுக்குள் மரியாதையாகப் பதில் சொல்லுங்கள்.",
                "जिसने एक बार खरीदा, उसे दोबारा बेचना सबसे आसान है।\n"
                "खुशी के पल के तुरंत बाद रिव्यू माँगें: डिलीवरी, तारीफ़, दोबारा आना।\n"
                "हर रिव्यू का, अच्छा हो या बुरा, 2 दिन में विनम्रता से जवाब दें।"),
        steps=[
            ("do", "", "", "",
             L("List 20 customers who have not bought in 3 months", "3 மாதமாக வாங்காத 20 வாடிக்கையாளர்களைப் பட்டியலிடுங்கள்", "3 महीने से न खरीदने वाले 20 ग्राहकों की लिस्ट बनाएँ"),
             L("From your bills, WhatsApp chats or the Customer list tracker.", "உங்கள் bills, WhatsApp chats, அல்லது Customer list tracker-இலிருந்து.", "अपने बिल, WhatsApp chats या Customer list tracker से।"),
             None, None, None),
            ("run", "", "message", "",
             L("Send a win-back message to the 20", "அந்த 20 பேருக்கு மீண்டும் அழைக்கும் message அனுப்புங்கள்", "उन 20 को वापस बुलाने वाला message भेजें"),
             L("Personal, not a broadcast: put their name in.", "தனிப்பட்டது, broadcast அல்ல: அவர்கள் பெயரைச் சேருங்கள்.", "निजी, broadcast नहीं: उनका नाम डालें।"),
             None,
             L("Hi [name], it has been a while! We have new [products] at [shop] that we think you will love. Shall I send you a few photos?",
               "வணக்கம் [name], உங்களைப் பார்த்து நாளாகிவிட்டது! [shop]-ல் உங்களுக்குப் பிடிக்கும் புதிய [products] வந்துள்ளன. சில photos அனுப்பட்டுமா?",
               "नमस्ते [name], बहुत दिन हो गए! [shop] पर नए [products] आए हैं जो आपको पसंद आएँगे। कुछ photos भेजूँ?"),
             None),
            ("run", "", "message", "",
             L("Ask 3 happy customers for a Google review", "3 மகிழ்ச்சியான வாடிக்கையாளர்களிடம் Google review கேளுங்கள்", "3 खुश ग्राहकों से Google रिव्यू माँगें"),
             L("Put in their name and your Google review link.", "அவர்கள் பெயரையும் உங்கள் Google review link-ஐயும் சேருங்கள்.", "उनका नाम और अपना Google रिव्यू लिंक डालें।"),
             None,
             L("Hi [name], thank you for shopping with us! If you liked it, could you leave us a short Google review? It helps other people find us: [link]",
               "வணக்கம் [name], எங்களிடம் வாங்கியதற்கு நன்றி! பிடித்திருந்தால், ஒரு சிறிய Google review தர முடியுமா? மற்றவர்கள் எங்களைக் கண்டுபிடிக்க உதவும்: [link]",
               "नमस्ते [name], हमसे खरीदारी के लिए धन्यवाद! अगर पसंद आया हो, तो एक छोटा Google review दे सकते हैं? इससे दूसरों को हमें ढूँढने में मदद मिलती है: [link]"),
             L("I already ask every customer for a review", "நான் ஏற்கனவே ஒவ்வொருவரிடமும் review கேட்கிறேன்", "मैं पहले से हर ग्राहक से रिव्यू माँगती/माँगता हूँ")),
            ("do", "", "", "offer",
             L("Write a loyalty offer for returning customers", "திரும்ப வரும் வாடிக்கையாளர்களுக்கு loyalty offer எழுதுங்கள்", "लौटने वाले ग्राहकों के लिए लॉयल्टी ऑफ़र लिखें"),
             L("Use an idea from the Loyalty offer playbook. You type the offer.", "Loyalty offer playbook-இலிருந்து ஒரு யோசனை. Offer-ஐ நீங்களே type செய்யுங்கள்.", "Loyalty offer playbook से एक आइडिया लें। ऑफ़र आप लिखें।"),
             L("A thank-you offer for returning customers of [shop]", "[shop]-க்குத் திரும்ப வருபவர்களுக்கு நன்றி offer", "[shop] के लौटने वाले ग्राहकों के लिए धन्यवाद ऑफ़र"), None,
             L("I already have a loyalty offer", "என்னிடம் ஏற்கனவே loyalty offer உள்ளது", "मेरे पास पहले से लॉयल्टी ऑफ़र है")),
            ("run", "intermediate", "", "complaint",
             L("Reply to your last 5 Google reviews", "கடைசி 5 Google reviews-க்குப் பதில் சொல்லுங்கள்", "अपने पिछले 5 Google रिव्यू का जवाब दें"),
             L("Thank the happy ones; answer an unhappy one kindly and offer to fix it.", "மகிழ்ந்தவர்களுக்கு நன்றி; வருத்தமானவருக்கு அன்புடன் பதில், சரி செய்ய முன்வாருங்கள்.", "खुश लोगों को धन्यवाद; नाराज़ को प्यार से जवाब दें और ठीक करने की पेशकश करें।"),
             None, None, None),
        ],
        assets=[
            ("scripts", "chat", "", L("Reach-out scripts", "தொடர்பு scripts", "संपर्क स्क्रिप्ट"),
             L("For customers who have gone quiet. Put their name in each one.", "அமைதியாகிவிட்ட வாடிக்கையாளர்களுக்கு. ஒவ்வொன்றிலும் பெயரைச் சேருங்கள்.", "जो ग्राहक चुप हो गए हैं, उनके लिए। हर एक में नाम डालें।"),
             L("1. New stock: \"Hi [name], new [products] just came in. I remembered you liked ___. Shall I send photos?\"\n"
               "2. Occasion: \"Hi [name], wedding season is starting. If you have a function coming up, we can keep a few pieces aside for you.\"\n"
               "3. Thank you: \"Hi [name], thank you for being our customer. As a thank-you, we have a small gift for you on your next visit.\"\n"
               "4. Feedback: \"Hi [name], how is the ___ you bought from us? We would love to hear what you think.\"",
               "1. புதிய stock: \"வணக்கம் [name], புதிய [products] இப்போது வந்தது. உங்களுக்கு ___ பிடிக்கும் என்று நினைவு. Photos அனுப்பட்டுமா?\"\n"
               "2. சந்தர்ப்பம்: \"வணக்கம் [name], திருமணப் பருவம் தொடங்குகிறது. விசேஷம் இருந்தால், உங்களுக்காக சில pieces எடுத்து வைக்கலாம்.\"\n"
               "3. நன்றி: \"வணக்கம் [name], எங்கள் வாடிக்கையாளராக இருப்பதற்கு நன்றி. அடுத்த வருகையில் உங்களுக்கு ஒரு சிறிய பரிசு.\"\n"
               "4. கருத்து: \"வணக்கம் [name], எங்களிடம் வாங்கிய ___ எப்படி இருக்கிறது? உங்கள் கருத்தைக் கேட்க ஆசை.\"",
               "1. नया स्टॉक: \"नमस्ते [name], नए [products] अभी आए हैं। मुझे याद है आपको ___ पसंद था। Photos भेजूँ?\"\n"
               "2. मौका: \"नमस्ते [name], शादी का मौसम शुरू हो रहा है। कोई फ़ंक्शन हो तो हम आपके लिए कुछ पीस रख सकते हैं।\"\n"
               "3. धन्यवाद: \"नमस्ते [name], हमारी ग्राहक होने के लिए धन्यवाद। अगली बार आने पर आपके लिए एक छोटा तोहफ़ा है।\"\n"
               "4. राय: \"नमस्ते [name], हमसे लिया ___ कैसा लग रहा है? आपकी राय सुनना चाहेंगे।\"")),
            ("scripts", "star", "", L("Review request templates", "Review கோரிக்கை வார்ப்புருக்கள்", "रिव्यू अनुरोध टेम्पलेट"),
             L("Short, polite, with your Google review link.", "சிறியது, மரியாதையானது, உங்கள் Google review link உடன்.", "छोटे, विनम्र, आपके Google रिव्यू लिंक के साथ।"),
             L("1. After delivery: \"So happy you liked it, [name]! Could you share a line on Google? [link]\"\n"
               "2. After a compliment: \"Thank you so much! Would you say that on Google too? It really helps us: [link]\"\n"
               "3. In the shop: put a small card at the counter: \"Loved shopping here? Scan to review us on Google.\"\n\n"
               "Find your link: Google Business Profile > Ask for reviews > Share profile.",
               "1. Delivery-க்குப் பிறகு: \"பிடித்ததில் மகிழ்ச்சி, [name]! Google-ல் ஒரு வரி பகிர முடியுமா? [link]\"\n"
               "2. பாராட்டுக்குப் பிறகு: \"மிக்க நன்றி! அதை Google-லும் சொல்வீர்களா? எங்களுக்குப் பெரிய உதவி: [link]\"\n"
               "3. கடையில்: counter-ல் சிறு அட்டை: \"இங்கே வாங்கியது பிடித்ததா? Scan செய்து Google-ல் review தாருங்கள்.\"\n\n"
               "உங்கள் link: Google Business Profile > Ask for reviews > Share profile.",
               "1. डिलीवरी के बाद: \"खुशी है आपको पसंद आया, [name]! Google पर एक लाइन लिख देंगी? [link]\"\n"
               "2. तारीफ़ के बाद: \"बहुत धन्यवाद! यही Google पर भी लिख देंगी? हमें बहुत मदद मिलेगी: [link]\"\n"
               "3. दुकान में: काउंटर पर छोटा कार्ड: \"यहाँ खरीदारी पसंद आई? Scan करके Google पर रिव्यू दें।\"\n\n"
               "अपना लिंक: Google Business Profile > Ask for reviews > Share profile।")),
            ("doc", "heart", "", L("Loyalty offer playbook", "Loyalty offer வழிகாட்டி", "लॉयल्टी ऑफ़र प्लेबुक"),
             L("Simple ways to bring customers back, without big discounts.", "பெரிய தள்ளுபடி இல்லாமல் வாடிக்கையாளர்களைத் திரும்பக் கொண்டுவரும் எளிய வழிகள்.", "बड़ी छूट के बिना ग्राहकों को वापस लाने के आसान तरीके।"),
             L("1. Stamp card: after 5 purchases, a free blouse stitching or a gift.\n2. Birthday gift: a small surprise in their birthday month.\n"
               "3. Bring a friend: both get a small gift on the friend's first purchase.\n4. First look: loyal customers see new arrivals a day before everyone else.\n"
               "5. Thank-you note: a handwritten card in the bag.\n\nPick one, run it for 3 months, then check: did more customers come back?",
               "1. Stamp அட்டை: 5 முறை வாங்கினால் இலவச blouse தையல் அல்லது பரிசு.\n2. பிறந்தநாள் பரிசு: பிறந்த மாதத்தில் சிறு ஆச்சரியம்.\n"
               "3. நண்பரை அழைத்து வாருங்கள்: நண்பரின் முதல் வாங்கலில் இருவருக்கும் சிறு பரிசு.\n4. முதல் பார்வை: விசுவாசமான வாடிக்கையாளர்கள் புதிய வரவை ஒரு நாள் முன்பே பார்க்கலாம்.\n"
               "5. நன்றிக் குறிப்பு: பையில் கையால் எழுதிய அட்டை.\n\nஒன்றைத் தேர்ந்தெடுத்து 3 மாதம் நடத்துங்கள், பிறகு பாருங்கள்: அதிக வாடிக்கையாளர்கள் திரும்ப வந்தார்களா?",
               "1. स्टैम्प कार्ड: 5 खरीद के बाद मुफ़्त ब्लाउज़ सिलाई या तोहफ़ा।\n2. जन्मदिन तोहफ़ा: जन्मदिन के महीने में छोटा सरप्राइज़।\n"
               "3. दोस्त को लाएँ: दोस्त की पहली खरीद पर दोनों को छोटा तोहफ़ा।\n4. पहली झलक: वफ़ादार ग्राहक नए पीस एक दिन पहले देखें।\n"
               "5. धन्यवाद नोट: बैग में हाथ से लिखा कार्ड।\n\nएक चुनें, 3 महीने चलाएँ, फिर देखें: क्या ज़्यादा ग्राहक लौटे?")),
        ],
    ),
    dict(
        number=8, icon="chart", minutes=30, lesson="monthly-plan",
        title=L("Run Your Month + Dashboard", "உங்கள் மாதத்தை நடத்துங்கள் + Dashboard", "अपना महीना चलाएँ + डैशबोर्ड"),
        subtitle=None,
        goal=L("Run a 30-day campaign, read the results and improve every month.",
               "30 நாள் campaign நடத்தி, முடிவுகளைப் படித்து, ஒவ்வொரு மாதமும் மேம்படுத்துங்கள்.",
               "30 दिन का कैंपेन चलाएँ, नतीजे पढ़ें और हर महीने सुधारें।"),
        outcome=L("Your first monthly campaign planned, with numbers to compare next month.",
                  "உங்கள் முதல் மாத campaign திட்டமிடப்பட்டது, அடுத்த மாதம் ஒப்பிட எண்களுடன்.",
                  "आपका पहला मासिक कैंपेन plan हुआ, अगले महीने तुलना के लिए नंबरों के साथ।"),
        learn=L("Pick one goal for the month: more orders, more walk-ins or clearing slow stock.\n"
                "Note 3 numbers every week: how many asked, how many bought, how many came back. It takes 1 minute.\n"
                "At the end of the month keep what worked and drop what did not. Then plan the next month.",
                "மாதத்துக்கு ஒரு இலக்கு: அதிக orders, அதிக வருகை, அல்லது விற்காத stock-ஐ முடிப்பது.\n"
                "ஒவ்வொரு வாரமும் 3 எண்கள்: எத்தனை பேர் கேட்டார்கள், வாங்கினார்கள், திரும்ப வந்தார்கள். 1 நிமிடம் போதும்.\n"
                "மாத இறுதியில் வேலை செய்ததை வைத்து, செய்யாததை விடுங்கள். பிறகு அடுத்த மாதத்தைத் திட்டமிடுங்கள்.",
                "महीने का एक लक्ष्य: ज़्यादा orders, ज़्यादा लोग दुकान पर, या न बिकने वाला स्टॉक निकालना।\n"
                "हर हफ्ते 3 नंबर: कितनों ने पूछा, कितनों ने खरीदा, कितने लौटे। 1 मिनट लगता है।\n"
                "महीने के अंत में जो काम आया वह रखें, जो नहीं आया वह छोड़ें। फिर अगला महीना plan करें।"),
        steps=[
            ("do", "", "campaign", "",
             L("Plan this month's campaign", "இந்த மாத campaign-ஐத் திட்டமிடுங்கள்", "इस महीने का कैंपेन plan करें"),
             L("Pick a goal; Campaign Studio builds your 4-week plan.", "இலக்கைத் தேர்ந்தெடுங்கள்; Campaign Studio 4 வார திட்டம் தரும்.", "लक्ष्य चुनें; Campaign Studio आपका 4 हफ्ते का plan बनाएगा।"),
             None, None, None),
            ("run", "", "numbers", "",
             L("Note this week's numbers", "இந்த வார எண்களைக் குறியுங்கள்", "इस हफ्ते के नंबर लिखें"),
             L("How many asked, bought and came back. They fill your dashboard.", "எத்தனை பேர் கேட்டார்கள், வாங்கினார்கள், திரும்ப வந்தார்கள். உங்கள் dashboard-ஐ நிரப்பும்.", "कितनों ने पूछा, खरीदा और लौटे। इनसे आपका डैशबोर्ड भरता है।"),
             None, None, None),
            ("run", "", "", "",
             L("Mark the posts that brought enquiries", "Enquiries கொண்டுவந்த posts-ஐக் குறியுங்கள்", "जिन posts से पूछताछ आई, उन्हें निशान लगाएँ"),
             L("In My Content Plan, tap \"This worked\" on posts that brought messages or sales.", "My Content Plan-ல், messages அல்லது விற்பனை கொண்டுவந்த posts-ல் \"This worked\" தட்டுங்கள்.", "My Content Plan में, जिन posts से messages या बिक्री आई, उन पर \"This worked\" दबाएँ।"),
             None, None, None),
            ("run", "intermediate", "", "",
             L("Set one number to beat next month", "அடுத்த மாதம் முறியடிக்க ஒரு எண்ணை வையுங்கள்", "अगले महीने के लिए एक नंबर तय करें जिसे पार करना है"),
             L("For example: 20 enquiries a week instead of 12. Write it in your Next-month plan.", "உதாரணம்: வாரம் 12-க்குப் பதில் 20 enquiries. அடுத்த மாத திட்டத்தில் எழுதுங்கள்.", "जैसे: हफ्ते में 12 की जगह 20 पूछताछ। इसे Next-month plan में लिखें।"),
             None, None, None),
        ],
        assets=[
            ("link", "chart", "month", L("Sales & enquiry dashboard", "விற்பனை & enquiry dashboard", "सेल्स और पूछताछ डैशबोर्ड"),
             L("Your numbers this month against last month, and one tip from them.", "இந்த மாதம் vs கடந்த மாதம் உங்கள் எண்கள், அவற்றிலிருந்து ஒரு குறிப்பு.", "इस महीने बनाम पिछले महीने आपके नंबर, और उनसे एक टिप।"),
             None),
            ("tracker", "check", "", L("What-worked tracker", "எது வேலை செய்தது tracker", "क्या काम आया ट्रैकर"),
             L("One row per post or offer. After a month you will see the pattern.", "ஒரு post அல்லது offer-க்கு ஒரு வரி. ஒரு மாதத்தில் முறை தெரியும்.", "हर post या ऑफ़र की एक लाइन। एक महीने में पैटर्न दिखेगा।"),
             L("Week,Post or offer,Where (Instagram / WhatsApp / shop),Enquiries,Sales,Worked? (yes / no),Do again?\n1,,,,,,\n2,,,,,,\n3,,,,,,\n4,,,,,,",
               "வாரம்,Post அல்லது offer,எங்கே (Instagram / WhatsApp / கடை),Enquiries,விற்பனை,வேலை செய்ததா? (ஆம் / இல்லை),மீண்டும் செய்யலாமா?\n1,,,,,,\n2,,,,,,\n3,,,,,,\n4,,,,,,",
               "हफ्ता,Post या ऑफ़र,कहाँ (Instagram / WhatsApp / दुकान),पूछताछ,बिक्री,काम आया? (हाँ / नहीं),फिर करें?\n1,,,,,,\n2,,,,,,\n3,,,,,,\n4,,,,,,")),
            ("doc", "calendar", "", L("Next-month plan", "அடுத்த மாத திட்டம்", "अगले महीने का plan"),
             L("Fill it on the last day of the month.", "மாதத்தின் கடைசி நாளில் நிரப்புங்கள்.", "महीने के आख़िरी दिन भरें।"),
             L("NEXT MONTH AT [shop]\n\nGoal (pick one): more orders / more walk-ins / clear slow stock\nFestival or season in the month: ___\n"
               "Number to beat: ___ enquiries a week (this month: ___)\n\nKEEP doing (what worked): ___\nSTOP doing (what did not): ___\nTRY one new thing: ___\n\n"
               "Then tap \"Plan next month\" in My month.",
               "அடுத்த மாதம் [shop]-ல்\n\nஇலக்கு (ஒன்று): அதிக orders / அதிக வருகை / விற்காத stock\nமாதத்தில் விழா அல்லது பருவம்: ___\n"
               "முறியடிக்க வேண்டிய எண்: வாரம் ___ enquiries (இந்த மாதம்: ___)\n\nதொடர்ந்து செய்ய (வேலை செய்தது): ___\nநிறுத்த (வேலை செய்யாதது): ___\nஒரு புதியதை முயற்சிக்க: ___\n\n"
               "பிறகு My month-ல் \"அடுத்த மாதத்தைத் திட்டமிடு\" தட்டுங்கள்.",
               "[shop] में अगला महीना\n\nलक्ष्य (एक चुनें): ज़्यादा orders / ज़्यादा लोग दुकान पर / न बिकने वाला स्टॉक\nमहीने में त्योहार या मौसम: ___\n"
               "पार करने वाला नंबर: हफ्ते में ___ पूछताछ (इस महीने: ___)\n\nजारी रखें (जो काम आया): ___\nबंद करें (जो नहीं आया): ___\nएक नई चीज़ आज़माएँ: ___\n\n"
               "फिर My month में \"अगला महीना plan करें\" दबाएँ।")),
        ],
    ),
]
