"use client";

import { useState } from "react";
import ShiftHoursEditor from "@/components/ShiftHoursEditor";
import VendorKycAndTierFields, {
  VendorKycTierValues,
} from "@/components/VendorKycAndTierFields";
import VendorMapPicker from "@/components/VendorMapPicker";
import { apiFetch } from "@/lib/api";
import { showToast } from "@/components/Toaster";
import { LangCode } from "@/lib/i18n";
import { compressImageToDataUrl } from "@/lib/imageUpload";
import { getYouTubeThumbnailUrl, isVideoMediaUrl } from "@/lib/media";
import { openRazorpayCheckout } from "@/lib/razorpay";
import { Khanawal } from "@/lib/types";
import { useCities } from "@/lib/useCities";

interface DraftDish {
  name: string;
  price: string;
  category: string;
  imageUrl: string;
  isSpecial: boolean;
}

interface VendorOnboardingGateProps {
  shop: Khanawal;
  lang: LangCode;
  onSubmitted: () => Promise<void>;
  onPayFeeApproved?: (requestedPlan?: "FIRST_6M" | "SECOND_6M", promoCode?: string) => Promise<void>;
}

const PROMO_COPY: Record<
  LangCode,
  {
    title: string;
    subtitle: string;
    placeholder: string;
    applyBtn: string;
    applyingBtn: string;
    removeBtn: string;
    appliedMsg: (code: string) => string;
    freeSubmitBtn: string;
    freeUnlockBtn: string;
  }
> = {
  en: {
    title: "Have an Admin Promo Code?",
    subtitle: "If Admin shared a special promo code with you, apply it here to get the First 6 Months plan FREE (₹0 instead of ₹200).",
    placeholder: "Enter promo code (e.g. KHW-XXXX-XXXX)",
    applyBtn: "Apply Code",
    applyingBtn: "Checking...",
    removeBtn: "Remove",
    appliedMsg: (code) => `Promo ${code} applied — First 6 Months Plan is FREE (₹0)!`,
    freeSubmitBtn: "Apply Promo & Submit Free (₹0) for Verification →",
    freeUnlockBtn: "Apply Promo & Unlock Dashboard Free (₹0) →",
  },
  mr: {
    title: "अ‍ॅडमिन प्रोमो कोड आहे का?",
    subtitle: "अ‍ॅडमिनने दिलेला विशेष प्रोमो कोड येथे टाकल्यास पहिले ६ महिने प्लॅन पूर्णपणे मोफत (₹0, ₹200 ऐवजी) मिळेल.",
    placeholder: "प्रोमो कोड टाका (उदा. KHW-XXXX-XXXX)",
    applyBtn: "कोड लावा",
    applyingBtn: "तपासत आहे...",
    removeBtn: "काढा",
    appliedMsg: (code) => `प्रोमो ${code} लागू — पहिले ६ महिने प्लॅन मोफत (₹0)!`,
    freeSubmitBtn: "प्रोमो लागू करा व मोफत (₹0) पडताळणीसाठी सबमिट करा →",
    freeUnlockBtn: "प्रोमो लागू करा व डॅशबोर्ड मोफत (₹0) उघडा →",
  },
  hi: {
    title: "क्या आपके पास एडमिन प्रोमो कोड है?",
    subtitle: "यदि एडमिन ने आपको विशेष प्रोमो कोड दिया है, तो यहाँ लागू करें और पहले 6 महीने का प्लान मुफ़्त (₹200 के बजाय ₹0) पाएं।",
    placeholder: "प्रोमो कोड दर्ज करें (जैसे KHW-XXXX-XXXX)",
    applyBtn: "कोड लागू करें",
    applyingBtn: "जाँच हो रही है...",
    removeBtn: "हटाएं",
    appliedMsg: (code) => `प्रोमो ${code} लागू — पहले 6 महीने का प्लान मुफ़्त (₹0)!`,
    freeSubmitBtn: "प्रोमो लागू करें और मुफ़्त (₹0) सत्यापन के लिए सबमिट करें →",
    freeUnlockBtn: "प्रोमो लागू करें और डैशबोर्ड मुफ़्त (₹0) खोलें →",
  },
};

const ONBOARD_I18N: Record<
  LangCode,
  {
    stepEyebrow: string;
    chooseModeTitle: string;
    chooseModeSub: string;
    firstPlanBadge: string;
    firstPlanTitle: string;
    firstPlanPrice: string;
    standardPrice: string;
    firstPlanOfferNote: string;
    firstPlanDesc: string;
    firstPlanBullets: string[];
    secondPlanBadge: string;
    secondPlanTitle: string;
    secondPlanPrice: string;
    secondPlanDesc: string;
    secondPlanBullets: string[];
    selectedLabel: string;
    step2ShopProfile: string;
    step3MediaGallery: string;
    step4MapCoords: string;
    step5MenuDishes: string;
    shopNameLabel: string;
    phoneLabel: string;
    cityLabel: string;
    areaLabel: string;
    addressLabel: string;
    mealTypeLabel: string;
    pureVeg: string;
    nonVeg: string;
    vegNonVeg: string;
    highlightTagLabel: string;
    priceRangeLabel: string;
    distanceKmLabel: string;
    travelTimeMinLabel: string;
    aboutLabel: string;
    allowCallLabel: string;
    coverPhotoLabel: string;
    coverPhotoRequiredErr: string;
    uploadCoverBtn: string;
    pasteCoverPlaceholder: string;
    coverPreviewAlt: string;
    noCoverYet: string;
    galleryLabel: string;
    uploadGalleryBtn: string;
    pasteGalleryPlaceholder: string;
    addUrlBtn: string;
    makeCoverBtn: string;
    googleMapsUrlLabel: string;
    useGpsBtn: string;
    latLabel: string;
    lngLabel: string;
    mapHint: string;
    dishPhotoLabel: string;
    uploadDishImgBtn: string;
    pasteDishImgPlaceholder: string;
    dishNameLabel: string;
    dishNamePlaceholder: string;
    dishPriceLabel: string;
    dishCategoryLabel: string;
    markSpecialLabel: string;
    addAnotherDishBtn: string;
    addedDishesTitle: string;
    dishRequiredErr: string;
    todaysSpecialPreviewLabel: string;
    todaysSpecialCustomPlaceholder: string;
    submitFirstPlanBtn: string;
    submittingBtn: string;
    waitingEyebrow: string;
    waitingTitle: string;
    waitingDesc: string;
    planLabel: string;
    paymentStatusLabel: string;
    kycChecklistLabel: string;
    fssaiDocWord: string;
    panDocWord: string;
    aadhaarDocWord: string;
    refreshBtn: string;
    editResubmitBtn: string;
    approvedFeeTitle: string;
    approvedFeeDesc: string;
    payAndUnlockBtn: string;
  }
