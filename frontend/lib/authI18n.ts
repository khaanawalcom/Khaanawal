import { LangCode } from "./i18n";

export interface AuthTranslation {
  accessEyebrowPrefix: string;
  roleClient: string;
  roleVendor: string;
  roleAdmin: string;
  titleClient: string;
  titleVendor: string;
  titleAdmin: string;
  tabLogin: string;
  tabVendorSignup: string;
  tabClientSignup: string;
  adminLoginBanner: string;
  sentForApprovalBadge: string;
  attachedFoodSafetyPrefix: string;
  goToVendorLoginBtn: string;
  closeBtn: string;
  pendingApprovalFallbackMsg: string;
  labelVendorEmailPhone: string;
  labelAdminEmailPhone: string;
  labelClientEmailPhone: string;
  placeholderVendorId: string;
  placeholderAdminId: string;
  placeholderClientId: string;
  labelPassword: string;
  placeholderPassword: string;
  signingInBtn: string;
  openShopDashboardBtn: string;
  openAdminPanelBtn: string;
  loginAsClientBtn: string;
  demoClientPrefix: string;
  fillClientBtn: string;
  demoVendorHeading: string;
  demoAdminPrefix: string;
  fillAdminBtn: string;
  fullNameLabel: string;
  fullNamePlaceholder: string;
  mobileLabel: string;
  mobilePlaceholder: string;
  emailLabel: string;
  optionalTag: string;
  emailPlaceholder: string;
  signupPasswordLabel: string;
  signupPasswordPlaceholder: string;
  cityLabel: string;
  dobLabel: string;
  mealTypeLabel: string;
  pureVeg: string;
  nonVeg: string;
  vegNonVeg: string;
  shopNameLabel: string;
  shopNamePlaceholder: string;
  areaLabel: string;
  areaPlaceholder: string;
  shopAddressLabel: string;
  shopAddressPlaceholder: string;
  kycHeading: string;
  fssaiNumberLabel: string;
  fssaiNumberPlaceholder: string;
  foodSafetyDocLabel: string;
  changeFssaiBtn: string;
  uploadFssaiBtn: string;
  panLabel: string;
  changePanBtn: string;
  uploadPanBtn: string;
  panPlaceholder: string;
  panAttachedPrefix: string;
  aadhaarLabel: string;
  changeAadhaarBtn: string;
  uploadAadhaarBtn: string;
  aadhaarPlaceholder: string;
  aadhaarAttachedPrefix: string;
  tierSelfTitle: string;
  tierSelfDesc: string;
  tierTeamTitle: string;
  tierTeamDesc: string;
  mandatoryBold: string;
  notHotelConfirmText: string;
  termsConfirmText: string;
  submittingBtn: string;
  vendorSubmitBtn: string;
  createClientAccountBtn: string;
  docTooLargeErr: string;
  docReadErr: string;
  docAttachErr: string;
  loginFailedErr: string;
  signupFailedErr: string;
  razorpayTitle: string;
  razorpayTeamSetup: string;
  razorpaySelfSubmit: string;
  razorpayFeeWord: string;
}

