import { LangCode } from "./i18n";

export function localizeKindLabel(kind: string, lang: LangCode, fallbackLabel?: string): string {
  if (lang === "en") {
    if (fallbackLabel) return fallbackLabel;
    return kind === "nonveg" ? "Non-Veg" : kind === "both" ? "Veg & Non-Veg" : "Pure Veg";
  }
  if (lang === "mr") {
    if (kind === "nonveg") return "मांसाहारी";
    if (kind === "both") return "शाकाहारी आणि मांसाहारी";
    return "शुद्ध शाकाहारी";
  }
  if (kind === "nonveg") return "मांसाहारी";
  if (kind === "both") return "शाकाहारी और मांसाहारी";
  return "शुद्ध शाकाहारी";
}

export const HOME_EXTRA_I18N: Record<
  LangCode,
  {
    radiusShort: string;
    searchRadiusPrefix: string;
    activeAreaPrefix: string;
    reset: string;
    showingNearPrefix: string;
    within: string;
    kmUnit: string;
    minUnit: string;
    recommended: string;
    nearestFirst: string;
    topRated: string;
    loadingKitchens: string;
    khanawalsNearby: string;
    liveVerified: string;
    viewMenu: string;
    mapBtn: string;
    mixKitchenPick: string;
    try8Km: string;
    resetToCityPrefix: string;
    suggestedMixAreas: string;
    noFilterMatches: string;
    liveGpsTracking: string;
  }
> = {
  en: {
    radiusShort: "Radius:",
    searchRadiusPrefix: "Search radius in",
    activeAreaPrefix: "Active area:",
    reset: "Reset",
    showingNearPrefix: "Showing Khaanawals near",
    within: "within",
    kmUnit: "km",
    minUnit: "min",
    recommended: "Recommended",
    nearestFirst: "Nearest first",
    topRated: "Top rated",
    loadingKitchens: "Loading kitchens...",
    khanawalsNearby: "Khaanawals nearby",
    liveVerified: "Live Verified",
    viewMenu: "View menu",
    mapBtn: "Map",
    mixKitchenPick: "Mix Kitchen Pick",
    try8Km: "Try 8 km",
    resetToCityPrefix: "Reset to",
    suggestedMixAreas: "Suggested Veg & Non-Veg Mix Areas:",
    noFilterMatches: "No kitchens found matching your filters. Try clearing search or switching meal type.",
    liveGpsTracking: "Live GPS tracking",
  },
  mr: {
    radiusShort: "अंतर:",
    searchRadiusPrefix: "शोध अंतर:",
    activeAreaPrefix: "सक्रिय परिसर:",
    reset: "रीसेट करा",
    showingNearPrefix: "जवळच्या खानावळी:",
    within: "परिसरात",
    kmUnit: "किमी",
    minUnit: "मिनिटे",
    recommended: "शिफारस केलेले",
    nearestFirst: "सर्वात जवळचे प्रथम",
    topRated: "सर्वोत्तम रेटिंग",
    loadingKitchens: "खानावळी लोड होत आहेत...",
    khanawalsNearby: "जवळच्या खानावळी",
    liveVerified: "पडताळलेले",
    viewMenu: "मेनू पहा",
    mapBtn: "नकाशा",
    mixKitchenPick: "मिक्स किचन निवड",
    try8Km: "8 किमी पहा",
    resetToCityPrefix: "परत जा:",
    suggestedMixAreas: "शाकाहारी आणि मांसाहारी मिक्स परिसर:",
    noFilterMatches: "या फिल्टरनुसार कोणतीही खानावळ सापडली नाही. शोध साफ करा किंवा जेवणाचा प्रकार बदला.",
    liveGpsTracking: "लाइव्ह GPS ट्रॅकिंग",
  },
  hi: {
    radiusShort: "दूरी:",
    searchRadiusPrefix: "खोज दायरा:",
    activeAreaPrefix: "सक्रिय क्षेत्र:",
    reset: "रीसेट करें",
    showingNearPrefix: "आस-पास की खानावळ:",
    within: "के भीतर",
    kmUnit: "किमी",
    minUnit: "मिनट",
    recommended: "सुझावित",
    nearestFirst: "सबसे नज़दीक पहले",
    topRated: "टॉप रेटेड",
    loadingKitchens: "खानावळ लोड हो रही हैं...",
    khanawalsNearby: "खानावळ आस-पास",
    liveVerified: "सत्यापित",
    viewMenu: "मेनू देखें",
    mapBtn: "मैप",
    mixKitchenPick: "मिक्स किचन पसंद",
    try8Km: "8 किमी देखें",
    resetToCityPrefix: "रीसेट करें:",
    suggestedMixAreas: "शाकाहारी और मांसाहारी मिक्स क्षेत्र:",
    noFilterMatches: "आपके फ़िल्टर से कोई खानावळ नहीं मिली। खोज साफ़ करें या भोजन प्रकार बदलें।",
    liveGpsTracking: "लाइव GPS ट्रैकिंग",
  },
};