> = {
  en: {
    stepEyebrow: "Vendor Registration & Setup",
    chooseModeTitle: "Complete Your Khaanawal Setup",
    chooseModeSub: "Regular 6-month fee is ₹1,200 — first-time registration is only ₹200 for the first 6 months (and ₹1,000 for the second 6 months).",
    firstPlanBadge: "First-Time Registration Offer",
    firstPlanTitle: "First 6 Months",
    firstPlanPrice: "₹200",
    standardPrice: "₹1,200",
    firstPlanOfferNote: "Save ₹1,000 on 1st registration",
    firstPlanDesc: "Full Khaanawal listing, dashboard & order management for 6 months.",
    firstPlanBullets: [
      "Upload FSSAI, PAN & Aadhaar documents",
      "Add kitchen photos, shifts, map pin & menu",
      "Dashboard opens after Admin approval",
    ],
    secondPlanBadge: "Renewal (Months 7–12)",
    secondPlanTitle: "Second 6 Months",
    secondPlanPrice: "₹1,000",
    secondPlanDesc: "Discounted renewal for your second 6-month cycle instead of ₹1,200.",
    secondPlanBullets: [
      "Payable only after your first 6 months",
      "Saves ₹200 off standard ₹1,200 fee",
    ],
    selectedLabel: "Active Plan",
    step2ShopProfile: "2. Kitchen Profile, Contact & Serving Shifts",
    step3MediaGallery: "3. Shop Cover Photo (Required *) & Kitchen Gallery",
    step4MapCoords: "4. Discovery Map Pin, Google Maps & Travel Info",
    step5MenuDishes: "5. Your Dishes, Dish Photos & Today’s Special",
    shopNameLabel: "Khaanawal / Company Name *",
    phoneLabel: "Contact Mobile *",
    cityLabel: "City",
    areaLabel: "Area / Locality *",
    addressLabel: "Full Street Address *",
    mealTypeLabel: "Meal Type",
    pureVeg: "Pure Veg",
    nonVeg: "Non-Veg",
    vegNonVeg: "Veg & Non-Veg",
    highlightTagLabel: "Highlight Tag",
    priceRangeLabel: "Typical Price Range",
    distanceKmLabel: "Distance (km)",
    travelTimeMinLabel: "Travel Time (min)",
    aboutLabel: "About Your Kitchen *",
    allowCallLabel: "Show direct “Call for advance order” button on shop page",
    coverPhotoLabel: "Shop Cover Photo (Define your own cover image) *",
    coverPhotoRequiredErr: "Please upload or paste your Shop Cover Photo before submitting.",
    uploadCoverBtn: "Upload Cover Photo",
    pasteCoverPlaceholder: "Or paste your shop cover photo URL",
    coverPreviewAlt: "Shop cover preview",
    noCoverYet: "No cover photo uploaded yet — please upload or paste URL",
    galleryLabel: "Kitchen Gallery Photos & YouTube/Video Links (Optional)",
    uploadGalleryBtn: "+ Upload Gallery Photos",
    pasteGalleryPlaceholder: "Paste photo, YouTube, or video (.mp4) URL",
    addUrlBtn: "Add",
    makeCoverBtn: "Cover",
    googleMapsUrlLabel: "Google Maps URL (optional)",
    useGpsBtn: "Use Current GPS",
    latLabel: "Latitude",
    lngLabel: "Longitude",
    mapHint: "Click anywhere on the map to pin your exact kitchen entrance.",
    dishPhotoLabel: "Dish Photo (Upload or URL) *",
    uploadDishImgBtn: "Upload Dish Photo",
    pasteDishImgPlaceholder: "Or paste dish photo URL",
    dishNameLabel: "Dish Name *",
    dishNamePlaceholder: "e.g. Pithla Bhakri Thali",
    dishPriceLabel: "Price (₹) *",
    dishCategoryLabel: "Category",
    markSpecialLabel: "Mark as Today’s Special",
    addAnotherDishBtn: "+ Add Dish to List",
    addedDishesTitle: "Menu Dishes Ready to Publish",
    dishRequiredErr: "Please add at least one dish with name and price.",
    todaysSpecialPreviewLabel: "Today’s Special (shown in shop header)",
    todaysSpecialCustomPlaceholder: "Auto-filled from special dishes, or type custom special",
    submitFirstPlanBtn: "Pay ₹200 (First 6 Months) & Submit Setup →",
    submittingBtn: "Submitting...",
    waitingEyebrow: "Verification & Setup Status",
    waitingTitle: "Application Under Admin Review",
    waitingDesc:
      "Your First 6 Months registration (₹200 offer, reg. ₹1,200), KYC documents, and full shop details are submitted. Once Admin verifies and approves your shop, your full Vendor Dashboard opens (second 6 months renewal is ₹1,000).",
    planLabel: "Selected Plan",
    paymentStatusLabel: "Fee & Payment",
    kycChecklistLabel: "Submitted KYC Documents",
    fssaiDocWord: "FSSAI / Food Safety",
    panDocWord: "PAN Card",
    aadhaarDocWord: "Aadhaar Card",
    refreshBtn: "↻ Check Approval Status",
    editResubmitBtn: "Edit / Update Submission",
    approvedFeeTitle: "Application Approved — Unlock Your Dashboard",
    approvedFeeDesc:
      "Admin approved your verification! Confirm your First 6 Months fee (₹200, regular ₹1,200) to unlock full Vendor Dashboard access and go LIVE.",
    payAndUnlockBtn: "Confirm ₹200 & Open Full Dashboard →",
  },
  mr: {
    stepEyebrow: "विक्रेता नोंदणी व सेटअप",
    chooseModeTitle: "तुमच्या खानावळीचा सेटअप पूर्ण करा",
    chooseModeSub: "नियमित ६ महिन्यांचे शुल्क ₹1,200 आहे — पहिल्यांदा नोंदणीसाठी पहिले ६ महिने फक्त ₹200 (आणि दुसरे ६ महिने नूतनीकरण ₹1,000).",
    firstPlanBadge: "पहिली नोंदणी विशेष सवलत",
    firstPlanTitle: "पहिले ६ महिने",
    firstPlanPrice: "₹200",
    standardPrice: "₹1,200",
    firstPlanOfferNote: "पहिल्या नोंदणीवर ₹1,000 बचत",
    firstPlanDesc: "६ महिन्यांसाठी संपूर्ण खानावळ लिस्टिंग, डॅशबोर्ड आणि ऑर्डर सुविधा.",
    firstPlanBullets: [
      "FSSAI, PAN आणि आधार कागदपत्रे अपलोड करा",
      "फोटो, शिफ्ट, नकाशा पिन आणि मेन्यू भरा",
      "अ‍ॅडमिन मंजुरीनंतर डॅशबोर्ड सुरू होईल",
    ],
    secondPlanBadge: "नूतनीकरण (७ ते १२ महिने)",
    secondPlanTitle: "दुसरे ६ महिने",
    secondPlanPrice: "₹1,000",
    secondPlanDesc: "पहिल्या ६ महिन्यांनंतर ₹1,200 ऐवजी फक्त ₹1,000 मध्ये नूतनीकरण.",
    secondPlanBullets: [
      "फक्त पहिल्या ६ महिन्यांनंतर लागू",
      "नियमित ₹1,200 शुल्कावर ₹200 बचत",
    ],
    selectedLabel: "सक्रिय योजना",
    step2ShopProfile: "२. खानावळ प्रोफाइल, संपर्क आणि जेवणाच्या शिफ्ट्स",
    step3MediaGallery: "३. दुकानाचा कव्हर फोटो (अनिवार्य *) आणि गॅलरी",
    step4MapCoords: "४. नकाशा पिन, Google Maps आणि अंतर माहिती",
    step5MenuDishes: "५. तुमचे पदार्थ, फोटो आणि आजचा खास पदार्थ",
    shopNameLabel: "खानावळ / कंपनीचे नाव *",
    phoneLabel: "संपर्क मोबाईल *",
    cityLabel: "शहर",
    areaLabel: "परिसर / भाग *",
    addressLabel: "संपूर्ण पत्ता *",
    mealTypeLabel: "जेवणाचा प्रकार",
    pureVeg: "शुद्ध शाकाहारी",
    nonVeg: "मांसाहारी",
    vegNonVeg: "शाकाहारी आणि मांसाहारी",
    highlightTagLabel: "हायलाइट टॅग",
    priceRangeLabel: "अंदाजे किंमत श्रेणी",
    distanceKmLabel: "अंतर (किमी)",
    travelTimeMinLabel: "प्रवास वेळ (मिनिटे)",
    aboutLabel: "खानावळीबद्दल माहिती *",
    allowCallLabel: "शॉप पेजवर थेट “Call for advance order” बटण दाखवा",
    coverPhotoLabel: "दुकानाचा कव्हर फोटो (तुमचा स्वतःचा फोटो निवडा) *",
    coverPhotoRequiredErr: "कृपया सबमिट करण्यापूर्वी दुकानाचा कव्हर फोटो अपलोड करा किंवा URL टाका.",
    uploadCoverBtn: "कव्हर फोटो अपलोड करा",
    pasteCoverPlaceholder: "किंवा कव्हर फोटोची लिंक पेस्ट करा",
    coverPreviewAlt: "कव्हर फोटो",
    noCoverYet: "अद्याप कव्हर फोटो अपलोड केलेला नाही — कृपया फोटो अपलोड करा",
    galleryLabel: "गॅलरी फोटो आणि YouTube / व्हिडिओ लिंक्स (पर्यायी)",
    uploadGalleryBtn: "+ गॅलरी फोटो अपलोड करा",
    pasteGalleryPlaceholder: "फोटो, YouTube किंवा व्हिडिओ URL पेस्ट करा",
    addUrlBtn: "जोडा",
    makeCoverBtn: "कव्हर",
    googleMapsUrlLabel: "Google Maps लिंक (पर्यायी)",
    useGpsBtn: "सध्याचे GPS घ्या",
    latLabel: "अक्षांश (Latitude)",
    lngLabel: "रेखांश (Longitude)",
    mapHint: "तुमच्या खानावळीचे अचूक ठिकाण निवडण्यासाठी नकाशावर क्लिक करा.",
    dishPhotoLabel: "पदार्थाचा फोटो (अपलोड किंवा URL) *",
    uploadDishImgBtn: "पदार्थाचा फोटो अपलोड करा",
    pasteDishImgPlaceholder: "किंवा पदार्थाचा फोटो URL पेस्ट करा",
    dishNameLabel: "पदार्थाचे नाव *",
    dishNamePlaceholder: "उदा. पिठलं भाकरी थाळी",
    dishPriceLabel: "किंमत (₹) *",
    dishCategoryLabel: "प्रकार",
    markSpecialLabel: "आजचा खास पदार्थ म्हणून निवडा",
    addAnotherDishBtn: "+ मेन्यूमध्ये पदार्थ जोडा",
    addedDishesTitle: "जोडलेले पदार्थ",
    dishRequiredErr: "कृपया किमान एक पदार्थ आणि त्याची किंमत भरा.",
    todaysSpecialPreviewLabel: "आजचा खास पदार्थ (हेडरमध्ये दिसेल)",
    todaysSpecialCustomPlaceholder: "खास पदार्थांमधून आपोआप भरेल किंवा स्वतः लिहा",
    submitFirstPlanBtn: "₹200 (पहिले ६ महिने) भरा व सेटअप सबमिट करा →",
    submittingBtn: "पाठवत आहे...",
    waitingEyebrow: "पडताळणी व सेटअप स्थिती",
    waitingTitle: "अर्ज अ‍ॅडमिन पडताळणीखाली आहे",
    waitingDesc:
      "तुमची पहिल्या ६ महिन्यांची नोंदणी (₹200 सवलत, नियमित ₹1,200), KYC कागदपत्रे आणि दुकानाची माहिती प्राप्त झाली आहे. अ‍ॅडमिन मंजुरीनंतर डॅशबोर्ड सुरू होईल (पुढील ६ महिने नूतनीकरण ₹1,000).",
    planLabel: "निवडलेली योजना",
    paymentStatusLabel: "शुल्क व पेमेंट",
    kycChecklistLabel: "सबमिट केलेली KYC कागदपत्रे",
    fssaiDocWord: "FSSAI / अन्न सुरक्षा",
    panDocWord: "पॅन कार्ड",
    aadhaarDocWord: "आधार कार्ड",
    refreshBtn: "↻ मंजुरी स्थिती तपासा",
    editResubmitBtn: "माहिती बदला / पुन्हा पाठवा",
    approvedFeeTitle: "अर्ज मंजूर झाला — डॅशबोर्ड सुरू करा",
    approvedFeeDesc:
      "अ‍ॅडमिनने तुमची पडताळणी मंजूर केली आहे! पूर्ण डॅशबोर्ड सुरू करण्यासाठी पहिल्या ६ महिन्यांचे ₹200 शुल्क निश्चित करा.",
    payAndUnlockBtn: "₹200 निश्चित करा व डॅशबोर्ड उघडा →",
  },
  hi: {
    stepEyebrow: "विक्रेता पंजीकरण और सेटअप",
    chooseModeTitle: "अपनी खानावळ का सेटअप पूरा करें",
    chooseModeSub: "नियमित 6 महीने का शुल्क ₹1,200 है — पहली बार पंजीकरण पर पहले 6 महीने सिर्फ ₹200 (और दूसरे 6 महीने नवीनीकरण ₹1,000)।",
    firstPlanBadge: "पहली बार पंजीकरण ऑफर",
    firstPlanTitle: "पहले 6 महीने",
    firstPlanPrice: "₹200",
    standardPrice: "₹1,200",
    firstPlanOfferNote: "पहले पंजीकरण पर ₹1,000 की बचत",
    firstPlanDesc: "6 महीनों के लिए पूर्ण खानावळ लिस्टिंग, डैशबोर्ड और ऑर्डर प्रबंधन।",
    firstPlanBullets: [
      "FSSAI, PAN और आधार दस्तावेज़ अपलोड करें",
      "फ़ोटो, शिफ्ट, मैप पिन और मेन्यू भरें",
      "एडमिन की मंजूरी के बाद डैशबोर्ड खुलेगा",
    ],
    secondPlanBadge: "नवीनीकरण (7–12 महीने)",
    secondPlanTitle: "दूसरे 6 महीने",
    secondPlanPrice: "₹1,000",
    secondPlanDesc: "पहले 6 महीनों के बाद ₹1,200 के बजाय ₹1,000 में नवीनीकरण।",
    secondPlanBullets: [
      "केवल पहले 6 महीनों के बाद लागू",
      "नियमित ₹1,200 शुल्क पर ₹200 की बचत",
    ],
    selectedLabel: "सक्रिय प्लान",
    step2ShopProfile: "2. रसोई प्रोफ़ाइल, संपर्क और शिफ्ट का समय",
    step3MediaGallery: "3. दुकान की कवर फ़ोटो (अनिवार्य *) और गैलरी",
    step4MapCoords: "4. मैप पिन, Google Maps और दूरी की जानकारी",
    step5MenuDishes: "5. आपके व्यंजन, डिश फ़ोटो और आज का स्पेशल",
    shopNameLabel: "खानावळ / कंपनी का नाम *",
    phoneLabel: "संपर्क मोबाइल *",
    cityLabel: "शहर",
    areaLabel: "इलाका / क्षेत्र *",
    addressLabel: "पूरा पता *",
    mealTypeLabel: "भोजन का प्रकार",
    pureVeg: "शुद्ध शाकाहारी",
    nonVeg: "मांसाहारी",
    vegNonVeg: "शाकाहारी और मांसाहारी",
    highlightTagLabel: "हाइलाइट टैग",
    priceRangeLabel: "अनुमानित कीमत सीमा",
    distanceKmLabel: "दूरी (किमी)",
    travelTimeMinLabel: "यात्रा समय (मिनट)",
    aboutLabel: "आपकी रसोई के बारे में *",
    allowCallLabel: "शॉप पेज पर सीधा “Call for advance order” बटन दिखाएं",
    coverPhotoLabel: "दुकान की कवर फ़ोटो (अपनी फ़ोटो चुनें) *",
    coverPhotoRequiredErr: "कृपया सबमिट करने से पहले दुकान की कवर फ़ोटो अपलोड करें या URL डालें।",
    uploadCoverBtn: "कवर फ़ोटो अपलोड करें",
    pasteCoverPlaceholder: "या कवर फ़ोटो URL पेस्ट करें",
    coverPreviewAlt: "कवर फ़ोटो प्रीव्यू",
    noCoverYet: "अभी कवर फ़ोटो अपलोड नहीं की गई है — कृपया फ़ोटो अपलोड करें",
    galleryLabel: "गैलरी फ़ोटो और YouTube / वीडियो लिंक (वैकल्पिक)",
    uploadGalleryBtn: "+ गैलरी फ़ोटो अपलोड करें",
    pasteGalleryPlaceholder: "फ़ोटो, YouTube या वीडियो URL पेस्ट करें",
    addUrlBtn: "जोड़ें",
    makeCoverBtn: "कवर",
    googleMapsUrlLabel: "Google Maps लिंक (वैकल्पिक)",
    useGpsBtn: "वर्तमान GPS लें",
    latLabel: "अक्षांश (Latitude)",
    lngLabel: "देशांतर (Longitude)",
    mapHint: "अपनी खानावळ की सटीक लोकेशन सेट करने के लिए मैप पर क्लिक करें।",
    dishPhotoLabel: "डिश फ़ोटो (अपलोड या URL) *",
    uploadDishImgBtn: "डिश फ़ोटो अपलोड करें",
    pasteDishImgPlaceholder: "या डिश फ़ोटो URL पेस्ट करें",
    dishNameLabel: "डिश का नाम *",
    dishNamePlaceholder: "जैसे: पिठला भाकरी थाली",
    dishPriceLabel: "कीमत (₹) *",
    dishCategoryLabel: "श्रेणी",
    markSpecialLabel: "आज के स्पेशल के रूप में चुनें",
    addAnotherDishBtn: "+ मेन्यू में डिश जोड़ें",
    addedDishesTitle: "जोड़े गए व्यंजन",
    dishRequiredErr: "कृपया कम से कम एक डिश और उसकी कीमत जोड़ें।",
    todaysSpecialPreviewLabel: "आज का स्पेशल (हेडर में दिखेगा)",
    todaysSpecialCustomPlaceholder: "स्पेशल डिश से अपने आप भरेगा, या खुद लिखें",
    submitFirstPlanBtn: "₹200 (पहले 6 महीने) भुगतान करें व सेटअप सबमिट करें →",
    submittingBtn: "सबमिट हो रहा है...",
    waitingEyebrow: "सत्यापन और सेटअप स्थिति",
    waitingTitle: "आवेदन एडमिन सत्यापन में है",
    waitingDesc:
      "आपका पहले 6 महीनों का पंजीकरण (₹200 ऑफर, नियमित ₹1,200), KYC दस्तावेज़ और दुकान का विवरण मिल गया है। एडमिन मंजूरी के बाद पूरा डैशबोर्ड खुल जाएगा (दूसरे 6 महीने नवीनीकरण ₹1,000)।",
    planLabel: "चयनित प्लान",
    paymentStatusLabel: "शुल्क और भुगतान",
    kycChecklistLabel: "सबमिट किए गए KYC दस्तावेज़",
    fssaiDocWord: "FSSAI / फ़ूड सेफ्टी",
    panDocWord: "पैन कार्ड",
    aadhaarDocWord: "आधार कार्ड",
    refreshBtn: "↻ स्वीकृति स्थिति जांचें",
    editResubmitBtn: "विवरण बदलें / पुनः भेजें",
    approvedFeeTitle: "आवेदन स्वीकृत — डैशबोर्ड अनलॉक करें",
    approvedFeeDesc:
      "एडमिन ने आपका सत्यापन स्वीकृत कर दिया है! डैशबोर्ड खोलने के लिए पहले 6 महीनों का ₹200 शुल्क कन्फर्म करें।",
    payAndUnlockBtn: "₹200 कन्फर्म करें व डैशबोर्ड खोलें →",
  },
};