export const AUTH_I18N: Record<LangCode, AuthTranslation> = {
  en: {
    accessEyebrowPrefix: "Khaanawal Access",
    roleClient: "Client",
    roleVendor: "Vendor",
    roleAdmin: "Admin",
    titleClient: "A little taste of home",
    titleVendor: "Vendor Shop Portal",
    titleAdmin: "Admin Governance Portal",
    tabLogin: "Log In",
    tabVendorSignup: "List your Khaanawal (Sign Up)",
    tabClientSignup: "Create Client Account",
    adminLoginBanner: "Authorized Administrator Log In",
    sentForApprovalBadge: "Sent for Admin Approval",
    attachedFoodSafetyPrefix: "Attached Food Safety Doc:",
    goToVendorLoginBtn: "Go to Vendor Log In →",
    closeBtn: "Close",
    pendingApprovalFallbackMsg:
      "Registration fee (₹200) received and your Khaanawal account is created! Log in now to select 6 Months (₹1,000) or 1 Year (₹2,000) plan and complete setup.",
    labelVendorEmailPhone: "Owner Email or Mobile",
    labelAdminEmailPhone: "Admin Email or Mobile",
    labelClientEmailPhone: "Email or Mobile Number",
    placeholderVendorId: "email@example.com or +9198XXXXXXXX",
    placeholderAdminId: "admin@khaanawal.com",
    placeholderClientId: "email@example.com or +9198XXXXXXXX",
    labelPassword: "Password",
    placeholderPassword: "Enter your password",
    signingInBtn: "Signing in...",
    openShopDashboardBtn: "Open My Shop Dashboard →",
    openAdminPanelBtn: "Open Admin Panel →",
    loginAsClientBtn: "Log In as Client →",
    demoClientPrefix: "Demo Client:",
    fillClientBtn: "Fill Client",
    demoVendorHeading: "Quick Demo Approved Shop Owners (password: khanawal123)",
    demoAdminPrefix: "Demo Admin:",
    fillAdminBtn: "Fill Admin",
    fullNameLabel: "Full Name *",
    fullNamePlaceholder: "e.g. Sunita Deshmukh",
    mobileLabel: "Mobile Number *",
    mobilePlaceholder: "+91 98XXXXXXXX",
    emailLabel: "Email",
    optionalTag: "(optional)",
    emailPlaceholder: "name@example.com",
    signupPasswordLabel: "Password * (min 8 chars, letters + numbers)",
    signupPasswordPlaceholder: "Create strong password",
    cityLabel: "City",
    dobLabel: "Date of Birth",
    mealTypeLabel: "Meal Type",
    pureVeg: "Pure Veg",
    nonVeg: "Non-Veg",
    vegNonVeg: "Veg & Non-Veg",
    shopNameLabel: "Khaanawal / Shop Name *",
    shopNamePlaceholder: "e.g. Asli Khaanawal",
    areaLabel: "Area / Locality *",
    areaPlaceholder: "e.g. Kothrud",
    shopAddressLabel: "Shop Address",
    shopAddressPlaceholder: "Lane, landmark, pin code",
    kycHeading: "Required KYC & Food Safety Documents *",
    fssaiNumberLabel: "FSSAI / Food Safety License Number",
    fssaiNumberPlaceholder: "e.g. FSSAI-MH-21524098001122",
    foodSafetyDocLabel: "Food Safety Document (PDF / Photo)",
    changeFssaiBtn: "Change FSSAI Doc",
    uploadFssaiBtn: "+ Upload FSSAI Doc",
    panLabel: "PAN Card (Number & File) *",
    changePanBtn: "Change PAN",
    uploadPanBtn: "+ Upload PAN Card",
    panPlaceholder: "PAN Number (e.g. ABCDE1234F)",
    panAttachedPrefix: "PAN Attached:",
    aadhaarLabel: "Aadhaar Card (Number & File) *",
    changeAadhaarBtn: "Change Aadhaar",
    uploadAadhaarBtn: "+ Upload Aadhaar Card",
    aadhaarPlaceholder: "Aadhaar Number (e.g. 1234 5678 9012)",
    aadhaarAttachedPrefix: "Aadhaar Attached:",
    tierSelfTitle: "6 Months Plan · ₹1,000",
    tierSelfDesc: "Full Khaanawal listing & orders for 6 months (180 days)",
    tierTeamTitle: "1 Year Plan · ₹2,000",
    tierTeamDesc: "Full year Khaanawal listing & orders (365 days)",
    mandatoryBold: "Mandatory:",
    notHotelConfirmText: "My shop is a genuine homely Khaanawal (Not a Hotel or Restaurant).",
    termsConfirmText: "I accept Terms & Conditions. Account activates after Admin approval.",
    submittingBtn: "Submitting...",
    vendorSubmitBtn: "Pay ₹200 Registration & Sign Up →",
    createClientAccountBtn: "Create Client Account →",
    docTooLargeErr: "Document size must be under 2 MB.",
    docReadErr: "Could not read document.",
    docAttachErr: "Failed to attach document.",
    loginFailedErr: "Login failed",
    signupFailedErr: "Sign up failed",
    razorpayTitle: "Khaanawal Vendor Onboarding",
    razorpayTeamSetup: "Team Setup",
    razorpaySelfSubmit: "Self Submit",
    razorpayFeeWord: "Fee",
  },
  mr: {
    accessEyebrowPrefix: "खानावळ प्रवेश",
    roleClient: "ग्राहक",
    roleVendor: "विक्रेता",
    roleAdmin: "अ‍ॅडमिन",
    titleClient: "घरगुती जेवणाची अस्सल चव",
    titleVendor: "खानावळ दुकान पोर्टल",
    titleAdmin: "अ‍ॅडमिन व्यवस्थापन पोर्टल",
    tabLogin: "लॉग इन",
    tabVendorSignup: "खानावळ नोंदणी (साइन अप)",
    tabClientSignup: "ग्राहक खाते तयार करा",
    adminLoginBanner: "अधिकृत अ‍ॅडमिन लॉग इन",
    sentForApprovalBadge: "अ‍ॅडमिन मंजुरीसाठी पाठवले",
    attachedFoodSafetyPrefix: "जोडलेले अन्न सुरक्षा कागदपत्र:",
    goToVendorLoginBtn: "विक्रेता लॉग इनकडे जा →",
    closeBtn: "बंद करा",
    pendingApprovalFallbackMsg:
      "₹200 नोंदणी शुल्क पूर्ण झाले व तुमचे खानावळ खाते तयार झाले आहे! आता लॉग इन करून ६ महिने (₹1,000) किंवा १ वर्ष (₹2,000) प्लॅन निवडा.",
    labelVendorEmailPhone: "मालकाचा ईमेल किंवा मोबाईल",
    labelAdminEmailPhone: "अ‍ॅडमिन ईमेल किंवा मोबाईल",
    labelClientEmailPhone: "ईमेल किंवा मोबाईल नंबर",
    placeholderVendorId: "email@example.com किंवा +9198XXXXXXXX",
    placeholderAdminId: "admin@khaanawal.com",
    placeholderClientId: "email@example.com किंवा +9198XXXXXXXX",
    labelPassword: "पासवर्ड",
    placeholderPassword: "तुमचा पासवर्ड टाका",
    signingInBtn: "लॉग इन होत आहे...",
    openShopDashboardBtn: "माझ्या दुकानाचा डॅशबोर्ड उघडा →",
    openAdminPanelBtn: "अ‍ॅडमिन पॅनेल उघडा →",
    loginAsClientBtn: "ग्राहक म्हणून लॉग इन करा →",
    demoClientPrefix: "डेमो ग्राहक:",
    fillClientBtn: "ग्राहक भरा",
    demoVendorHeading: "डेमो मंजूर दुकान मालक (पासवर्ड: khanawal123)",
    demoAdminPrefix: "डेमो अ‍ॅडमिन:",
    fillAdminBtn: "अ‍ॅडमिन भरा",
    fullNameLabel: "पूर्ण नाव *",
    fullNamePlaceholder: "उदा. सुनीता देशमुख",
    mobileLabel: "मोबाईल नंबर *",
    mobilePlaceholder: "+91 98XXXXXXXX",
    emailLabel: "ईमेल",
    optionalTag: "(पर्यायी)",
    emailPlaceholder: "name@example.com",
    signupPasswordLabel: "पासवर्ड * (किमान ८ अक्षरे व अंक)",
    signupPasswordPlaceholder: "मजबूत पासवर्ड तयार करा",
    cityLabel: "शहर",
    dobLabel: "जन्मतारीख",
    mealTypeLabel: "जेवणाचा प्रकार",
    pureVeg: "शुद्ध शाकाहारी",
    nonVeg: "मांसाहारी",
    vegNonVeg: "शाकाहारी आणि मांसाहारी",
    shopNameLabel: "खानावळ / दुकानाचे नाव *",
    shopNamePlaceholder: "उदा. अस्सल खानावळ",
    areaLabel: "परिसर / भाग *",
    areaPlaceholder: "उदा. कोथरूड",
    shopAddressLabel: "दुकानाचा पत्ता",
    shopAddressPlaceholder: "गल्ली, जवळची खूण, पिन कोड",
    kycHeading: "आवश्यक KYC व अन्न सुरक्षा कागदपत्रे *",
    fssaiNumberLabel: "FSSAI / अन्न सुरक्षा परवाना क्रमांक",
    fssaiNumberPlaceholder: "उदा. FSSAI-MH-21524098001122",
    foodSafetyDocLabel: "अन्न सुरक्षा कागदपत्र (PDF / फोटो)",
    changeFssaiBtn: "FSSAI बदला",
    uploadFssaiBtn: "+ FSSAI अपलोड करा",
    panLabel: "पॅन कार्ड (क्रमांक व फाइल) *",
    changePanBtn: "PAN बदला",
    uploadPanBtn: "+ PAN कार्ड अपलोड करा",
    panPlaceholder: "PAN क्रमांक (उदा. ABCDE1234F)",
    panAttachedPrefix: "PAN जोडले:",
    aadhaarLabel: "आधार कार्ड (क्रमांक व फाइल) *",
    changeAadhaarBtn: "आधार बदला",
    uploadAadhaarBtn: "+ आधार कार्ड अपलोड करा",
    aadhaarPlaceholder: "आधार क्रमांक (उदा. 1234 5678 9012)",
    aadhaarAttachedPrefix: "आधार जोडले:",
    tierSelfTitle: "६ महिने प्लॅन · ₹1,000",
    tierSelfDesc: "६ महिन्यांसाठी संपूर्ण खानावळ लिस्टिंग व ऑर्डर सुविधा",
    tierTeamTitle: "१ वर्ष प्लॅन · ₹2,000",
    tierTeamDesc: "संपूर्ण १ वर्षासाठी लिस्टिंग व ऑर्डर सुविधा",
    mandatoryBold: "अनिवार्य:",
    notHotelConfirmText: "माझे दुकान अस्सल घरगुती खानावळ आहे (हॉटेल किंवा रेस्टॉरंट नाही).",
    termsConfirmText: "मला नियम व अटी मान्य आहेत. अ‍ॅडमिन मंजुरीनंतर खाते सक्रिय होईल.",
    submittingBtn: "सबमिट होत आहे...",
    vendorSubmitBtn: "₹200 नोंदणी शुल्क भरा व साइन अप करा →",
    createClientAccountBtn: "ग्राहक खाते तयार करा →",
    docTooLargeErr: "कागदपत्राचा आकार २ MB पेक्षा कमी असावा.",
    docReadErr: "कागदपत्र वाचता आले नाही.",
    docAttachErr: "कागदपत्र जोडता आले नाही.",
    loginFailedErr: "लॉग इन अयशस्वी झाले",
    signupFailedErr: "नोंदणी अयशस्वी झाली",
    razorpayTitle: "खानावळ विक्रेता नोंदणी",
    razorpayTeamSetup: "टीम सेटअप",
    razorpaySelfSubmit: "स्वतः सबमिट",
    razorpayFeeWord: "शुल्क",
  },
  hi: {
    accessEyebrowPrefix: "खानावळ प्रवेश",
    roleClient: "ग्राहक",
    roleVendor: "विक्रेता",
    roleAdmin: "एडमिन",
    titleClient: "घर के खाने का असली स्वाद",
    titleVendor: "खानावळ दुकान पोर्टल",
    titleAdmin: "एडमिन प्रबंधन पोर्टल",
    tabLogin: "लॉग इन",
    tabVendorSignup: "अपनी खानावळ जोड़ें (साइन अप)",
    tabClientSignup: "ग्राहक अकाउंट बनाएं",
    adminLoginBanner: "अधिकृत एडमिन लॉग इन",
    sentForApprovalBadge: "एडमिन स्वीकृति के लिए भेजा गया",
    attachedFoodSafetyPrefix: "संलग्न फ़ूड सेफ्टी दस्तावेज़:",
    goToVendorLoginBtn: "विक्रेता लॉग इन पर जाएं →",
    closeBtn: "बंद करें",
    pendingApprovalFallbackMsg:
      "₹200 पंजीकरण शुल्क प्राप्त हुआ और आपका खानावळ अकाउंट बन गया है! अब लॉग इन करके 6 महीने (₹1,000) या 1 साल (₹2,000) का प्लान चुनें।",
    labelVendorEmailPhone: "मालिक का ईमेल या मोबाइल",
    labelAdminEmailPhone: "एडमिन ईमेल या मोबाइल",
    labelClientEmailPhone: "ईमेल या मोबाइल नंबर",
    placeholderVendorId: "email@example.com या +9198XXXXXXXX",
    placeholderAdminId: "admin@khaanawal.com",
    placeholderClientId: "email@example.com या +9198XXXXXXXX",
    labelPassword: "पासवर्ड",
    placeholderPassword: "अपना पासवर्ड दर्ज करें",
    signingInBtn: "लॉग इन हो रहा है...",
    openShopDashboardBtn: "मेरी दुकान का डैशबोर्ड खोलें →",
    openAdminPanelBtn: "एडमिन पैनल खोलें →",
    loginAsClientBtn: "ग्राहक के रूप में लॉग इन करें →",
    demoClientPrefix: "डेमो ग्राहक:",
    fillClientBtn: "ग्राहक भरें",
    demoVendorHeading: "डेमो स्वीकृत दुकान मालिक (पासवर्ड: khanawal123)",
    demoAdminPrefix: "डेमो एडमिन:",
    fillAdminBtn: "एडमिन भरें",
    fullNameLabel: "पूरा नाम *",
    fullNamePlaceholder: "जैसे: सुनीता देशमुख",
    mobileLabel: "मोबाइल नंबर *",
    mobilePlaceholder: "+91 98XXXXXXXX",
    emailLabel: "ईमेल",
    optionalTag: "(वैकल्पिक)",
    emailPlaceholder: "name@example.com",
    signupPasswordLabel: "पासवर्ड * (कम से कम 8 अक्षर व अंक)",
    signupPasswordPlaceholder: "मजबूत पासवर्ड बनाएं",
    cityLabel: "शहर",
    dobLabel: "जन्म तिथि",
    mealTypeLabel: "भोजन का प्रकार",
    pureVeg: "शुद्ध शाकाहारी",
    nonVeg: "मांसाहारी",
    vegNonVeg: "शाकाहारी और मांसाहारी",
    shopNameLabel: "खानावळ / दुकान का नाम *",
    shopNamePlaceholder: "जैसे: असली खानावळ",
    areaLabel: "इलाका / क्षेत्र *",
    areaPlaceholder: "जैसे: कोथरूड",
    shopAddressLabel: "दुकान का पता",
    shopAddressPlaceholder: "गली, लैंडमार्क, पिन कोड",
    kycHeading: "आवश्यक KYC और फ़ूड सेफ्टी दस्तावेज़ *",
    fssaiNumberLabel: "FSSAI / फ़ूड सेफ्टी लाइसेंस नंबर",
    fssaiNumberPlaceholder: "जैसे: FSSAI-MH-21524098001122",
    foodSafetyDocLabel: "फ़ूड सेफ्टी दस्तावेज़ (PDF / फोटो)",
    changeFssaiBtn: "FSSAI बदलें",
    uploadFssaiBtn: "+ FSSAI अपलोड करें",
    panLabel: "पैन कार्ड (नंबर और फ़ाइल) *",
    changePanBtn: "PAN बदलें",
    uploadPanBtn: "+ PAN कार्ड अपलोड करें",
    panPlaceholder: "PAN नंबर (जैसे: ABCDE1234F)",
    panAttachedPrefix: "PAN संलग्न:",
    aadhaarLabel: "आधार कार्ड (नंबर और फ़ाइल) *",
    changeAadhaarBtn: "आधार बदलें",
    uploadAadhaarBtn: "+ आधार कार्ड अपलोड करें",
    aadhaarPlaceholder: "आधार नंबर (जैसे: 1234 5678 9012)",
    aadhaarAttachedPrefix: "आधार संलग्न:",
    tierSelfTitle: "6 महीने का प्लान · ₹1,000",
    tierSelfDesc: "6 महीनों के लिए पूर्ण खानावळ लिस्टिंग और ऑर्डर प्रबंधन",
    tierTeamTitle: "1 साल का प्लान · ₹2,000",
    tierTeamDesc: "पूरे 1 साल के लिए लिस्टिंग और ऑर्डर प्रबंधन",
    mandatoryBold: "अनिवार्य:",
    notHotelConfirmText: "मेरी दुकान एक असली घरेलू खानावळ है (कोई होटल या रेस्टोरेंट नहीं)।",
    termsConfirmText: "मैं नियम और शर्तें स्वीकार करता हूँ। एडमिन की मंजूरी के बाद अकाउंट सक्रिय होगा।",
    submittingBtn: "सबमिट हो रहा है...",
    vendorSubmitBtn: "₹200 पंजीकरण शुल्क दें व साइन अप करें →",
    createClientAccountBtn: "ग्राहक अकाउंट बनाएं →",
    docTooLargeErr: "दस्तावेज़ का आकार 2 MB से कम होना चाहिए।",
    docReadErr: "दस्तावेज़ पढ़ा नहीं जा सका।",
    docAttachErr: "दस्तावेज़ संलग्न नहीं हो सका।",
    loginFailedErr: "लॉग इन विफल रहा",
    signupFailedErr: "साइन अप विफल रहा",
    razorpayTitle: "खानावळ विक्रेता पंजीकरण",
    razorpayTeamSetup: "टीम सेटअप",
    razorpaySelfSubmit: "स्वयं सबमिट",
    razorpayFeeWord: "शुल्क",
  },
};