export const DETAIL_I18N: Record<
  LangCode,
  {
    backToNearby: string;
    loadingProfile: string;
    notFound: string;
    notFoundSub: string;
    browseNearby: string;
    kmAway: string;
    minUnit: string;
    reviewsWord: string;
    dineInOnly: string;
    servingHours: string;
    typicalPrice: string;
    todaysSpecial: string;
    callForAdvance: string;
    directVisitDirections: string;
    todaysMenu: string;
    todaysMenuSub: string;
    addBtn: string;
    dinerFeedbackTitle: string;
    veryGood: string;
    good: string;
    bad: string;
    cancel: string;
    shareEmojiFeedback: string;
    howWasMeal: string;
    reviewPlaceholder: string;
    reviewTagsPlaceholder: string;
    reviewVideoPlaceholder: string;
    posting: string;
    submitFeedback: string;
    rateLabel: string;
    ratingWords: string[];
    slideOrTapStars: string;
    selectRatingPrompt: string;
    yourNamePlaceholder: string;
    reviewPostedToast: string;
    noReviewsYet: string;
    verifiedDineIn: string;
    optionalAdvanceRequest: string;
    orderForArrival: string;
    advanceNotice: string;
    whenArrive: string;
    arrivalOptions: string[];
    customizationLabel: string;
    customizationPlaceholder: string;
    noDishesSelected: string;
    estimatedTotal: string;
    sendingRequest: string;
    requestOrderNoCharge: string;
    loginAndRequest: string;
    directVisitNote: string;
  }