function parseInitialGallery(photosJson?: string): string[] {
  try {
    const arr = JSON.parse(photosJson || "[]");
    return Array.isArray(arr) ? arr.filter((x) => typeof x === "string" && x.trim()) : [];
  } catch {
    return [];
  }
}

export default function VendorOnboardingGate({
  shop,
  lang,
  onSubmitted,
  onPayFeeApproved,
}: VendorOnboardingGateProps) {
  const { cities } = useCities();
  const o = ONBOARD_I18N[lang];

  const hasAlreadySubmitted =
    !String(shop.aiCheckNotes || "").includes("[AWAITING_SELLER_CHOICE]") &&
    Boolean(
      shop.foodSafetyDocUrl ||
        shop.licenseNumber ||
        shop.panDocUrl ||
        shop.panNumber ||
        shop.aadhaarDocUrl ||
        shop.aadhaarNumber ||
        shop.feeStatus === "PAID_CONFIRMED"
    );

  const [editingAgain, setEditingAgain] = useState(false);

  // Admin-issued First 6 Months FREE promo code state
  const [promoInput, setPromoInput] = useState("");
  const [appliedPromoCode, setAppliedPromoCode] = useState("");
  const [promoFeedback, setPromoFeedback] = useState("");
  const [promoError, setPromoError] = useState("");
  const [checkingPromo, setCheckingPromo] = useState(false);
  const promoText = PROMO_COPY[lang] || PROMO_COPY.en;

  async function handleApplyPromoCode() {
    const clean = promoInput.trim().toUpperCase();
    setPromoError("");
    setPromoFeedback("");
    if (!clean) {
      setPromoError("Please enter a promo code first.");
      return;
    }
    setCheckingPromo(true);
    try {
      const res = await apiFetch<{
        valid: boolean;
        code: string;
        message: string;
      }>("/api/payments/promo/validate", {
        method: "POST",
        body: JSON.stringify({
          promoCode: clean,
          khanawalId: shop.id,
          onboardingTier: "FIRST_6M",
        }),
      });
      setAppliedPromoCode(res.code);
      setPromoInput(res.code);
      const okMsg = promoText.appliedMsg(res.code);
      setPromoFeedback(okMsg);
      showToast.success(okMsg);
    } catch (err: unknown) {
      setAppliedPromoCode("");
      const errMsg = err instanceof Error ? err.message : "Invalid promo code.";
      setPromoError(errMsg);
      showToast.error(errMsg);
    } finally {
      setCheckingPromo(false);
    }
  }

  function handleClearPromoCode() {
    setAppliedPromoCode("");
    setPromoInput("");
    setPromoFeedback("");
    setPromoError("");
  }

  const [kyc, setKyc] = useState<VendorKycTierValues>({
    licenseNumber: shop.licenseNumber || "",
    foodSafetyDocName: shop.foodSafetyDocName || "",
    foodSafetyDocUrl: shop.foodSafetyDocUrl || "",
    panNumber: shop.panNumber || "",
    panDocName: shop.panDocName || "",
    panDocUrl: shop.panDocUrl || "",
    aadhaarNumber: shop.aadhaarNumber || "",
    aadhaarDocName: shop.aadhaarDocName || "",
    aadhaarDocUrl: shop.aadhaarDocUrl || "",
    onboardingTier: shop.onboardingTier === "SECOND_6M" ? "SECOND_6M" : "FIRST_6M",
  });

  // Self-fill end-to-end startup state
  const [name, setName] = useState(shop.name || "");
  const [phone, setPhone] = useState(shop.phone || "");
  const [city, setCity] = useState(shop.city || "Pune");
  const [area, setArea] = useState(shop.area || "");
  const [address, setAddress] = useState(shop.address || "");
  const [kind, setKind] = useState(shop.kind || "veg");
  const [badgeTag, setBadgeTag] = useState(shop.badgeTag || "Loved by locals");
  const [hours, setHours] = useState(shop.hours || "11:30 AM – 3:00 PM · 7:30 PM – 10:00 PM");
  const [priceRange, setPriceRange] = useState(shop.priceRange || "₹90–₹160");
  const [distanceKm, setDistanceKm] = useState(String(shop.distanceKm ?? 1.0));
  const [travelTimeMin, setTravelTimeMin] = useState(String(shop.travelTimeMin ?? 5));
  const [todaysSpecial, setTodaysSpecial] = useState(shop.todaysSpecial || "");
  const [description, setDescription] = useState(shop.description || "");
  const [isCallEnabled, setIsCallEnabled] = useState(shop.isCallOrderEnabled ?? true);

  // Customer-defined cover photo & gallery (no hidden default placeholder)
  const [coverImage, setCoverImage] = useState(
    shop.coverImage && shop.coverImage !== "/images/thali-hero.jpg" ? shop.coverImage : ""
  );
  const [galleryPhotos, setGalleryPhotos] = useState<string[]>(() =>
    parseInitialGallery(shop.photosJson)
  );
  const [newGalleryUrl, setNewGalleryUrl] = useState("");

  // Map & GPS coordinates
  const [lat, setLat] = useState(String(shop.lat ?? 18.5074));
  const [lng, setLng] = useState(String(shop.lng ?? 73.8077));
  const [googleMapsUrl, setGoogleMapsUrl] = useState(shop.googleMapsUrl || "");

  // Multi-dish builder with dish image upload + Today's Special checkbox
  const [dishes, setDishes] = useState<DraftDish[]>(() =>
    (shop.menuItems || [])
      .filter((m) => m.name !== "Daily Homely Thali" || (shop.menuItems || []).length > 1)
      .map((m) => ({
        name: m.name,
        price: String(m.price),
        category: m.category || "Thali",
        imageUrl: m.imageUrl || "",
        isSpecial: Boolean(m.isSpecial),
      }))
  );
  const [draftDishName, setDraftDishName] = useState("");
  const [draftDishPrice, setDraftDishPrice] = useState("130");
  const [draftDishCategory, setDraftDishCategory] = useState("Thali");
  const [draftDishImage, setDraftDishImage] = useState("");
  const [draftDishSpecial, setDraftDishSpecial] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");

  async function handleCoverUpload(file: File | undefined) {
    if (!file) return;
    setError("");
    try {
      const url = await compressImageToDataUrl(file, 1200, 0.85);
      setCoverImage(url);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not upload cover image.");
    }
  }

  async function handleMultipleGalleryUpload(files: FileList | null) {
    if (!files || files.length === 0) return;
    setError("");
    try {
      const uploaded: string[] = [];
      for (const file of Array.from(files)) {
        const url = await compressImageToDataUrl(file, 1100, 0.82);
        uploaded.push(url);
      }
      setGalleryPhotos((prev) => [...prev, ...uploaded]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not upload gallery images.");
    }
  }

  async function handleDishPhotoUpload(file: File | undefined) {
    if (!file) return;
    setError("");
    try {
      const url = await compressImageToDataUrl(file, 900, 0.82);
      setDraftDishImage(url);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not upload dish image.");
    }
  }

  function handleUseGps() {
    if (!navigator.geolocation) {
      setError("Browser GPS is unavailable on this device.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextLat = pos.coords.latitude.toFixed(6);
        const nextLng = pos.coords.longitude.toFixed(6);
        setLat(nextLat);
        setLng(nextLng);
        setGoogleMapsUrl(`https://maps.google.com/?q=${nextLat},${nextLng}`);
      },
      () => {
        setError("Location permission unavailable. Click directly on the map box to drop your pin.");
      }
    );
  }

  function addDraftDishToList() {
    if (!draftDishName.trim()) {
      setError(o.dishRequiredErr);
      return;
    }
    setError("");
    const newDish: DraftDish = {
      name: draftDishName.trim(),
      price: String(parseInt(draftDishPrice, 10) || 130),
      category: draftDishCategory,
      imageUrl: draftDishImage.trim() || coverImage.trim(),
      isSpecial: draftDishSpecial,
    };
    const nextList = [...dishes, newDish];
    setDishes(nextList);
    const specials = nextList.filter((d) => d.isSpecial).map((d) => d.name);
    if (specials.length > 0) setTodaysSpecial(specials.join(", "));
    setDraftDishName("");
    setDraftDishPrice("130");
    setDraftDishImage("");
    setDraftDishSpecial(false);
  }

  async function handleSubmitOnboarding(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    const finalDishes = [...dishes];
    if (!coverImage.trim()) {
      setError(o.coverPhotoRequiredErr);
      showToast.error(o.coverPhotoRequiredErr);
      return;
    }
    if (draftDishName.trim()) {
      finalDishes.push({
        name: draftDishName.trim(),
        price: String(parseInt(draftDishPrice, 10) || 130),
        category: draftDishCategory,
        imageUrl: draftDishImage.trim() || coverImage.trim(),
        isSpecial: draftDishSpecial,
      });
    }
    if (finalDishes.length === 0) {
      setError(o.dishRequiredErr);
      showToast.error(o.dishRequiredErr);
      return;
    }

    setSubmitting(true);
    try {
      const orderRes = await apiFetch<{
        paymentSkipped?: boolean;
        freeViaPromo?: boolean;
        keyId?: string;
        orderId?: string;
        amount?: number;
        amountInr: number;
        currency?: string;
      }>("/api/payments/razorpay/vendor-order", {
        method: "POST",
        body: JSON.stringify({
          flow: "ONBOARDING",
          onboardingTier: "FIRST_6M",
          promoCode: appliedPromoCode || undefined,
          licenseNumber: kyc.licenseNumber,
          foodSafetyDocUrl: kyc.foodSafetyDocUrl,
          panNumber: kyc.panNumber,
          panDocUrl: kyc.panDocUrl,
          aadhaarNumber: kyc.aadhaarNumber,
          aadhaarDocUrl: kyc.aadhaarDocUrl,
        }),
      });

      let paymentProof: {
        razorpay_payment_id?: string;
        razorpay_order_id?: string;
        razorpay_signature?: string;
      } = {};

      if (!orderRes.paymentSkipped && orderRes.keyId && orderRes.orderId && orderRes.amount) {
        paymentProof = await openRazorpayCheckout({
          keyId: orderRes.keyId,
          orderId: orderRes.orderId,
          amountPaise: orderRes.amount,
          currency: orderRes.currency || "INR",
          title: "Khaanawal First 6 Months Offer",
          description: `First-Time Registration Fee (₹${orderRes.amountInr}, reg. ₹1,200)`,
          prefill: {
            name: name.trim(),
            contact: phone.trim(),
          },
          notes: {
            khanawalId: shop.id,
            onboardingTier: "FIRST_6M",
          },
        });
      }

      const derivedSpecialText =
        todaysSpecial.trim() ||
        finalDishes
          .filter((d) => d.isSpecial)
          .map((d) => d.name)
          .join(", ");

      await apiFetch(`/api/vendor/onboarding/${shop.id}`, {
        method: "POST",
        body: JSON.stringify({
          onboardingTier: "FIRST_6M",
          promoCode: appliedPromoCode || undefined,
          licenseNumber: kyc.licenseNumber,
          foodSafetyDocName: kyc.foodSafetyDocName,
          foodSafetyDocUrl: kyc.foodSafetyDocUrl,
          panNumber: kyc.panNumber,
          panDocName: kyc.panDocName,
          panDocUrl: kyc.panDocUrl,
          aadhaarNumber: kyc.aadhaarNumber,
          aadhaarDocName: kyc.aadhaarDocName,
          aadhaarDocUrl: kyc.aadhaarDocUrl,
          name,
          phone,
          city,
          area,
          address,
          kind,
          badgeTag,
          hours,
          priceRange,
          distanceKm: Number(distanceKm) || 1.0,
          travelTimeMin: Number(travelTimeMin) || 5,
          lat: Number(lat) || 18.5074,
          lng: Number(lng) || 73.8077,
          googleMapsUrl,
          isCallOrderEnabled: isCallEnabled,
          todaysSpecial: derivedSpecialText,
          description,
          coverImage: coverImage.trim(),
          photos: galleryPhotos,
          menuItems: finalDishes.map((d) => ({
            name: d.name,
            price: Number(d.price) || 130,
            category: d.category,
            imageUrl: d.imageUrl || coverImage.trim(),
            isSpecial: d.isSpecial,
          })),
          ...paymentProof,
        }),
      });

      setEditingAgain(false);
      showToast.success("Application & shop details submitted! Pending Admin verification.");
      await onSubmitted();
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : "Failed to submit application.";
      setError(errMsg);
      showToast.error(errMsg);
    } finally {
      setSubmitting(false);
    }
  }

  // Case A: Approved by Admin, waiting only for final fee confirmation
  if (shop.status === "APPROVED_FEE_PENDING" && onPayFeeApproved) {
    const isFirstPlan = shop.onboardingTier !== "SECOND_6M";
    return (
      <section className="bg-white border border-[#c6d3b6] rounded-[22px] p-6 sm:p-8 max-w-3xl mx-auto space-y-4 shadow-[0_14px_38px_rgba(97,121,71,0.1)]">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#edf1e6] text-[#617947] text-[11.5px] font-bold uppercase tracking-wider">
          ✓ {o.waitingEyebrow}
        </div>
        <h2 className="font-playfair font-bold text-[28px] m-0">{o.approvedFeeTitle}</h2>
        <p className="text-[14px] text-[#536058] m-0 leading-[1.6]">{o.approvedFeeDesc}</p>
        <div className="p-3.5 rounded-[12px] bg-[#f4f7ef] border border-[#c6d3b6] flex flex-wrap justify-between items-center gap-3 text-[13px]">
          <span>
            <b>{o.planLabel}:</b>{" "}
            {shop.onboardingTier === "SECOND_6M"
              ? "Second 6 Months Renewal (₹1,000)"
              : "First 6 Months Offer (₹200 · reg. ₹1,200)"}
          </span>
          <span className="font-bold text-[#617947]">
            {appliedPromoCode && isFirstPlan ? (
              <>
                <span className="line-through text-[#738078] mr-1.5">₹200</span> ₹0 FREE
              </>
            ) : (
              `₹${shop.onboardingTier === "SECOND_6M" ? 1000 : 200}`
            )}
          </span>
        </div>

        {isFirstPlan && (
          <div className="p-4 rounded-[14px] border border-[#dce4d0] bg-[#fbfcf9] space-y-2.5">
            <div className="text-[13px] font-bold text-[#202b24]">{promoText.title}</div>
            <p className="text-[12px] text-[#536058] m-0">{promoText.subtitle}</p>
            <div className="flex flex-wrap gap-2">
              <input
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                placeholder={promoText.placeholder}
                disabled={Boolean(appliedPromoCode) || checkingPromo}
                className="flex-1 min-w-[200px] p-2.5 border border-[#c6d3b6] rounded-[10px] text-[13px] font-mono uppercase bg-white"
              />
              {appliedPromoCode ? (
                <button
                  type="button"
                  onClick={handleClearPromoCode}
                  className="px-4 py-2 rounded-[10px] border border-[#e7b9b2] bg-[#fdf2f0] text-[#a73c31] text-[12.5px] font-bold cursor-pointer"
                >
                  {promoText.removeBtn}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={checkingPromo}
                  onClick={handleApplyPromoCode}
                  className="px-4 py-2 rounded-[10px] bg-[#edf1e6] hover:bg-[#e1e8d5] border border-[#c6d3b6] text-[#4f6439] text-[12.5px] font-bold cursor-pointer disabled:opacity-60"
                >
                  {checkingPromo ? promoText.applyingBtn : promoText.applyBtn}
                </button>
              )}
            </div>
            {promoFeedback && (
              <div className="text-[12.5px] font-bold text-[#4f6439]">✓ {promoFeedback}</div>
            )}
            {promoError && (
              <div className="text-[12.5px] font-semibold text-[#a73c31]">{promoError}</div>
            )}
          </div>
        )}

        {error && (
          <div className="p-3 rounded-[11px] bg-[#fdf2f0] border border-[#e7b9b2] text-[#a73c31] text-[13px]">
            {error}
          </div>
        )}
        <button
          type="button"
          disabled={submitting}
          onClick={async () => {
            setError("");
            setSubmitting(true);
            try {
              await onPayFeeApproved(
                isFirstPlan ? "FIRST_6M" : "SECOND_6M",
                isFirstPlan && appliedPromoCode ? appliedPromoCode : undefined
              );
              showToast.success(
                appliedPromoCode && isFirstPlan
                  ? "Promo applied! Your Khaanawal is now LIVE."
                  : "Platform fee confirmed! Your Khaanawal is now LIVE."
              );
            } catch (err: unknown) {
              const errMsg = err instanceof Error ? err.message : "Payment failed.";
              setError(errMsg);
              showToast.error(errMsg);
            } finally {
              setSubmitting(false);
            }
          }}
          className="px-6 py-3 rounded-full bg-[#617947] hover:bg-[#4f6439] text-white font-bold text-[14px] cursor-pointer disabled:opacity-60"
        >
          {submitting
            ? o.submittingBtn
            : appliedPromoCode && isFirstPlan
            ? promoText.freeUnlockBtn
            : o.payAndUnlockBtn}
        </button>
      </section>
    );
  }

  // Case B: Seller already submitted onboarding and awaits Admin verification
  if (hasAlreadySubmitted && !editingAgain) {
    const isSecond = shop.onboardingTier === "SECOND_6M";
    return (
      <section className="bg-white border border-[#e7e9e2] rounded-[22px] p-6 sm:p-8 max-w-3xl mx-auto space-y-5 shadow-[0_14px_38px_rgba(97,121,71,0.08)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#fff7ed] border border-[#f2cca8] text-[#9a4d17] text-[11.5px] font-bold uppercase tracking-wider">
            ⏳ {o.waitingEyebrow} · {shop.status}
          </span>
          <span className="px-3 py-1 rounded-full bg-[#edf1e6] text-[#617947] text-[12px] font-bold">
            {isSecond
              ? "🔄 Second 6 Months · ₹1,000"
              : "📅 First 6 Months Offer · ₹200 (reg. ₹1,200)"}
          </span>
        </div>

        <div>
          <h2 className="font-playfair font-bold text-[26px] sm:text-[30px] m-0">
            {o.waitingTitle}
          </h2>
          <p className="text-[14px] text-[#536058] mt-2 mb-0 leading-[1.6]">{o.waitingDesc}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px]">
          <div className="p-3.5 rounded-[12px] bg-[#fbfcf9] border border-[#e7e9e2]">
            <div className="text-[11px] font-bold uppercase text-[#738078]">{o.planLabel}</div>
            <div className="font-bold text-[#202b24] mt-1">
              {isSecond ? o.secondPlanTitle : o.firstPlanTitle}
            </div>
          </div>
          <div className="p-3.5 rounded-[12px] bg-[#fbfcf9] border border-[#e7e9e2]">
            <div className="text-[11px] font-bold uppercase text-[#738078]">
              {o.paymentStatusLabel}
            </div>
            <div className="font-bold text-[#617947] mt-1">
              ₹{shop.feeAmount} · {shop.feeStatus}
            </div>
          </div>
        </div>

        <div className="p-4 rounded-[14px] bg-[#f4f7ef] border border-[#c6d3b6] space-y-2">
          <div className="text-[12px] font-bold text-[#617947]">{o.kycChecklistLabel}</div>
          <div className="flex flex-wrap gap-2 text-[12px]">
            <span className="px-2.5 py-1 rounded-full bg-white border border-[#c6d3b6] font-semibold">
              {shop.foodSafetyDocUrl || shop.licenseNumber ? "✓" : "○"} {o.fssaiDocWord}
              {shop.licenseNumber ? ` (${shop.licenseNumber})` : ""}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-white border border-[#c6d3b6] font-semibold">
              {shop.panDocUrl || shop.panNumber ? "✓" : "○"} {o.panDocWord}
              {shop.panNumber ? ` (${shop.panNumber})` : ""}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-white border border-[#c6d3b6] font-semibold">
              {shop.aadhaarDocUrl || shop.aadhaarNumber ? "✓" : "○"} {o.aadhaarDocWord}
            </span>
          </div>
          {shop.aiCheckNotes && (
            <div className="text-[12px] text-[#536058] pt-1">{shop.aiCheckNotes}</div>
          )}
        </div>

        <div className="flex flex-wrap gap-2.5 pt-1">
          <button
            type="button"
            disabled={checking}
            onClick={async () => {
              setChecking(true);
              try {
                await onSubmitted();
              } finally {
                setChecking(false);
              }
            }}
            className="px-5 py-2.5 rounded-full bg-[#617947] hover:bg-[#4f6439] text-white font-bold text-[13px] cursor-pointer disabled:opacity-60"
          >
            {o.refreshBtn}
          </button>
          <button
            type="button"
            onClick={() => setEditingAgain(true)}
            className="px-4 py-2.5 rounded-full bg-white border border-[#c6d3b6] text-[#617947] font-bold text-[13px] cursor-pointer hover:bg-[#f4f7ef]"
          >
            {o.editResubmitBtn}
          </button>
        </div>
      </section>
    );
  }

  const autoSpecialSummary = [
    ...dishes.filter((d) => d.isSpecial).map((d) => d.name),
    ...(draftDishName.trim() && draftDishSpecial ? [draftDishName.trim()] : []),
  ]
    .filter(Boolean)
    .join(", ");

  // Case C: Newly logged-in seller on First 6 Months Offer (₹200 instead of ₹1,200) + Second 6 Months Renewal (₹1,000) overview
  return (
    <section className="bg-white border border-[#e7e9e2] rounded-[24px] p-5 sm:p-7 max-w-4xl mx-auto space-y-6 shadow-[0_16px_44px_rgba(97,121,71,0.1)]">
      <div>
        <div className="text-[#617947] text-[11.5px] font-bold tracking-[1.6px] uppercase">
          {o.stepEyebrow} · {shop.name}
        </div>
        <h2 className="font-playfair font-bold text-[26px] sm:text-[32px] m-0 mt-1">
          {o.chooseModeTitle}
        </h2>
        <p className="text-[13.5px] text-[#536058] mt-1.5 mb-0 leading-[1.6]">
          {o.chooseModeSub}
        </p>
      </div>

      {/* Clear 6-Month Plan Pricing Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="text-left p-5 rounded-[18px] border-2 border-[#617947] bg-[#f4f7ef] shadow-[0_12px_28px_rgba(97,121,71,0.14)] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#edf1e6] text-[#617947]">
              {o.firstPlanBadge}
            </span>
            <span className="text-[11px] font-bold text-[#617947]">✓ {o.selectedLabel}</span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="font-playfair font-bold text-[21px] m-0 text-[#202b24]">
              {o.firstPlanTitle}
            </h3>
            <div className="flex items-baseline gap-2">
              <span className="text-[14px] line-through text-[#738078] font-semibold">
                {o.standardPrice}
              </span>
              <span className="font-bold text-[24px] text-[#617947]">{o.firstPlanPrice}</span>
            </div>
          </div>
          <div className="inline-block text-[11px] font-bold text-[#4f6439] bg-white px-2.5 py-0.5 rounded-full border border-[#c6d3b6]">
            {o.firstPlanOfferNote}
          </div>
          <p className="text-[12.5px] text-[#536058] m-0 leading-[1.5]">{o.firstPlanDesc}</p>
          <ul className="text-[12px] text-[#35423a] space-y-1 pl-4 m-0 list-disc">
            {o.firstPlanBullets.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        </div>

        <div className="text-left p-5 rounded-[18px] border border-[#e7e9e2] bg-white space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#f8f9f5] text-[#536058] border border-[#e7e9e2]">
              {o.secondPlanBadge}
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="font-playfair font-bold text-[21px] m-0 text-[#202b24]">
              {o.secondPlanTitle}
            </h3>
            <div className="flex items-baseline gap-2">
              <span className="text-[14px] line-through text-[#738078] font-semibold">
                {o.standardPrice}
              </span>
              <span className="font-bold text-[24px] text-[#202b24]">{o.secondPlanPrice}</span>
            </div>
          </div>
          <p className="text-[12.5px] text-[#536058] m-0 leading-[1.5]">{o.secondPlanDesc}</p>
          <ul className="text-[12px] text-[#35423a] space-y-1 pl-4 m-0 list-disc">
            {o.secondPlanBullets.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-[11px] bg-[#fdf2f0] border border-[#e7b9b2] text-[#a73c31] text-[13px]">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmitOnboarding} className="space-y-5">
        {/* 1. Mandatory KYC Documents (FSSAI + PAN + Aadhaar) */}
        <VendorKycAndTierFields
          lang={lang}
          values={kyc}
          onChange={(patch) => setKyc((prev) => ({ ...prev, ...patch }))}
          onError={setError}
          showKyc={true}
          showTier={false}
        />

        {/* 2. End-to-End Kitchen Setup Form */}
        <>
          {/* 2. Shop Profile & Shifts */}
            <div className="p-4 rounded-[16px] border border-[#e7e9e2] bg-[#fbfcf9] space-y-3.5">
              <h3 className="font-playfair font-bold text-[20px] m-0 text-[#202b24]">
                {o.step2ShopProfile}
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-semibold mb-1">{o.shopNameLabel}</label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] bg-white text-[13px]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold mb-1">{o.phoneLabel}</label>
                  <input
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] bg-white text-[13px]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-semibold mb-1">{o.cityLabel}</label>
                  <select
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] bg-white text-[13px]"
                  >
                    {cities.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                    {!cities.some((c) => c.name === city) && city && (
                      <option value={city}>{city}</option>
                    )}
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] font-semibold mb-1">{o.areaLabel}</label>
                  <input
                    required
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] bg-white text-[13px]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-semibold mb-1">{o.addressLabel}</label>
                <input
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] bg-white text-[13px]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[12px] font-semibold mb-1">{o.mealTypeLabel}</label>
                  <select
                    value={kind}
                    onChange={(e) => setKind(e.target.value)}
                    className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] bg-white text-[13px]"
                  >
                    <option value="veg">{o.pureVeg}</option>
                    <option value="nonveg">{o.nonVeg}</option>
                    <option value="both">{o.vegNonVeg}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] font-semibold mb-1">
                    {o.highlightTagLabel}
                  </label>
                  <input
                    value={badgeTag}
                    onChange={(e) => setBadgeTag(e.target.value)}
                    placeholder="Loved by locals"
                    className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] bg-white text-[13px]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold mb-1">
                    {o.priceRangeLabel}
                  </label>
                  <input
                    value={priceRange}
                    onChange={(e) => setPriceRange(e.target.value)}
                    placeholder="₹90–₹160"
                    className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] bg-white text-[13px]"
                  />
                </div>
              </div>

              <ShiftHoursEditor value={hours} onChange={setHours} lang={lang} />

              <div>
                <label className="block text-[12px] font-semibold mb-1">{o.aboutLabel}</label>
                <textarea
                  required
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] bg-white text-[13px]"
                />
              </div>

              <label className="flex items-center gap-2 text-[12.5px] font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={isCallEnabled}
                  onChange={(e) => setIsCallEnabled(e.target.checked)}
                  className="accent-[#617947]"
                />
                <span>{o.allowCallLabel}</span>
              </label>
            </div>

            {/* 3. Customer-Defined Cover Photo + Kitchen Gallery */}
            <div className="p-4 rounded-[16px] border border-[#e7e9e2] bg-[#fbfcf9] space-y-3.5">
              <h3 className="font-playfair font-bold text-[20px] m-0 text-[#202b24]">
                {o.step3MediaGallery}
              </h3>

              <div className="p-3 rounded-[12px] border border-[#e7e9e2] bg-white space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[12px] font-bold text-[#202b24]">{o.coverPhotoLabel}</span>
                  <label className="px-3.5 py-1.5 rounded-full bg-[#617947] hover:bg-[#4f6439] text-white text-[12px] font-bold cursor-pointer">
                    📷 {o.uploadCoverBtn}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleCoverUpload(e.target.files?.[0])}
                    />
                  </label>
                </div>

                {coverImage ? (
                  <img
                    src={coverImage}
                    alt={o.coverPreviewAlt}
                    className="w-full h-44 object-cover rounded-[10px] border border-[#e7e9e2]"
                  />
                ) : (
                  <div className="w-full h-28 rounded-[10px] border border-dashed border-[#c6d3b6] bg-[#f4f7ef] grid place-items-center text-[12px] text-[#617947] font-semibold text-center px-3">
                    {o.noCoverYet}
                  </div>
                )}

                <input
                  value={coverImage}
                  onChange={(e) => setCoverImage(e.target.value)}
                  placeholder={o.pasteCoverPlaceholder}
                  className="w-full p-2 border border-[#e7e9e2] rounded-[9px] text-[12px] bg-white"
                />
              </div>

              <div className="p-3 rounded-[12px] border border-[#e7e9e2] bg-white space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[12px] font-bold text-[#202b24]">
                    {o.galleryLabel} ({galleryPhotos.length})
                  </span>
                  <label className="px-3 py-1 rounded-full bg-[#edf1e6] text-[#617947] text-[11.5px] font-bold cursor-pointer">
                    {o.uploadGalleryBtn}
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={(e) => handleMultipleGalleryUpload(e.target.files)}
                    />
                  </label>
                </div>

                {galleryPhotos.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {galleryPhotos.map((photo, idx) => {
                      const isVid = isVideoMediaUrl(photo);
                      const ytThumb = getYouTubeThumbnailUrl(photo);
                      return (
                        <div
                          key={`${photo.slice(0, 20)}-${idx}`}
                          className="relative border border-[#e7e9e2] rounded-[10px] p-1 bg-white space-y-1"
                        >
                          {isVid ? (
                            ytThumb ? (
                              <div className="relative w-20 h-14 rounded-[7px] overflow-hidden bg-black">
                                <img
                                  src={ytThumb}
                                  alt={`Video ${idx + 1}`}
                                  className="w-full h-full object-cover opacity-85"
                                />
                                <span className="absolute inset-0 grid place-items-center text-[10px] font-bold text-white bg-black/30">
                                  ▶ YouTube
                                </span>
                              </div>
                            ) : (
                              <div className="w-20 h-14 rounded-[7px] bg-[#202b24] text-white text-[10px] font-bold grid place-items-center">
                                🎥 Video
                              </div>
                            )
                          ) : (
                            <img
                              src={photo}
                              alt={`Gallery ${idx + 1}`}
                              className="w-20 h-14 rounded-[7px] object-cover"
                            />
                          )}
                          <div className="flex items-center justify-between gap-1 text-[10px]">
                            {!isVid && (
                              <button
                                type="button"
                                onClick={() => setCoverImage(photo)}
                                className="px-1.5 py-0.5 rounded bg-[#edf1e6] text-[#617947] font-bold cursor-pointer"
                              >
                                {o.makeCoverBtn}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setGalleryPhotos((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="px-1.5 py-0.5 rounded bg-[#fdf2f0] text-[#b9493f] font-bold cursor-pointer ml-auto"
                            >
                              ×
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="flex gap-2">
                  <input
                    value={newGalleryUrl}
                    onChange={(e) => setNewGalleryUrl(e.target.value)}
                    placeholder={o.pasteGalleryPlaceholder}
                    className="flex-1 p-2 border border-[#e7e9e2] rounded-[9px] text-[12px]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newGalleryUrl.trim()) return;
                      setGalleryPhotos((prev) => [...prev, newGalleryUrl.trim()]);
                      setNewGalleryUrl("");
                    }}
                    className="px-3.5 py-2 rounded-[9px] bg-[#edf1e6] text-[#617947] text-[12px] font-bold cursor-pointer"
                  >
                    {o.addUrlBtn}
                  </button>
                </div>
              </div>
            </div>

            {/* 4. Discovery Map Pin, GPS & Google Maps */}
            <div className="p-4 rounded-[16px] border border-[#e7e9e2] bg-[#fbfcf9] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-playfair font-bold text-[20px] m-0 text-[#202b24]">
                  {o.step4MapCoords}
                </h3>
                <button
                  type="button"
                  onClick={handleUseGps}
                  className="px-3 py-1 rounded-full bg-[#edf1e6] text-[#617947] text-[11.5px] font-bold cursor-pointer"
                >
                  📍 {o.useGpsBtn}
                </button>
              </div>

              <VendorMapPicker
                lat={Number(lat) || 18.5074}
                lng={Number(lng) || 73.8077}
                shopName={name || shop.name}
                hint={o.mapHint}
                onPickCoords={(pickedLat, pickedLng) => {
                  setLat(String(pickedLat));
                  setLng(String(pickedLng));
                }}
              />

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold mb-1">{o.latLabel}</label>
                  <input
                    value={lat}
                    onChange={(e) => setLat(e.target.value)}
                    className="w-full p-2 border border-[#e7e9e2] rounded-[9px] text-[12.5px] bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">{o.lngLabel}</label>
                  <input
                    value={lng}
                    onChange={(e) => setLng(e.target.value)}
                    className="w-full p-2 border border-[#e7e9e2] rounded-[9px] text-[12.5px] bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">
                    {o.distanceKmLabel}
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={distanceKm}
                    onChange={(e) => setDistanceKm(e.target.value)}
                    className="w-full p-2 border border-[#e7e9e2] rounded-[9px] text-[12.5px] bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">
                    {o.travelTimeMinLabel}
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={travelTimeMin}
                    onChange={(e) => setTravelTimeMin(e.target.value)}
                    className="w-full p-2 border border-[#e7e9e2] rounded-[9px] text-[12.5px] bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11.5px] font-semibold mb-1">
                  {o.googleMapsUrlLabel}
                </label>
                <input
                  value={googleMapsUrl}
                  onChange={(e) => setGoogleMapsUrl(e.target.value)}
                  placeholder="https://maps.google.com/?q=..."
                  className="w-full p-2 border border-[#e7e9e2] rounded-[9px] text-[12.5px] bg-white"
                />
              </div>
            </div>

            {/* 5. Full Menu Dishes + Dish Photo Upload + Today's Special */}
            <div className="p-4 rounded-[16px] border border-[#e7e9e2] bg-[#fbfcf9] space-y-3.5">
              <h3 className="font-playfair font-bold text-[20px] m-0 text-[#202b24]">
                {o.step5MenuDishes}
              </h3>

              {dishes.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[11.5px] font-bold text-[#617947] uppercase">
                    {o.addedDishesTitle} ({dishes.length})
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {dishes.map((item, idx) => (
                      <div
                        key={`${item.name}-${idx}`}
                        className="flex items-center justify-between gap-2.5 p-2 rounded-[10px] border border-[#e7e9e2] bg-white"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {item.imageUrl ? (
                            <img
                              src={item.imageUrl}
                              alt={item.name}
                              className="w-11 h-11 rounded-[8px] object-cover shrink-0 border border-[#e7e9e2]"
                            />
                          ) : (
                            <div className="w-11 h-11 rounded-[8px] bg-[#edf1e6] text-[#617947] grid place-items-center text-[16px] shrink-0">
                              🍽
                            </div>
                          )}
                          <div className="min-w-0 text-[12.5px]">
                            <div className="font-bold truncate">
                              {item.name}
                              {item.isSpecial && (
                                <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded-full bg-[#edf1e6] text-[#617947]">
                                  ★ Special
                                </span>
                              )}
                            </div>
                            <div className="text-[#738078]">
                              ₹{item.price} · {item.category}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setDishes((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="w-6 h-6 rounded-full bg-[#fdf2f0] text-[#b9493f] text-[12px] font-bold cursor-pointer shrink-0"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Dish Input & Upload Card */}
              <div className="p-3.5 rounded-[12px] border border-[#dce4d7] bg-white space-y-3">
                <div className="flex items-center gap-3">
                  {draftDishImage ? (
                    <img
                      src={draftDishImage}
                      alt="Dish preview"
                      className="w-14 h-14 rounded-[10px] object-cover border border-[#e7e9e2] shrink-0"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-[10px] border border-dashed border-[#c6d3b6] bg-[#f4f7ef] grid place-items-center text-[18px] shrink-0">
                      🍲
                    </div>
                  )}
                  <div className="flex-1 space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11.5px] font-bold">{o.dishPhotoLabel}</span>
                      <label className="px-3 py-1 rounded-full bg-[#617947] hover:bg-[#4f6439] text-white text-[11px] font-bold cursor-pointer">
                        📷 {o.uploadDishImgBtn}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => handleDishPhotoUpload(e.target.files?.[0])}
                        />
                      </label>
                    </div>
                    <input
                      value={draftDishImage}
                      onChange={(e) => setDraftDishImage(e.target.value)}
                      placeholder={o.pasteDishImgPlaceholder}
                      className="w-full p-2 border border-[#e7e9e2] rounded-[9px] text-[12px]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11.5px] font-semibold mb-1">
                      {o.dishNameLabel}
                    </label>
                    <input
                      value={draftDishName}
                      onChange={(e) => setDraftDishName(e.target.value)}
                      placeholder={o.dishNamePlaceholder}
                      className="w-full p-2 border border-[#e7e9e2] rounded-[9px] text-[12.5px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11.5px] font-semibold mb-1">
                      {o.dishPriceLabel}
                    </label>
                    <input
                      type="number"
                      value={draftDishPrice}
                      onChange={(e) => setDraftDishPrice(e.target.value)}
                      className="w-full p-2 border border-[#e7e9e2] rounded-[9px] text-[12.5px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11.5px] font-semibold mb-1">
                      {o.dishCategoryLabel}
                    </label>
                    <select
                      value={draftDishCategory}
                      onChange={(e) => setDraftDishCategory(e.target.value)}
                      className="w-full p-2 border border-[#e7e9e2] rounded-[9px] text-[12.5px] bg-white"
                    >
                      <option value="Thali">Thali</option>
                      <option value="Snacks">Snacks</option>
                      <option value="Veg">Veg</option>
                      <option value="Non-Veg">Non-Veg</option>
                      <option value="Specials">Specials</option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  <label className="flex items-center gap-2 text-[12.5px] font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftDishSpecial}
                      onChange={(e) => setDraftDishSpecial(e.target.checked)}
                      className="accent-[#617947]"
                    />
                    <span>{o.markSpecialLabel}</span>
                  </label>
                  <button
                    type="button"
                    onClick={addDraftDishToList}
                    className="px-4 py-1.5 rounded-full bg-[#edf1e6] hover:bg-[#e2e9d6] border border-[#c6d3b6] text-[#617947] text-[12px] font-bold cursor-pointer"
                  >
                    {o.addAnotherDishBtn}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-semibold mb-1">
                  {o.todaysSpecialPreviewLabel}
                </label>
                <input
                  value={todaysSpecial || autoSpecialSummary}
                  onChange={(e) => setTodaysSpecial(e.target.value)}
                  placeholder={o.todaysSpecialCustomPlaceholder}
                  className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] bg-white text-[13px]"
                />
              </div>
            </div>
          </>

        {/* Admin-Issued Promo Code for First 6 Months Free (₹0) */}
        <div className="p-4 sm:p-5 rounded-[16px] border border-[#c6d3b6] bg-[#f8faf4] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[13.5px] font-bold text-[#202b24]">{promoText.title}</div>
              <p className="text-[12.5px] text-[#536058] m-0 mt-0.5">{promoText.subtitle}</p>
            </div>
            {appliedPromoCode && (
              <span className="px-3 py-1 rounded-full bg-[#edf1e6] border border-[#c6d3b6] text-[#4f6439] text-[12px] font-extrabold">
                ₹0 FREE · {appliedPromoCode}
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              value={promoInput}
              onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
              placeholder={promoText.placeholder}
              disabled={Boolean(appliedPromoCode) || checkingPromo}
              className="flex-1 min-w-[210px] p-2.5 border border-[#c6d3b6] rounded-[10px] text-[13px] font-mono uppercase bg-white"
            />
            {appliedPromoCode ? (
              <button
                type="button"
                onClick={handleClearPromoCode}
                className="px-4 py-2 rounded-[10px] border border-[#e7b9b2] bg-[#fdf2f0] text-[#a73c31] text-[12.5px] font-bold cursor-pointer"
              >
                {promoText.removeBtn}
              </button>
            ) : (
              <button
                type="button"
                disabled={checkingPromo}
                onClick={handleApplyPromoCode}
                className="px-4 py-2 rounded-[10px] bg-[#edf1e6] hover:bg-[#e1e8d5] border border-[#c6d3b6] text-[#4f6439] text-[12.5px] font-bold cursor-pointer disabled:opacity-60"
              >
                {checkingPromo ? promoText.applyingBtn : promoText.applyBtn}
              </button>
            )}
          </div>
          {promoFeedback && (
            <div className="text-[12.5px] font-bold text-[#4f6439]">✓ {promoFeedback}</div>
          )}
          {promoError && (
            <div className="text-[12.5px] font-semibold text-[#a73c31]">{promoError}</div>
          )}
        </div>

        {error && (
          <div className="p-3 rounded-[11px] bg-[#fdf2f0] border border-[#e7b9b2] text-[#a73c31] text-[13px]">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3.5 px-6 rounded-full bg-[#617947] hover:bg-[#4f6439] text-white font-bold text-[14.5px] cursor-pointer disabled:opacity-60 transition shadow-[0_10px_24px_rgba(97,121,71,0.24)]"
        >
          {submitting
            ? o.submittingBtn
            : appliedPromoCode
            ? promoText.freeSubmitBtn
            : o.submitFirstPlanBtn}
        </button>
      </form>
    </section>
  );
}
