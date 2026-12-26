"use client";

import { useCallback, useSyncExternalStore } from "react";

export type LangCode = "en" | "mr" | "hi";

const LANG_STORAGE_KEY = "khanawal_lang";
const LANG_EVENT = "khanawal:lang-change";

function subscribeLang(onStoreChange: () => void) {
  if (typeof window === "undefined") return () => {};
  const handler = () => onStoreChange();
  window.addEventListener("storage", handler);
  window.addEventListener(LANG_EVENT, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(LANG_EVENT, handler);
  };
}

export function usePersistedLang(initial: LangCode = "en"): [LangCode, (next: LangCode) => void] {
  const lang = useSyncExternalStore(
    subscribeLang,
    () => {
      try {
        const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
        if (saved === "en" || saved === "mr" || saved === "hi") return saved;
      } catch {
        // Ignore storage access errors
      }
      return initial;
    },
    () => initial
  );

  const setLang = useCallback((next: LangCode) => {
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, next);
      window.dispatchEvent(new Event(LANG_EVENT));
    } catch {
      // Ignore storage access errors
    }
  }, []);

  return [lang, setLang];
}

export const TRANSLATIONS: Record<
  LangCode,
  {
    eyebrow: string;
    heroTitleTop: string;
    heroTitleEm: string;
    heroDesc: string;
    allMeals: string;
    veg: string;
    nonVeg: string;
    artNote: string;
    searchPlaceholder: string;
    useLocation: string;
    popularCities: string;
    resultsHeading: string;
    howTitle: string;
    howSub: string;
    step1Title: string;
    step1Desc: string;
    step2Title: string;
    step2Desc: string;
    step3Title: string;
    step3Desc: string;
    listYourKhanawal: string;
    loginCta: string;
    noHotelNotice: string;
    featuredKitchen: string;
    featuredHomelyKitchen: string;
    visitPrefix: string;
    showcaseTitle: string;
    showcaseSub: string;
    showcaseTag: string;
    showcaseCtaFallback: string;
    partnerBadge: string;
    partnerTitle: string;
    partnerSub: string;
    partnerTag: string;
    selectMealType: string;
    heroSlide1L1: string;
    heroSlide1L2: string;
    heroSlide1L3: string;
    heroSlide2L1: string;
    heroSlide2L2: string;
    heroSlide2L3: string;
    partnerSlideL1: string;
    partnerSlideL2: string;
    partnerSlideL3: string;
    vendorSignUp: string;
    vendorLogIn: string;
    adminLogIn: string;
    vendorDashboard: string;
    adminPanel: string;
    contactUs: string;
  }