> = {
  en: {
    backToNearby: "← Back to nearby Khaanawals",
    loadingProfile: "Loading Khaanawal profile...",
    notFound: "Khaanawal not found",
    notFoundSub: "This kitchen may not be active.",
    browseNearby: "Browse nearby kitchens",
    kmAway: "km away",
    minUnit: "min",
    reviewsWord: "reviews",
    dineInOnly: "Dine-In Only",
    servingHours: "Serving Hours:",
    typicalPrice: "Typical Price:",
    todaysSpecial: "Today’s Special:",
    callForAdvance: "Call for advance order",
    directVisitDirections: "Direct visit · Directions ↗",
    todaysMenu: "Today’s menu",
    todaysMenuSub: "Freshly prepared in small batches · Dine in at the Khaanawal",
    addBtn: "Add +",
    dinerFeedbackTitle: "Honest Review",
    veryGood: "🤩 Very Good",
    good: "🙂 Good",
    bad: "😞 Bad",
    cancel: "Cancel",
    shareEmojiFeedback: "+ Write Honest Review (1–5 ★)",
    howWasMeal: "How was your meal? Choose 1 to 5 stars & share an honest review",
    reviewPlaceholder: "Write an honest review about food taste, hygiene & homely comfort...",
    reviewTagsPlaceholder: "Tags (e.g. Homely, Hygienic, Fresh)",
    reviewVideoPlaceholder: "Optional YouTube or video URL (.mp4)",
    posting: "Posting...",
    submitFeedback: "Submit Honest Review",
    rateLabel: "Your Rating (1 to 5 Stars)",
    ratingWords: ["1 · Poor", "2 · Fair", "3 · Good", "4 · Very Good", "5 · Excellent"],
    slideOrTapStars: "Slide or tap 1–5★",
    selectRatingPrompt: "Please select 1 to 5 stars on the bar first.",
    yourNamePlaceholder: "Your name (optional)",
    reviewPostedToast: "Thank you! Your honest review is now live on this kitchen's review section.",
    noReviewsYet: "No reviews yet. Be the first diner to rate 1–5★ and share an honest review!",
    verifiedDineIn: "Verified Dine-In",
    optionalAdvanceRequest: "Optional Advance Request",
    orderForArrival: "Order for your arrival",
    advanceNotice:
      "🍲 Choose your meal and expected arrival time. The Khaanawal accepts first; you pay only after vendor acceptance.",
    whenArrive: "When do you expect to arrive?",
    arrivalOptions: [
      "In 30 minutes",
      "In 45 minutes",
      "In 1 hour",
      "Choose a time with vendor",
    ],
    customizationLabel: "Customization note (optional)",
    customizationPlaceholder: "e.g. Less oil, extra bhakri",
    noDishesSelected: "No dishes selected yet. Add items from Today’s menu.",
    estimatedTotal: "Estimated total",
    sendingRequest: "Sending request...",
    requestOrderNoCharge: "Request order (No charge yet) →",
    loginAndRequest: "Log in & Request order →",
    directVisitNote:
      "Or visit directly without ordering ahead — all meals are served at the Khaanawal.",
  },
  mr: {
    backToNearby: "← जवळच्या खानावळींकडे परत जा",
    loadingProfile: "खानावळ माहिती लोड होत आहे...",
    notFound: "खानावळ सापडली नाही",
    notFoundSub: "ही खानावळ सध्या सक्रिय नसू शकते.",
    browseNearby: "जवळच्या खानावळी पहा",
    kmAway: "किमी दूर",
    minUnit: "मिनिटे",
    reviewsWord: "प्रतिक्रिया",
    dineInOnly: "फक्त डायन-इन",
    servingHours: "जेवणाची वेळ:",
    typicalPrice: "अंदाजे दर:",
    todaysSpecial: "आजचे खास:",
    callForAdvance: "आगाऊ ऑर्डरसाठी कॉल करा",
    directVisitDirections: "थेट भेट · दिशा पहा ↗",
    todaysMenu: "आजचा मेनू",
    todaysMenuSub: "लहान बॅचमध्ये ताजे बनवलेले · खानावळीत बसून जेवण",
    addBtn: "जोडा +",
    dinerFeedbackTitle: "प्रामाणिक रिव्ह्यू",
    veryGood: "🤩 खूप छान",
    good: "🙂 चांगले",
    bad: "😞 वाईट",
    cancel: "रद्द करा",
    shareEmojiFeedback: "+ प्रामाणिक रिव्ह्यू लिहा (१–५ ★)",
    howWasMeal: "जेवण कसे होते? १ ते ५ स्टार रेटिंग निवडा आणि प्रामाणिक अभिप्राय लिहा",
    reviewPlaceholder: "जेवणाची चव, स्वच्छता व घरगुतीपणाबद्दल तुमचा प्रामाणिक अभिप्राय लिहा...",
    reviewTagsPlaceholder: "टॅग्स (उदा. घरगुती, स्वच्छ, ताजे)",
    reviewVideoPlaceholder: "पर्यायी YouTube किंवा व्हिडिओ URL (.mp4)",
    posting: "सबमिट होत आहे...",
    submitFeedback: "प्रामाणिक रिव्ह्यू पाठवा",
    rateLabel: "तुमचे रेटिंग (१ ते ५ स्टार)",
    ratingWords: ["१ · खराब", "२ · ठीक", "३ · चांगले", "४ · खूप छान", "५ · उत्कृष्ट"],
    slideOrTapStars: "स्लाइड करा किंवा १–५★ निवडा",
    selectRatingPrompt: "कृपया आधी १ ते ५ स्टार रेटिंग निवडा.",
    yourNamePlaceholder: "तुमचे नाव (पर्यायी)",
    reviewPostedToast: "धन्यवाद! तुमचा प्रामाणिक रिव्ह्यू या खानावळीच्या रिव्ह्यू विभागात प्रसिद्ध झाला आहे.",
    noReviewsYet: "अद्याप कोणताही रिव्ह्यू नाही. १–५★ रेटिंग देणारे पहिले ग्राहक बना!",
    verifiedDineIn: "सत्यापित ग्राहक",
    optionalAdvanceRequest: "पर्यायी आगाऊ विनंती",
    orderForArrival: "आगमनासाठी जेवण ऑर्डर करा",
    advanceNotice:
      "🍲 तुमचे जेवण आणि पोहोचण्याची वेळ निवडा. खानावळीने होकार दिल्यानंतरच पैसे भरा.",
    whenArrive: "तुम्ही केव्हा पोहोचणार आहात?",
    arrivalOptions: [
      "३० मिनिटांत",
      "४५ मिनिटांत",
      "१ तासात",
      "खानावळीसोबत वेळ ठरवा",
    ],
    customizationLabel: "विशेष सूचना (पर्यायी)",
    customizationPlaceholder: "उदा. कमी तेल, जादा भाकरी",
    noDishesSelected: "अद्याप कोणतेही पदार्थ निवडलेले नाहीत. आजच्या मेनूमधून जोडा.",
    estimatedTotal: "अंदाजे एकूण रक्कम",
    sendingRequest: "विनंती पाठवत आहे...",
    requestOrderNoCharge: "ऑर्डर विनंती पाठवा (आत्ता पैसे नाहीत) →",
    loginAndRequest: "लॉग इन करा आणि ऑर्डर विनंती पाठवा →",
    directVisitNote:
      "किंवा आगाऊ ऑर्डरशिवाय थेट या — सर्व जेवण खानावळीत गरमागरम वाढले जाते.",
  },
  hi: {
    backToNearby: "← आस-पास की खानावळ पर वापस जाएं",
    loadingProfile: "खानावळ की जानकारी लोड हो रही है...",
    notFound: "खानावळ नहीं मिली",
    notFoundSub: "यह खानावळ अभी सक्रिय नहीं हो सकती है।",
    browseNearby: "आस-पास की खानावळ देखें",
    kmAway: "किमी दूर",
    minUnit: "मिनट",
    reviewsWord: "समीक्षाएं",
    dineInOnly: "केवल डाइन-इन",
    servingHours: "परोसने का समय:",
    typicalPrice: "अनुमानित कीमत:",
    todaysSpecial: "आज का स्पेशल:",
    callForAdvance: "एडवांस ऑर्डर के लिए कॉल करें",
    directVisitDirections: "सीधे जाएं · रास्ता देखें ↗",
    todaysMenu: "आज का मेनू",
    todaysMenuSub: "छोटे बैच में ताज़ा बना हुआ · खानावळ में बैठकर भोजन",
    addBtn: "जोड़ें +",
    dinerFeedbackTitle: "ईमानदार समीक्षा",
    veryGood: "🤩 बहुत बढ़िया",
    good: "🙂 अच्छा",
    bad: "😞 खराब",
    cancel: "रद्द करें",
    shareEmojiFeedback: "+ ईमानदार रिव्यू लिखें (1–5 ★)",
    howWasMeal: "आपका भोजन कैसा रहा? 1 से 5 स्टार चुनें और अपनी ईमानदार समीक्षा लिखें",
    reviewPlaceholder: "भोजन के स्वाद, स्वच्छता और घरेलू अनुभव पर ईमानदार समीक्षा लिखें...",
    reviewTagsPlaceholder: "टैग्स (जैसे: घरेलू, स्वच्छ, ताज़ा)",
    reviewVideoPlaceholder: "वैकल्पिक YouTube या वीडियो URL (.mp4)",
    posting: "पोस्ट हो रहा है...",
    submitFeedback: "ईमानदार समीक्षा भेजें",
    rateLabel: "आपकी रेटिंग (1 से 5 स्टार)",
    ratingWords: ["1 · खराब", "2 · ठीक", "3 · अच्छा", "4 · बहुत बढ़िया", "5 · शानदार"],
    slideOrTapStars: "स्लाइड करें या 1–5★ चुनें",
    selectRatingPrompt: "कृपया पहले 1 से 5 स्टार चुनें।",
    yourNamePlaceholder: "आपका नाम (वैकल्पिक)",
    reviewPostedToast: "धन्यवाद! आपकी ईमानदार समीक्षा अब इस रसोई के रिव्यू सेक्शन में दिख रही है।",
    noReviewsYet: "अभी तक कोई समीक्षा नहीं। 1–5★ रेटिंग देने वाले पहले ग्राहक बनें!",
    verifiedDineIn: "सत्यापित डाइन-इन",
    optionalAdvanceRequest: "वैकल्पिक एडवांस अनुरोध",
    orderForArrival: "आगमन के लिए ऑर्डर करें",
    advanceNotice:
      "🍲 अपना भोजन और पहुंचने का समय चुनें। खानावळ के स्वीकार करने के बाद ही भुगतान करें।",
    whenArrive: "आप कब पहुंचने की उम्मीद करते हैं?",
    arrivalOptions: [
      "30 मिनट में",
      "45 मिनट में",
      "1 घंटे में",
      "खानावळ के साथ समय तय करें",
    ],
    customizationLabel: "कस्टमाइज़ेशन नोट (वैकल्पिक)",
    customizationPlaceholder: "जैसे: कम तेल, एक्स्ट्रा भाकरी",
    noDishesSelected: "अभी कोई डिश नहीं चुनी गई। आज के मेनू से आइटम जोड़ें।",
    estimatedTotal: "अनुमानित कुल",
    sendingRequest: "अनुरोध भेजा जा रहा है...",
    requestOrderNoCharge: "ऑर्डर अनुरोध भेजें (अभी कोई शुल्क नहीं) →",
    loginAndRequest: "लॉग इन करें और ऑर्डर भेजें →",
    directVisitNote:
      "या बिना पहले ऑर्डर किए सीधे आएं — सभी भोजन खानावळ में परोसे जाते हैं।",
  },
};
