"use client";

import { useState } from "react";
import ShiftHoursEditor from "@/components/ShiftHoursEditor";
import VendorKycAndTierFields, {
  VendorKycTierValues,
} from "@/components/VendorKycAndTierFields";
import VendorMapPicker from "@/components/VendorMapPicker";
import { apiFetch } from "@/lib/api";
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
  onPayFeeApproved?: () => Promise<void>;
}

const ONBOARD_I18N: Record<
  LangCode,
  {
    stepEyebrow: string;
    chooseModeTitle: string;
    chooseModeSub: string;
    selfTitle: string;
    selfPrice: string;
    selfBadge: string;
    selfDesc: string;
    selfBullets: string[];
    teamTitle: string;
    teamPrice: string;
    teamBadge: string;
    teamDesc: string;
    teamBullets: string[];
    testTitle: string;
    testPrice: string;
    testBadge: string;
    testDesc: string;
    testBullets: string[];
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
    paymentSummaryTitle: string;
    paymentRefLabel: string;
    paymentRefPlaceholder: string;
    submitSelfBtn: string;
    submitTeamBtn: string;
    submitTestBtn: string;
    submittingBtn: string;
    waitingEyebrow: string;
    waitingTitleSelf: string;
    waitingTitleTeam: string;
    waitingDescSelf: string;
    waitingDescTeam: string;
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
    chooseModeTitle: "Choose How You Want to Set Up Your Khanaval",
    chooseModeSub: "Select Self Fill or Fill by Our Team",
    selfTitle: "Option 1 · Self Fill",
    selfPrice: "₹500",
    selfBadge: "DIY Complete Setup + Admin Verification",
    selfDesc: "Complete your shop profile, photos & menu yourself.",
    selfBullets: [
      "Upload FSSAI, PAN & Aadhaar",
      "Dashboard opens after Admin approval",
    ],
    teamTitle: "Option 2 · Fill by Our Team",
    teamPrice: "₹1,500",
    teamBadge: "Team Khanaval Assisted Setup",
    teamDesc: "Upload KYC docs only — Team Khanaval sets up everything.",
    teamBullets: [
      "Upload FSSAI, PAN & Aadhaar only",
      "Our team fills profile, photos & menu",
    ],
    testTitle: "Option 3 · Live Test",
    testPrice: "₹1",
    testBadge: "Live Payment Test Card",
    testDesc: "Pay ₹1 via Razorpay to verify live payment checkout.",
    testBullets: [
      "₹1 live Razorpay test charge",
      "Instant checkout & verification check",
    ],
    selectedLabel: "Selected",
    step2ShopProfile: "2. Kitchen Profile, Contact & Serving Shifts",
    step3MediaGallery: "3. Shop Cover Photo (Required *) & Kitchen Gallery",
    step4MapCoords: "4. Discovery Map Pin, Google Maps & Travel Info",
    step5MenuDishes: "5. Your Dishes, Dish Photos & Today’s Special",
    shopNameLabel: "Khanaval / Company Name *",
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
    paymentSummaryTitle: "Registration Fee & Payment Confirmation",
    paymentRefLabel: "UPI / Payment Reference (optional in testing mode)",
    paymentRefPlaceholder: "e.g. UPI Ref / Transaction ID",
    submitSelfBtn: "Submit for Complete Setup",
    submitTeamBtn: "Pay ₹1,500 & Send to Team Khanaval →",
    submitTestBtn: "Pay ₹1 & Test Live Payment →",
    submittingBtn: "Submitting...",
    waitingEyebrow: "Verification & Setup Status",
    waitingTitleSelf: "Self-Fill Application Under Admin Review",
    waitingTitleTeam: "Team Khanaval Setup & Payment Verification in Progress",
    waitingDescSelf:
      "Your ₹500 registration, KYC documents, and full shop details are submitted. Once Admin verifies everything and approves your shop, you will get full access to your Vendor Dashboard.",
    waitingDescTeam:
      "Your ₹1,500 Team Setup request and FSSAI / PAN / Aadhaar documents are received. After Admin checks your payment details, Team Khanaval will fill all details on your dashboard and approve your account so you can log in!",
    planLabel: "Selected Option",
    paymentStatusLabel: "Fee & Payment",
    kycChecklistLabel: "Submitted KYC Documents",
    fssaiDocWord: "FSSAI / Food Safety",
    panDocWord: "PAN Card",
    aadhaarDocWord: "Aadhaar Card",
    refreshBtn: "↻ Check Approval Status",
    editResubmitBtn: "Edit / Update Submission",
    approvedFeeTitle: "Application Approved — Unlock Your Dashboard",
    approvedFeeDesc:
      "Admin approved your verification! Confirm your fee to unlock full Vendor Dashboard access and go LIVE.",
    payAndUnlockBtn: "Confirm Fee & Open Full Dashboard →",
  },
  mr: {
    stepEyebrow: "विक्रेता नोंदणी व सेटअप",
    chooseModeTitle: "तुमची खानावळ कशी सेट करायची ते निवडा",
    chooseModeSub: "Self Fill किंवा Fill by Our Team निवडा",
    selfTitle: "पर्याय १ · स्वतः भरा (Self Fill)",
    selfPrice: "₹500",
    selfBadge: "संपूर्ण सेटअप स्वतः + अ‍ॅडमिन पडताळणी",
    selfDesc: "दुकानाची माहिती, फोटो आणि मेनू स्वतः भरा.",
    selfBullets: [
      "FSSAI, PAN व आधार अपलोड करा",
      "अ‍ॅडमिन मंजुरीनंतर डॅशबोर्ड सुरू होईल",
    ],
    teamTitle: "पर्याय २ · टीम खानावळकडून भरून घ्या",
    teamPrice: "₹1,500",
    teamBadge: "टीम खानावळ सहाय्यक सेटअप",
    teamDesc: "फक्त KYC अपलोड करा — बाकी सर्व टीम खानावळ भरेल.",
    teamBullets: [
      "फक्त FSSAI, PAN व आधार अपलोड करा",
      "प्रोफाइल, फोटो व मेनू आमची टीम भरेल",
    ],
    testTitle: "पर्याय ३ · लाईव्ह टेस्ट",
    testPrice: "₹1",
    testBadge: "लाईव्ह पेमेंट टेस्ट कार्ड",
    testDesc: "लाईव्ह Razorpay पेमेंट तपासण्यासाठी फक्त ₹1 भरा.",
    testBullets: [
      "₹1 लाईव्ह Razorpay चाचणी शुल्क",
      "त्वरित पेमेंट व पडताळणी चाचणी",
    ],
    selectedLabel: "निवडलेले",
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
    paymentSummaryTitle: "नोंदणी शुल्क आणि पेमेंट तपशील",
    paymentRefLabel: "UPI / पेमेंट संदर्भ क्रमांक (टेस्टिंग मोडमध्ये पर्यायी)",
    paymentRefPlaceholder: "उदा. UPI Ref / Transaction ID",
    submitSelfBtn: "संपूर्ण सेटअपसाठी सबमिट करा",
    submitTeamBtn: "₹1,500 भरा व टीम खानावळकडे पाठवा →",
    submitTestBtn: "₹1 भरा व लाईव्ह पेमेंट तपासा →",
    submittingBtn: "पाठवत आहे...",
    waitingEyebrow: "पडताळणी व सेटअप स्थिती",
    waitingTitleSelf: "Self-Fill अर्ज अ‍ॅडमिन पडताळणीखाली आहे",
    waitingTitleTeam: "टीम खानावळ सेटअप व पेमेंट पडताळणी सुरू आहे",
    waitingDescSelf:
      "तुमचे ₹500 नोंदणी शुल्क, KYC कागदपत्रे आणि दुकानाची संपूर्ण माहिती प्राप्त झाली आहे. अ‍ॅडमिन मंजुरीनंतर पूर्ण डॅशबोर्ड सुरू होईल.",
    waitingDescTeam:
      "तुमची ₹1,500 टीम सेटअप विनंती आणि FSSAI / PAN / आधार कागदपत्रे प्राप्त झाली आहेत. अ‍ॅडमिन पेमेंट तपासून टीम खानावळ सर्व माहिती भरेल व लॉगिनसाठी मंजुरी देईल.",
    planLabel: "निवडलेला पर्याय",
    paymentStatusLabel: "शुल्क व पेमेंट",
    kycChecklistLabel: "सबमिट केलेली KYC कागदपत्रे",
    fssaiDocWord: "FSSAI / अन्न सुरक्षा",
    panDocWord: "पॅन कार्ड",
    aadhaarDocWord: "आधार कार्ड",
    refreshBtn: "↻ मंजुरी स्थिती तपासा",
    editResubmitBtn: "माहिती बदला / पुन्हा पाठवा",
    approvedFeeTitle: "अर्ज मंजूर झाला — डॅशबोर्ड सुरू करा",
    approvedFeeDesc:
      "अ‍ॅडमिनने तुमची पडताळणी मंजूर केली आहे! पूर्ण विक्रेता डॅशबोर्ड सुरू करण्यासाठी शुल्क निश्चित करा.",
    payAndUnlockBtn: "शुल्क निश्चित करा व डॅशबोर्ड उघडा →",
  },
  hi: {
    stepEyebrow: "विक्रेता पंजीकरण और सेटअप",
    chooseModeTitle: "अपनी खानावळ सेट करने का तरीका चुनें",
    chooseModeSub: "Self Fill या Fill by Our Team चुनें",
    selfTitle: "विकल्प 1 · स्वयं भरें (Self Fill)",
    selfPrice: "₹500",
    selfBadge: "पूर्ण सेटअप स्वयं + एडमिन सत्यापन",
    selfDesc: "दुकान प्रोफ़ाइल, फ़ोटो और मेन्यू स्वयं भरें।",
    selfBullets: [
      "FSSAI, PAN और आधार अपलोड करें",
      "एडमिन की मंजूरी के बाद डैशबोर्ड खुलेगा",
    ],
    teamTitle: "विकल्प 2 · टीम द्वारा भरें (Fill by Our Team)",
    teamPrice: "₹1,500",
    teamBadge: "टीम खानावळ सहायक सेटअप",
    teamDesc: "केवल KYC अपलोड करें — बाकी सब टीम खानावळ भरेगी।",
    teamBullets: [
      "केवल FSSAI, PAN और आधार अपलोड करें",
      "प्रोफ़ाइल, फ़ोटो और मेन्यू हमारी टीम भरेगी",
    ],
    testTitle: "विकल्प 3 · लाइव टेस्ट",
    testPrice: "₹1",
    testBadge: "लाइव पेमेंट टेस्ट कार्ड",
    testDesc: "लाइव Razorpay भुगतान जांचने के लिए ₹1 टेस्ट पेमेंट करें।",
    testBullets: [
      "₹1 लाइव Razorpay टेस्ट शुल्क",
      "तुरंत चेकआउट और सत्यापन जांच",
    ],
    selectedLabel: "चयनित",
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
    paymentSummaryTitle: "पंजीकरण शुल्क और भुगतान विवरण",
    paymentRefLabel: "UPI / भुगतान संदर्भ (टेस्टिंग मोड में वैकल्पिक)",
    paymentRefPlaceholder: "जैसे: UPI Ref / Transaction ID",
    submitSelfBtn: "पूर्ण सेटअप के लिए सबमिट करें",
    submitTeamBtn: "₹1,500 भुगतान करें व टीम खानावळ को भेजें →",
    submitTestBtn: "₹1 भुगतान करें व लाइव टेस्ट जांचें →",
    submittingBtn: "सबमिट हो रहा है...",
    waitingEyebrow: "सत्यापन और सेटअप स्थिति",
    waitingTitleSelf: "Self-Fill आवेदन एडमिन सत्यापन में है",
    waitingTitleTeam: "टीम खानावळ सेटअप और भुगतान जांच जारी है",
    waitingDescSelf:
      "आपका ₹500 पंजीकरण, KYC दस्तावेज़ और दुकान का पूरा विवरण मिल गया है। एडमिन द्वारा जांच और मंजूरी के बाद आपका पूरा डैशबोर्ड खुल जाएगा।",
    waitingDescTeam:
      "आपका ₹1,500 टीम सेटअप अनुरोध और FSSAI / PAN / आधार प्राप्त हो गए हैं। एडमिन द्वारा भुगतान देखने के बाद टीम खानावळ सभी विवरण भरेगी और लॉगिन मंजूरी देगी।",
    planLabel: "चयनित विकल्प",
    paymentStatusLabel: "शुल्क और भुगतान",
    kycChecklistLabel: "सबमिट किए गए KYC दस्तावेज़",
    fssaiDocWord: "FSSAI / फ़ूड सेफ्टी",
    panDocWord: "पैन कार्ड",
    aadhaarDocWord: "आधार कार्ड",
    refreshBtn: "↻ स्वीकृति स्थिति जांचें",
    editResubmitBtn: "विवरण बदलें / पुनः भेजें",
    approvedFeeTitle: "आवेदन स्वीकृत — डैशबोर्ड अनलॉक करें",
    approvedFeeDesc:
      "एडमिन ने आपका सत्यापन स्वीकृत कर दिया है! पूरा विक्रेता डैशबोर्ड खोलने के लिए शुल्क कन्फर्म करें।",
    payAndUnlockBtn: "शुल्क कन्फर्म करें व डैशबोर्ड खोलें →",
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
  const [selectedTier, setSelectedTier] = useState<"SELF_500" | "TEAM_1500" | "TEST_1">(
    shop.onboardingTier === "TEAM_1500"
      ? "TEAM_1500"
      : shop.onboardingTier === "TEST_1"
      ? "TEST_1"
      : "SELF_500"
  );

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
    onboardingTier: shop.onboardingTier === "TEAM_1500" ? "TEAM_1500" : "SELF_500",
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

    let finalDishes = [...dishes];
    if (selectedTier === "SELF_500") {
      if (!coverImage.trim()) {
        setError(o.coverPhotoRequiredErr);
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
        return;
      }
    }

    setSubmitting(true);
    try {
      const orderRes = await apiFetch<{
        paymentSkipped?: boolean;
        keyId?: string;
        orderId?: string;
        amount?: number;
        amountInr: number;
        currency?: string;
      }>("/api/payments/razorpay/vendor-order", {
        method: "POST",
        body: JSON.stringify({
          flow: "ONBOARDING",
          onboardingTier: selectedTier,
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
          title:
            selectedTier === "TEAM_1500"
              ? "Team Khanaval Assisted Setup"
              : selectedTier === "TEST_1"
              ? "Khanaval ₹1 Live Test"
              : "Khanaval Self Fill",
          description: `Registration Fee (₹${orderRes.amountInr})`,
          prefill: {
            name: name.trim(),
            contact: phone.trim(),
          },
          notes: {
            khanawalId: shop.id,
            onboardingTier: selectedTier,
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
          onboardingTier: selectedTier,
          licenseNumber: kyc.licenseNumber,
          foodSafetyDocName: kyc.foodSafetyDocName,
          foodSafetyDocUrl: kyc.foodSafetyDocUrl,
          panNumber: kyc.panNumber,
          panDocName: kyc.panDocName,
          panDocUrl: kyc.panDocUrl,
          aadhaarNumber: kyc.aadhaarNumber,
          aadhaarDocName: kyc.aadhaarDocName,
          aadhaarDocUrl: kyc.aadhaarDocUrl,
          ...(selectedTier === "SELF_500"
            ? {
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
              }
            : {}),
          ...paymentProof,
        }),
      });

      setEditingAgain(false);
      await onSubmitted();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to submit application.");
    } finally {
      setSubmitting(false);
    }
  }

  // Case A: Approved by Admin, waiting only for final fee confirmation
  if (shop.status === "APPROVED_FEE_PENDING" && onPayFeeApproved) {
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
            {shop.onboardingTier === "TEAM_1500"
              ? "Fill by Team Khanaval (₹1,500)"
              : shop.onboardingTier === "TEST_1"
              ? "Live Testing Card (₹1)"
              : "Self Fill (₹500)"}
          </span>
          <span className="font-bold text-[#617947]">₹{shop.feeAmount}</span>
        </div>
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
              await onPayFeeApproved();
            } catch (err: unknown) {
              setError(err instanceof Error ? err.message : "Payment failed.");
            } finally {
              setSubmitting(false);
            }
          }}
          className="px-6 py-3 rounded-full bg-[#617947] hover:bg-[#4f6439] text-white font-bold text-[14px] cursor-pointer disabled:opacity-60"
        >
          {submitting ? o.submittingBtn : o.payAndUnlockBtn}
        </button>
      </section>
    );
  }

  // Case B: Seller already submitted Self-Fill or Team-Fill and awaits Admin verification / setup
  if (hasAlreadySubmitted && !editingAgain) {
    const isTeam = shop.onboardingTier === "TEAM_1500";
    const isTest1 = shop.onboardingTier === "TEST_1";
    return (
      <section className="bg-white border border-[#e7e9e2] rounded-[22px] p-6 sm:p-8 max-w-3xl mx-auto space-y-5 shadow-[0_14px_38px_rgba(97,121,71,0.08)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#fff7ed] border border-[#f2cca8] text-[#9a4d17] text-[11.5px] font-bold uppercase tracking-wider">
            ⏳ {o.waitingEyebrow} · {shop.status}
          </span>
          <span className="px-3 py-1 rounded-full bg-[#edf1e6] text-[#617947] text-[12px] font-bold">
            {isTeam
              ? "👥 Fill by Our Team · ₹1,500"
              : isTest1
              ? "🧪 Live Test · ₹1"
              : "📝 Self Fill · ₹500"}
          </span>
        </div>

        <div>
          <h2 className="font-playfair font-bold text-[26px] sm:text-[30px] m-0">
            {isTeam ? o.waitingTitleTeam : o.waitingTitleSelf}
          </h2>
          <p className="text-[14px] text-[#536058] mt-2 mb-0 leading-[1.6]">
            {isTeam ? o.waitingDescTeam : o.waitingDescSelf}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px]">
          <div className="p-3.5 rounded-[12px] bg-[#fbfcf9] border border-[#e7e9e2]">
            <div className="text-[11px] font-bold uppercase text-[#738078]">{o.planLabel}</div>
            <div className="font-bold text-[#202b24] mt-1">
              {isTeam ? o.teamTitle : o.selfTitle}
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

  // Case C: Newly logged-in seller choosing between Option 1 (Self Fill ₹500) & Option 2 (Fill by Our Team ₹1,500)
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

      {/* Clear Plan Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => setSelectedTier("SELF_500")}
          className={`text-left p-5 rounded-[18px] border-2 transition cursor-pointer space-y-2.5 ${
            selectedTier === "SELF_500"
              ? "border-[#617947] bg-[#f4f7ef] shadow-[0_12px_28px_rgba(97,121,71,0.14)]"
              : "border-[#e7e9e2] bg-white hover:border-[#c6d3b6]"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#edf1e6] text-[#617947]">
              {o.selfBadge}
            </span>
            {selectedTier === "SELF_500" && (
              <span className="text-[11px] font-bold text-[#617947]">✓ {o.selectedLabel}</span>
            )}
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="font-playfair font-bold text-[21px] m-0 text-[#202b24]">
              {o.selfTitle}
            </h3>
            <span className="font-bold text-[22px] text-[#617947]">{o.selfPrice}</span>
          </div>
          <p className="text-[12.5px] text-[#536058] m-0 leading-[1.5]">{o.selfDesc}</p>
          <ul className="text-[12px] text-[#35423a] space-y-1 pl-4 m-0 list-disc">
            {o.selfBullets.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        </button>

        <button
          type="button"
          onClick={() => setSelectedTier("TEAM_1500")}
          className={`text-left p-5 rounded-[18px] border-2 transition cursor-pointer space-y-2.5 ${
            selectedTier === "TEAM_1500"
              ? "border-[#617947] bg-[#f4f7ef] shadow-[0_12px_28px_rgba(97,121,71,0.14)]"
              : "border-[#e7e9e2] bg-white hover:border-[#c6d3b6]"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#edf1e6] text-[#617947]">
              {o.teamBadge}
            </span>
            {selectedTier === "TEAM_1500" && (
              <span className="text-[11px] font-bold text-[#617947]">✓ {o.selectedLabel}</span>
            )}
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="font-playfair font-bold text-[21px] m-0 text-[#202b24]">
              {o.teamTitle}
            </h3>
            <span className="font-bold text-[22px] text-[#617947]">{o.teamPrice}</span>
          </div>
          <p className="text-[12.5px] text-[#536058] m-0 leading-[1.5]">{o.teamDesc}</p>
          <ul className="text-[12px] text-[#35423a] space-y-1 pl-4 m-0 list-disc">
            {o.teamBullets.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        </button>

        <button
          type="button"
          onClick={() => setSelectedTier("TEST_1")}
          className={`text-left p-5 rounded-[18px] border-2 transition cursor-pointer space-y-2.5 ${
            selectedTier === "TEST_1"
              ? "border-[#617947] bg-[#f4f7ef] shadow-[0_12px_28px_rgba(97,121,71,0.14)]"
              : "border-[#e7e9e2] bg-white hover:border-[#c6d3b6]"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#fff7ed] text-[#9a4d17]">
              {o.testBadge}
            </span>
            {selectedTier === "TEST_1" && (
              <span className="text-[11px] font-bold text-[#617947]">✓ {o.selectedLabel}</span>
            )}
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="font-playfair font-bold text-[21px] m-0 text-[#202b24]">
              {o.testTitle}
            </h3>
            <span className="font-bold text-[22px] text-[#617947]">{o.testPrice}</span>
          </div>
          <p className="text-[12.5px] text-[#536058] m-0 leading-[1.5]">{o.testDesc}</p>
          <ul className="text-[12px] text-[#35423a] space-y-1 pl-4 m-0 list-disc">
            {o.testBullets.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-[11px] bg-[#fdf2f0] border border-[#e7b9b2] text-[#a73c31] text-[13px]">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmitOnboarding} className="space-y-5">
        {/* 1. Reusable KYC Documents (FSSAI + PAN + Aadhaar) required for Self Fill & Team Fill; hidden for ₹1 Live Test */}
        {selectedTier !== "TEST_1" && (
          <VendorKycAndTierFields
            lang={lang}
            values={kyc}
            onChange={(patch) => setKyc((prev) => ({ ...prev, ...patch }))}
            onError={setError}
            showKyc={true}
            showTier={false}
          />
        )}

        {/* End-to-End Startup Form ONLY shown for Option 1: Self Fill (₹500) */}
        {selectedTier === "SELF_500" && (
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
        )}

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
            : selectedTier === "TEAM_1500"
            ? o.submitTeamBtn
            : selectedTier === "TEST_1"
            ? o.submitTestBtn
            : o.submitSelfBtn}
        </button>
      </form>
    </section>
  );
}