> = {
  en: {
    eyebrow: "A taste of home, wherever you are",
    heroTitleTop: "Find your kind",
    heroTitleEm: "of homely.",
    heroDesc:
      "Discover local Khaanawals serving fresh, comforting meals. Order ahead for your arrival, or simply drop in and dine.",
    allMeals: "🍽 All meals",
    veg: "🟢 Veg",
    nonVeg: "🔴 Non-Veg",
    artNote: "Freshly made. Just like home. 🍲",
    searchPlaceholder: "Search city, area, or Khaanawal",
    useLocation: "◎ Use my location",
    popularCities: "Popular cities",
    resultsHeading: "Homely food around you",
    howTitle: "Your meal, your way",
    howSub: "Order ahead if you’re in a hurry, or visit whenever you like.",
    step1Title: "Find a local kitchen",
    step1Desc: "Explore real home kitchens and small food spots around your location.",
    step2Title: "Order for your arrival",
    step2Desc: "Choose your meal and expected time. The Khaanawal accepts before you pay.",
    step3Title: "Enjoy it there, fresh",
    step3Desc: "Head to the Khaanawal and sit down to a freshly prepared homely meal.",
    listYourKhanawal: "List your Khaanawal",
    loginCta: "Sign up / Log in",
    noHotelNotice: "Homely Khaanawals only — No Hotels & No Restaurants",
    featuredKitchen: "Featured Kitchen",
    featuredHomelyKitchen: "Featured Homely Kitchen",
    visitPrefix: "Visit",
    showcaseTitle: "Freshly cooked homely thalis, served hot when you arrive",
    showcaseSub:
      "Browse authentic home kitchens & messes near you — verified kitchens, no commercial hotels or restaurants.",
    showcaseTag: "Authentic Maharashtrian Thali",
    showcaseCtaFallback: "Aai’s Kitchen",
    partnerBadge: "List Your Khaanawal · Homely Kitchens",
    partnerTitle: "Bring your home kitchen to nearby daily diners",
    partnerSub:
      "First 6 months only ₹200 (first-time offer, regular ₹1,200) and ₹1,000 for the second 6 months after food safety verification.",
    partnerTag: "Local Kitchen Partner",
    selectMealType: "Select type of meal",
    heroSlide1L1: "Say goodbye to fast food",
    heroSlide1L2: "and hello to family-style dinners,",
    heroSlide1L3: "freshly cooked when you arrive.",
    heroSlide2L1: "Pure homely taste every day",
    heroSlide2L2: "authentic Maharashtrian thalis,",
    heroSlide2L3: "from verified kitchens nearby.",
    partnerSlideL1: "Cook with love at home?",
    partnerSlideL2: "bring your Khaanawal to nearby diners,",
    partnerSlideL3: "join after food safety check.",
    vendorSignUp: "Vendor Sign Up",
    vendorLogIn: "Vendor Log In",
    adminLogIn: "Admin Log In",
    vendorDashboard: "Vendor Dashboard",
    adminPanel: "Admin Panel",
    contactUs: "Contact Us",
  },
  mr: {
    eyebrow: "तुम्ही कुठेही असलात तरी घरची चव",
    heroTitleTop: "शोधा तुमची आवडती",
    heroTitleEm: "घरगुती खानावळ.",
    heroDesc:
      "जवळच्या अस्सल घरगुती खानावळी शोधा. येण्यापूर्वी जेवणाची विनंती पाठवा किंवा थेट जाऊन गरमागरम जेवण घ्या.",
    allMeals: "🍽 सर्व जेवण",
    veg: "🟢 शाकाहारी",
    nonVeg: "🔴 मांसाहारी",
    artNote: "ताजे बनवलेले. अगदी घरसारखे. 🍲",
    searchPlaceholder: "शहर, परिसर किंवा खानावळ शोधा",
    useLocation: "◎ माझे लोकेशन वापरा",
    popularCities: "लोकप्रिय शहरे",
    resultsHeading: "तुमच्या जवळचे घरगुती जेवण",
    howTitle: "तुमचे जेवण, तुमच्या सोयीनुसार",
    howSub: "घाईत असाल तर आगाऊ नोंदणी करा किंवा थेट खानावळीत या.",
    step1Title: "जवळची खानावळ निवडा",
    step1Desc: "तुमच्या परिसरातील खऱ्या घरगुती खानावळी व मेस पहा.",
    step2Title: "आगमनासाठी ऑर्डर द्या",
    step2Desc: "जेवण आणि वेळ निवडा. खानावळीने होकार दिल्यानंतरच पैसे भरा.",
    step3Title: "तिथेच ताज्या जेवणाचा आस्वाद घ्या",
    step3Desc: "खानावळीत पोहोचा आणि घरच्यासारख्या गरमागरम जेवणाचा आनंद घ्या.",
    listYourKhanawal: "तुमची खानावळ जोडा",
    loginCta: "साइन अप / लॉग इन",
    noHotelNotice: "फक्त घरगुती खानावळी — हॉटेल्स आणि रेस्टॉरंट्स नाहीत",
    featuredKitchen: "विशेष खानावळ",
    featuredHomelyKitchen: "विशेष घरगुती खानावळ",
    visitPrefix: "भेट द्या:",
    showcaseTitle: "तुम्ही आल्यावर गरमागरम वाढलेली ताजी घरगुती थाळी",
    showcaseSub:
      "तुमच्या जवळच्या अस्सल घरगुती खानावळी व मेस पहा — फक्त घरगुती स्वयंपाकघर, व्यावसायिक हॉटेल्स नाहीत.",
    showcaseTag: "अस्सल महाराष्ट्रीयन थाळी",
    showcaseCtaFallback: "आईची खानावळ",
    partnerBadge: "तुमची खानावळ जोडा · घरगुती स्वयंपाकघरे",
    partnerTitle: "तुमच्या घरगुती स्वयंपाकघराला जवळच्या ग्राहकांपर्यंत पोहोचवा",
    partnerSub:
      "अन्न सुरक्षा पडताळणीनंतर पहिल्यांदा नोंदणीवर पहिले ६ महिने फक्त ₹200 (नियमित ₹1,200) आणि दुसरे ६ महिने ₹1,000.",
    partnerTag: "स्थानिक खानावळ भागीदार",
    selectMealType: "जेवणाचा प्रकार निवडा",
    heroSlide1L1: "फास्ट फूडला म्हणा बाय-बाय",
    heroSlide1L2: "आणि घरगुती जेवणाचा घ्या आस्वाद,",
    heroSlide1L3: "तुम्ही आल्यावर गरमागरम वाढलेले.",
    heroSlide2L1: "दररोज शुद्ध घरगुती चव",
    heroSlide2L2: "ताजी अस्सल महाराष्ट्रीयन थाळी,",
    heroSlide2L3: "तुमच्या जवळच्या खात्रीशीर खानावळीतून.",
    partnerSlideL1: "घरी प्रेमाने स्वयंपाक करता?",
    partnerSlideL2: "तुमची खानावळ जवळच्या ग्राहकांपर्यंत न्या,",
    partnerSlideL3: "अन्न सुरक्षा पडताळणीनंतर सहभागी व्हा.",
    vendorSignUp: "खानावळ नोंदणी (Sign Up)",
    vendorLogIn: "खानावळ लॉग इन",
    adminLogIn: "प्रशासक लॉग इन",
    vendorDashboard: "खानावळ डॅशबोर्ड",
    adminPanel: "प्रशासक पॅनेल",
    contactUs: "संपर्क करा",
  },
  hi: {
    eyebrow: "जहां भी रहें, घर जैसा स्वाद",
    heroTitleTop: "खोजें अपना",
    heroTitleEm: "घर जैसा खाना।",
    heroDesc:
      "आस-पास की स्थानीय खानावळ खोजें जहाँ ताज़ा और सुकून भरा खाना मिलता है। पहुँचने से पहले ऑर्डर भेजें या सीधे जाकर खाएं।",
    allMeals: "🍽 सभी भोजन",
    veg: "🟢 शाकाहारी",
    nonVeg: "🔴 मांसाहारी",
    artNote: "ताज़ा बना हुआ। बिल्कुल घर जैसा। 🍲",
    searchPlaceholder: "शहर, इलाका या खानावळ खोजें",
    useLocation: "◎ मेरी लोकेशन चुनें",
    popularCities: "लोकप्रिय शहर",
    resultsHeading: "आपके आस-पास घर जैसा खाना",
    howTitle: "आपका भोजन, आपके तरीके से",
    howSub: "जल्दी में हों तो पहले से अनुरोध भेजें, या सीधे आकर डाइन-इन करें।",
    step1Title: "स्थानीय खानावळ खोजें",
    step1Desc: "अपने आस-पास की असली होम-स्टाइल खानावळ और मेस देखें।",
    step2Title: "आगमन के लिए ऑर्डर करें",
    step2Desc: "खाना और समय चुनें। खानावळ की स्वीकृति के बाद ही भुगतान करें।",
    step3Title: "वहीं बैठकर ताज़ा खाएं",
    step3Desc: "खानावळ पहुँचें और गरमागरम घर जैसे भोजन का आनंद लें।",
    listYourKhanawal: "अपनी खानावळ जोड़ें",
    loginCta: "साइन अप / लॉग इन",
    noHotelNotice: "केवल घरेलू खानावळ — कोई होटल या रेस्तरां नहीं",
    featuredKitchen: "प्रमुख खानावळ",
    featuredHomelyKitchen: "प्रमुख घरगुती खानावळ",
    visitPrefix: "देखें:",
    showcaseTitle: "आपके पहुँचते ही गरमागरम परोसी जाने वाली ताज़ी घरेलू थाली",
    showcaseSub:
      "अपने आस-पास के असली होम किचन और मेस देखें — सत्यापित रसोई, कोई कमर्शियल होटल या रेस्तरां नहीं।",
    showcaseTag: "असली महाराष्ट्रीयन थाली",
    showcaseCtaFallback: "आई की रसोई",
    partnerBadge: "अपनी खानावळ जोड़ें · घरेलू रसोई",
    partnerTitle: "अपनी घरेलू रसोई को आस-पास के रोज़ाना खाने वालों तक पहुँचाएं",
    partnerSub:
      "फूड सेफ्टी वेरिफिकेशन के बाद पहली बार पंजीकरण पर पहले 6 महीने सिर्फ ₹200 (नियमित ₹1,200) और दूसरे 6 महीने ₹1,000।",
    partnerTag: "स्थानीय रसोई भागीदार",
    selectMealType: "भोजन का प्रकार चुनें",
    heroSlide1L1: "फास्ट फूड को कहें अलविदा",
    heroSlide1L2: "और परिवार जैसे घर के खाने से जुड़ें,",
    heroSlide1L3: "आपके पहुँचते ही ताज़ा परोसा गया।",
    heroSlide2L1: "हर दिन शुद्ध घरेलू स्वाद",
    heroSlide2L2: "असली महाराष्ट्रीयन थाली और मेस,",
    heroSlide2L3: "केवल सत्यापित स्थानीय रसोई से।",
    partnerSlideL1: "घर पर प्यार से खाना बनाते हैं?",
    partnerSlideL2: "अपनी खानावळ पास के लोगों तक पहुँचाएं,",
    partnerSlideL3: "फूड सेफ्टी जांच के बाद जुड़ें।",
    vendorSignUp: "खानावळ रजिस्टर (Sign Up)",
    vendorLogIn: "खानावळ लॉग इन",
    adminLogIn: "एडमिन लॉग इन",
    vendorDashboard: "खानावळ डैशबोर्ड",
    adminPanel: "एडमिन पैनल",
    contactUs: "संपर्क करें",
  },
};
