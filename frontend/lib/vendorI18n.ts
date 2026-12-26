import { LangCode } from "./i18n";

export interface VendorTranslationStrings {
  checkingSession: string;
  signedInAs: string;
  signInAsVendorPrompt: string;
  switchAccount: string;
  ownerDashboard: string;
  myKhanawal: string;
  dashboardSubtitle: string;
  viewPublicShop: string;
  buzzer: string;
  spoken: string;
  onLabel: string;
  offLabel: string;
  spokenEnabledMsg: string;
  noShopTitle: string;
  noShopDesc: string;
  createShopBtn: string;
  shopStatus: string;
  feeLabel: string;
  reasonLabel: string;
  payFeeGoLive: string;
  incomingAlerts: string;
  autoRefreshNote: string;
  noPendingRequests: string;
  newRequest: string;
  arrival: string;
  customer: string;
  guest: string;
  noteLabel: string;
  total: string;
  acceptRequest: string;
  reject: string;
  editShopTitle: string;
  shopCoverPhoto: string;
  uploadFromDevice: string;
  pasteCoverUrl: string;
  galleryMediaTitle: string;
  uploadPhotoBtn: string;
  makeCover: string;
  pasteGalleryUrl: string;
  addUrlBtn: string;
  shopName: string;
  phoneNumber: string;
  cityLabel: string;
  areaLocality: string;
  mealType: string;
  pureVeg: string;
  nonVeg: string;
  vegNonVeg: string;
  highlightTag: string;
  distanceKmLabel: string;
  travelTimeMinLabel: string;
  mapPinTitle: string;
  mapPinHint: string;
  latitudeLabel: string;
  longitudeLabel: string;
  useGpsBtn: string;
  extractMapsBtn: string;
  fullAddress: string;
  aboutKitchen: string;
  servingHours: string;
  shift1RequiredLabel: string;
  shift2OptionalLabel: string;
  shiftFromLabel: string;
  shiftToLabel: string;
  shiftRequiredError: string;
  priceRange: string;
  todaysSpecial: string;
  googleMapsUrl: string;
  fssaiLicenseNo: string;
  foodSafetyDocLabel: string;
  uploadSafetyDoc: string;
  uploadedDocPrefix: string;
  allowCallButtonLabel: string;
  saveAllShopBtn: string;
  manageMenuTitle: string;
  uploadNewDishImg: string;
  pasteDishUrl: string;
  dishNamePlaceholder: string;
  specialCheckbox: string;
  saveChanges: string;
  cancel: string;
  specialBadge: string;
  available: string;
  paused: string;
  edit: string;
  deleteBtn: string;
  createNewMenuItem: string;
  uploadDishPhoto: string;
  pasteDishPhotoUrl: string;
  markAsSpecial: string;
  addDishBtn: string;
  carouselAdsTitle: string;
  carouselAdsDesc: string;
  active: string;
  adHeadlinePlaceholder: string;
  adSubtextPlaceholder: string;
  featuredDish: string;
  weekendSpecial: string;
  dailyThali: string;
  launchAdBtn: string;
  saveAdBtn: string;
  dineInQueueTitle: string;
  noActivePaidOrders: string;
  markPrefix: string;
  stagePreparing: string;
  stageReady: string;
  stageServed: string;
  orderDetailsTitle: string;
  orderDetailsDesc: string;
  kpiTotalOrders: string;
  kpiPending: string;
  kpiActiveKitchen: string;
  kpiServed: string;
  kpiPaidRevenue: string;
  filterAll: string;
  filterPending: string;
  filterActive: string;
  filterServed: string;
  filterClosed: string;
  searchOrdersPlaceholder: string;
  noMatchingOrders: string;
  orderedAtLabel: string;
  paymentLabel: string;
  paidBadge: string;
  unpaidBadge: string;
  paymentRefLabel: string;
  channelLabel: string;
  itemsBreakdownLabel: string;
  waitingCustomerPay: string;
  customerReviewsTitle: string;
  customerReviewsDesc: string;
  noCustomerReviews: string;
  verifiedDineInBadge: string;
  toastAccepted: string;
  toastRejected: string;
  toastOrderUpdated: string;
  toastShopSaved: string;
  toastDishUpdated: string;
  toastDishRemoved: string;
  toastDishAdded: string;
  toastAdCreated: string;
  toastAdUpdated: string;
  toastAdRemoved: string;
  toastFeePaid: string;
  toastReviewDeleted: string;
  tabOrders: string;
  tabShopProfile: string;
  tabMenu: string;
  tabAds: string;
  tabReviews: string;
}

export const VENDOR_TRANSLATIONS: Record<LangCode, VendorTranslationStrings> = {
  en: {
    checkingSession: "Checking vendor session...",
    signedInAs: "You are currently signed in as",
    signInAsVendorPrompt: "Sign in with a Vendor Shop Owner account below to access your shop dashboard.",
    switchAccount: "Switch account",
    ownerDashboard: "Owner Dashboard",
    myKhanawal: "My Khaanawal",
    dashboardSubtitle:
      "Edit every detail of your shop, photos, timings, menu items, carousel ads, and incoming orders.",
    viewPublicShop: "View Public Shop Page ↗",
    buzzer: "Buzzer",
    spoken: "Spoken",
    onLabel: "ON",
    offLabel: "OFF",
    spokenEnabledMsg: "Spoken request alerts enabled for your Khaanawal.",
    noShopTitle: "No shop linked yet",
    noShopDesc:
      "Create your Khaanawal shop to customize your menu, upload photos, and accept dine-in requests.",
    createShopBtn: "+ Create Your Khaanawal Shop",
    shopStatus: "Shop Status",
    feeLabel: "Fee",
    reasonLabel: "Reason",
    payFeeGoLive: "Pay Platform Fee",
    incomingAlerts: "Incoming Request Alerts",
    autoRefreshNote: "Auto-refreshes every 5s",
    noPendingRequests: "No pending advance requests right now.",
    newRequest: "NEW REQUEST",
    arrival: "Arrival",
    customer: "Customer",
    guest: "Guest",
    noteLabel: "Note",
    total: "Total",
    acceptRequest: "✓ Accept request",
    reject: "Reject",
    editShopTitle: "Edit Shop Profile & Photos",
    shopCoverPhoto: "Shop Cover Photo",
    uploadFromDevice: "Upload from device",
    pasteCoverUrl: "Or paste cover image URL",
    galleryMediaTitle: "Kitchen Photos & Videos Carousel",
    uploadPhotoBtn: "+ Upload Photos",
    makeCover: "Cover",
    pasteGalleryUrl: "Paste photo, YouTube, or video (.mp4) URL for carousel",
    addUrlBtn: "Add URL",
    shopName: "Shop Name",
    phoneNumber: "Phone Number",
    cityLabel: "City",
    areaLocality: "Area / Locality",
    mealType: "Meal Type",
    pureVeg: "Pure Veg",
    nonVeg: "Non-Veg",
    vegNonVeg: "Veg & Non-Veg",
    highlightTag: "Highlight Tag",
    distanceKmLabel: "Distance (km)",
    travelTimeMinLabel: "Travel Time (min)",
    mapPinTitle: "Discovery Map Pin & GPS Coordinates",
    mapPinHint: "Click anywhere on the map box to position your pin or paste a Google Maps URL.",
    latitudeLabel: "Latitude",
    longitudeLabel: "Longitude",
    useGpsBtn: "Use GPS",
    extractMapsBtn: "Read from Maps URL",
    fullAddress: "Full Street Address",
    aboutKitchen: "About Your Kitchen",
    servingHours: "Serving Hours (Shifts)",
    shift1RequiredLabel: "1st Shift (Compulsory *)",
    shift2OptionalLabel: "2nd Shift (Optional)",
    shiftFromLabel: "From",
    shiftToLabel: "To",
    shiftRequiredError: "1st Shift opening and closing time is compulsory.",
    priceRange: "Typical Price Range",
    todaysSpecial: "Today’s Special",
    googleMapsUrl: "Google Maps URL",
    fssaiLicenseNo: "FSSAI / License No.",
    foodSafetyDocLabel: "Food Safety Document (FSSAI / Kitchen Proof)",
    uploadSafetyDoc: "Upload Document / Photo",
    uploadedDocPrefix: "Uploaded",
    allowCallButtonLabel: "Show direct “Call for advance order” button on shop page",
    saveAllShopBtn: "Save All Shop Details & Photos",
    manageMenuTitle: "Manage Menu & Dish Images",
    uploadNewDishImg: "Upload New Dish Image",
    pasteDishUrl: "Or paste dish image URL",
    dishNamePlaceholder: "Dish name",
    specialCheckbox: "Today’s Special",
    saveChanges: "Save Changes",
    cancel: "Cancel",
    specialBadge: "★ Special",
    available: "Available",
    paused: "Paused",
    edit: "Edit",
    deleteBtn: "Delete",
    createNewMenuItem: "+ Create New Menu Item",
    uploadDishPhoto: "Upload Dish Photo",
    pasteDishPhotoUrl: "Or paste dish photo URL",
    markAsSpecial: "Mark as Today’s Special",
    addDishBtn: "Add Dish to Menu",
    carouselAdsTitle: "Header Carousel Advertisements",
    carouselAdsDesc: "Create and edit spotlight banners that appear in the homepage carousel.",
    active: "Active",
    adHeadlinePlaceholder: "Ad headline (e.g. Hot Sunday Special Thali at ₹150)",
    adSubtextPlaceholder: "Subtext / location",
    featuredDish: "Featured Dish",
    weekendSpecial: "Weekend Special",
    dailyThali: "Daily Thali",
    launchAdBtn: "+ Launch Ad",
    saveAdBtn: "Save Ad",
    dineInQueueTitle: "Active Dine-In Queue",
    noActivePaidOrders: "No active accepted/paid orders.",
    markPrefix: "Mark",
    stagePreparing: "PREPARING",
    stageReady: "READY",
    stageServed: "SERVED",
    orderDetailsTitle: "Order Details & Kitchen Queue",
    orderDetailsDesc:
      "Track every order’s customer contact, dish breakdown, customization notes, payment reference, and preparation stage.",
    kpiTotalOrders: "Total Orders",
    kpiPending: "Pending",
    kpiActiveKitchen: "Active / Kitchen",
    kpiServed: "Served",
    kpiPaidRevenue: "Paid Revenue",
    filterAll: "All Orders",
    filterPending: "Pending",
    filterActive: "Active & Kitchen",
    filterServed: "Served",
    filterClosed: "Rejected / Expired",
    searchOrdersPlaceholder: "Search order code, customer, phone, or dish...",
    noMatchingOrders: "No orders match your selected filter or search.",
    orderedAtLabel: "Ordered",
    paymentLabel: "Payment",
    paidBadge: "PAID",
    unpaidBadge: "UNPAID",
    paymentRefLabel: "Ref",
    channelLabel: "Channel",
    itemsBreakdownLabel: "Ordered Dishes",
    waitingCustomerPay: "Accepted — awaiting customer payment before kitchen prep.",
    customerReviewsTitle: "Customer Honest Reviews (1–5 ★)",
    customerReviewsDesc: "Ratings and honest diner feedback submitted on your kitchen page.",
    noCustomerReviews: "No customer reviews yet for this kitchen.",
    verifiedDineInBadge: "Verified Dine-In",
    toastAccepted: "Request accepted! Customer can now complete payment.",
    toastRejected: "Request rejected. Customer notified with no charge.",
    toastOrderUpdated: "Order updated to",
    toastShopSaved: "All shop profile details & photos saved!",
    toastDishUpdated: "Menu item name, price, category & photo updated!",
    toastDishRemoved: "Menu item removed.",
    toastDishAdded: "New dish with photo added to your shop menu!",
    toastAdCreated: "Carousel advertisement created for your shop!",
    toastAdUpdated: "Carousel advertisement updated!",
    toastAdRemoved: "Advertisement removed.",
    toastFeePaid: "Platform fee paid! Your shop listing is now LIVE.",
    toastReviewDeleted: "Customer review deleted.",
    tabOrders: "Orders & Queue",
    tabShopProfile: "Shop Profile & Photos",
    tabMenu: "Menu & Dishes",
    tabAds: "Carousel Ads",
    tabReviews: "Customer Reviews",
  },
  mr: {
    checkingSession: "विक्रेता सत्र तपासत आहे...",
    signedInAs: "तुम्ही सध्या या खात्यातून लॉग इन आहात:",
    signInAsVendorPrompt:
      "तुमच्या खानावळीचे डॅशबोर्ड उघडण्यासाठी खाली विक्रेता (Vendor) खात्याने लॉग इन करा.",
    switchAccount: "खाते बदला",
    ownerDashboard: "मालक डॅशबोर्ड",
    myKhanawal: "माझी खानावळ",
    dashboardSubtitle:
      "तुमच्या दुकानाची सर्व माहिती, फोटो, वेळा, मेनू, कॅरोसेल जाहिराती आणि ऑर्डर्स येथून संपादित करा.",
    viewPublicShop: "पब्लिक शॉप पेज पहा ↗",
    buzzer: "बझर",
    spoken: "आवाज अलर्ट",
    onLabel: "चालू",
    offLabel: "बंद",
    spokenEnabledMsg: "तुमच्या खानावळीसाठी बोलके ऑर्डर अलर्ट सुरू केले आहेत.",
    noShopTitle: "अद्याप कोणतेही दुकान जोडलेले नाही",
    noShopDesc:
      "मेनू सानुकूलित करण्यासाठी, फोटो अपलोड करण्यासाठी आणि ऑर्डर स्वीकारण्यासाठी तुमची खानावळ तयार करा.",
    createShopBtn: "+ तुमची खानावळ तयार करा",
    shopStatus: "दुकानाची स्थिती",
    feeLabel: "शुल्क",
    reasonLabel: "कारण",
    payFeeGoLive: "प्लॅटफॉर्म शुल्क भरा आणि लाईव्ह करा",
    incomingAlerts: "नवीन ऑर्डर विनंत्या",
    autoRefreshNote: "दर ५ सेकंदांनी आपोआप रिफ्रेश",
    noPendingRequests: "सध्या कोणतीही प्रलंबित आगाऊ विनंती नाही.",
    newRequest: "नवीन विनंती",
    arrival: "आगमनाची वेळ",
    customer: "ग्राहक",
    guest: "अतिथी",
    noteLabel: "सूचना",
    total: "एकूण",
    acceptRequest: "✓ विनंती स्वीकारा",
    reject: "नाकारा",
    editShopTitle: "दुकानाची माहिती आणि फोटो संपादित करा",
    shopCoverPhoto: "दुकानाचा कव्हर फोटो",
    uploadFromDevice: "डिव्हाइसवरून अपलोड करा",
    pasteCoverUrl: "किंवा कव्हर फोटो URL पेस्ट करा",
    galleryMediaTitle: "स्वयंपाकघर फोटो व व्हिडिओ कॅरोसेल",
    uploadPhotoBtn: "+ फोटो अपलोड करा",
    makeCover: "कव्हर करा",
    pasteGalleryUrl: "फोटो, YouTube किंवा व्हिडिओ (.mp4) URL पेस्ट करा",
    addUrlBtn: "URL जोडा",
    shopName: "दुकानाचे नाव",
    phoneNumber: "फोन नंबर",
    cityLabel: "शहर",
    areaLocality: "परिसर / भाग",
    mealType: "जेवणाचा प्रकार",
    pureVeg: "शुद्ध शाकाहारी",
    nonVeg: "मांसाहारी",
    vegNonVeg: "शाकाहारी व मांसाहारी",
    highlightTag: "विशेष टॅग",
    distanceKmLabel: "अंतर (किमी)",
    travelTimeMinLabel: "प्रवास वेळ (मिनिटे)",
    mapPinTitle: "नकाशा पिन आणि GPS लोकेशन",
    mapPinHint: "तुमचा पिन सेट करण्यासाठी नकाशावर क्लिक करा किंवा Google Maps लिंक पेस्ट करा.",
    latitudeLabel: "अक्षांश (Latitude)",
    longitudeLabel: "रेखांश (Longitude)",
    useGpsBtn: "GPS वापरा",
    extractMapsBtn: "Maps लिंकमधून घ्या",
    fullAddress: "संपूर्ण पत्ता",
    aboutKitchen: "खानावळीबद्दल माहिती",
    servingHours: "जेवणाच्या वेळा (शिफ्ट्स)",
    shift1RequiredLabel: "पहिली शिफ्ट (अनिवार्य *)",
    shift2OptionalLabel: "दुसरी शिफ्ट (ऐच्छिक / पर्यायी)",
    shiftFromLabel: "सुरुवात",
    shiftToLabel: "समाप्ती",
    shiftRequiredError: "पहिली शिफ्टची वेळ भरणे अनिवार्य आहे.",
    priceRange: "अंदाजे किंमत श्रेणी",
    todaysSpecial: "आजचा खास पदार्थ",
    googleMapsUrl: "Google Maps लिंक",
    fssaiLicenseNo: "FSSAI / परवाना क्रमांक",
    foodSafetyDocLabel: "अन्न सुरक्षा कागदपत्र (FSSAI / प्रमाणपत्र)",
    uploadSafetyDoc: "कागदपत्र / फोटो अपलोड करा",
    uploadedDocPrefix: "अपलोड केले",
    allowCallButtonLabel: "शॉप पेजवर थेट “Call for advance order” बटण दाखवा",
    saveAllShopBtn: "सर्व माहिती व फोटो जतन करा",
    manageMenuTitle: "मेनू आणि पदार्थांचे फोटो व्यवस्थापित करा",
    uploadNewDishImg: "नवीन पदार्थाचा फोटो अपलोड करा",
    pasteDishUrl: "किंवा पदार्थाचा फोटो URL पेस्ट करा",
    dishNamePlaceholder: "पदार्थाचे नाव",
    specialCheckbox: "आजचा खास पदार्थ",
    saveChanges: "बदल जतन करा",
    cancel: "रद्द करा",
    specialBadge: "★ खास",
    available: "उपलब्ध",
    paused: "थांबवलेले",
    edit: "संपादित करा",
    deleteBtn: "हटवा",
    createNewMenuItem: "+ नवीन पदार्थ मेन्यूमध्ये जोडा",
    uploadDishPhoto: "पदार्थाचा फोटो अपलोड करा",
    pasteDishPhotoUrl: "किंवा फोटो URL पेस्ट करा",
    markAsSpecial: "आजचा खास पदार्थ म्हणून चिन्हांकित करा",
    addDishBtn: "मेनूमध्ये पदार्थ जोडा",
    carouselAdsTitle: "हेडर कॅरोसेल जाहिराती",
    carouselAdsDesc: "मुख्यपृष्ठावरील कॅरोसेलमध्ये दिसणाऱ्या जाहिराती तयार करा किंवा बदला.",
    active: "सक्रिय",
    adHeadlinePlaceholder: "जाहिरातीचे शीर्षक (उदा. रविवार स्पेशल थाळी ₹150)",
    adSubtextPlaceholder: "उपमजकूर / ठिकाण",
    featuredDish: "विशेष पदार्थ",
    weekendSpecial: "वीकेंड स्पेशल",
    dailyThali: "दररोजची थाळी",
    launchAdBtn: "+ जाहिरात सुरू करा",
    saveAdBtn: "जाहिरात जतन करा",
    dineInQueueTitle: "सक्रिय डायन-इन ऑर्डर्स",
    noActivePaidOrders: "सध्या कोणत्याही सक्रिय/पैसे भरलेल्या ऑर्डर्स नाहीत.",
    markPrefix: "स्थिती:",
    stagePreparing: "तयार होत आहे",
    stageReady: "तयार आहे",
    stageServed: "वाढले",
    orderDetailsTitle: "ऑर्डर तपशील आणि किचन रांग",
    orderDetailsDesc:
      "प्रत्येक ऑर्डरचा ग्राहक संपर्क, पदार्थांचा तपशील, विशेष सूचना, पेमेंट स्थिती आणि जेवणाची प्रगती पहा.",
    kpiTotalOrders: "एकूण ऑर्डर्स",
    kpiPending: "प्रलंबित",
    kpiActiveKitchen: "सक्रिय / किचन",
    kpiServed: "वाढलेले",
    kpiPaidRevenue: "मिळालेली रक्कम",
    filterAll: "सर्व ऑर्डर्स",
    filterPending: "प्रलंबित",
    filterActive: "सक्रिय व किचन",
    filterServed: "पूर्ण / वाढलेले",
    filterClosed: "नाकारलेले / कालबाह्य",
    searchOrdersPlaceholder: "ऑर्डर कोड, ग्राहक नाव, फोन किंवा पदार्थ शोधा...",
    noMatchingOrders: "या फिल्टरनुसार कोणतीही ऑर्डर सापडली नाही.",
    orderedAtLabel: "ऑर्डर वेळ",
    paymentLabel: "पेमेंट",
    paidBadge: "भरले (PAID)",
    unpaidBadge: "बाकी (UNPAID)",
    paymentRefLabel: "संदर्भ",
    channelLabel: "माध्यम",
    itemsBreakdownLabel: "ऑर्डर केलेले पदार्थ",
    waitingCustomerPay: "स्वीकारले — ग्राहकाच्या पेमेंटची प्रतीक्षा आहे.",
    customerReviewsTitle: "ग्राहकांचे प्रामाणिक रिव्ह्यू (१–५ ★)",
    customerReviewsDesc: "तुमच्या खानावळीच्या पेजवर ग्राहकांनी दिलेले रेटिंग व प्रामाणिक अभिप्राय.",
    noCustomerReviews: "या खानावळीसाठी अद्याप कोणताही ग्राहक रिव्ह्यू नाही.",
    verifiedDineInBadge: "सत्यापित ग्राहक",
    toastAccepted: "विनंती स्वीकारली! ग्राहक आता पेमेंट करू शकतो.",
    toastRejected: "विनंती नाकारली. ग्राहकाला कोणतेही शुल्क नाही.",
    toastOrderUpdated: "ऑर्डर स्थिती बदलली:",
    toastShopSaved: "दुकानाची सर्व माहिती व फोटो जतन झाले!",
    toastDishUpdated: "पदार्थाचे नाव, किंमत, प्रकार आणि फोटो अद्यतनित झाले!",
    toastDishRemoved: "मेनूतील पदार्थ काढला.",
    toastDishAdded: "फोटोसह नवीन पदार्थ मेनूमध्ये जोडला!",
    toastAdCreated: "कॅरोसेल जाहिरात तयार झाली!",
    toastAdUpdated: "कॅरोसेल जाहिरात अद्यतनित झाली!",
    toastAdRemoved: "जाहिरात काढली.",
    toastFeePaid: "प्लॅटफॉर्म शुल्क भरले! तुमचे दुकान आता LIVE आहे.",
    toastReviewDeleted: "ग्राहकाचा रिव्ह्यू हटवला.",
    tabOrders: "ऑर्डर्स व रांग",
    tabShopProfile: "दुकान माहिती व फोटो",
    tabMenu: "मेनू व पदार्थ",
    tabAds: "कॅरोसेल जाहिराती",
    tabReviews: "ग्राहक रिव्ह्यू",
  },
  hi: {
    checkingSession: "वेंडर सेशन की जांच हो रही है...",
    signedInAs: "आप अभी इस अकाउंट से लॉग इन हैं:",
    signInAsVendorPrompt:
      "अपना शॉप डैशबोर्ड खोलने के लिए नीचे वेंडर (दुकान मालिक) अकाउंट से लॉग इन करें।",
    switchAccount: "अकाउंट बदलें",
    ownerDashboard: "ओनर डैशबोर्ड",
    myKhanawal: "मेरी खानावळ",
    dashboardSubtitle:
      "अपनी दुकान की हर जानकारी, फोटो, समय, मेन्यू, कैरोसेल विज्ञापन और ऑर्डर यहाँ से संपादित करें।",
    viewPublicShop: "पब्लिक शॉप पेज देखें ↗",
    buzzer: "बज़र",
    spoken: "वॉइस अलर्ट",
    onLabel: "चालू",
    offLabel: "बंद",
    spokenEnabledMsg: "आपकी खानावळ के लिए बोलकर ऑर्डर अलर्ट चालू कर दिए गए हैं।",
    noShopTitle: "अभी कोई दुकान लिंक नहीं है",
    noShopDesc:
      "मेन्यू सेट करने, फोटो अपलोड करने और डाइन-इन अनुरोध स्वीकार करने के लिए अपनी खानावळ बनाएं।",
    createShopBtn: "+ अपनी खानावळ बनाएं",
    shopStatus: "दुकान की स्थिति",
    feeLabel: "शुल्क",
    reasonLabel: "कारण",
    payFeeGoLive: "प्लेटफॉर्म शुल्क भरें और लाइव करें",
    incomingAlerts: "आने वाले ऑर्डर अनुरोध",
    autoRefreshNote: "हर 5 सेकंड में ऑटो-रिफ्रेश",
    noPendingRequests: "अभी कोई लंबित एडवांस अनुरोध नहीं है।",
    newRequest: "नया अनुरोध",
    arrival: "आने का समय",
    customer: "ग्राहक",
    guest: "अतिथि",
    noteLabel: "नोट",
    total: "कुल",
    acceptRequest: "✓ अनुरोध स्वीकार करें",
    reject: "अस्वीकार करें",
    editShopTitle: "दुकान प्रोफ़ाइल और फ़ोटो संपादित करें",
    shopCoverPhoto: "दुकान का कवर फ़ोटो",
    uploadFromDevice: "डिवाइस से अपलोड करें",
    pasteCoverUrl: "या कवर इमेज URL पेस्ट करें",
    galleryMediaTitle: "किचन फ़ोटो और वीडियो कैरोसेल",
    uploadPhotoBtn: "+ फ़ोटो अपलोड करें",
    makeCover: "कवर बनाएं",
    pasteGalleryUrl: "कैरोसेल के लिए फ़ोटो, YouTube या वीडियो (.mp4) URL पेस्ट करें",
    addUrlBtn: "URL जोड़ें",
    shopName: "दुकान का नाम",
    phoneNumber: "फ़ोन नंबर",
    cityLabel: "शहर",
    areaLocality: "इलाका / क्षेत्र",
    mealType: "भोजन का प्रकार",
    pureVeg: "शुद्ध शाकाहारी",
    nonVeg: "मांसाहारी",
    vegNonVeg: "शाकाहारी और मांसाहारी",
    highlightTag: "हाइलाइट टैग",
    distanceKmLabel: "दूरी (किमी)",
    travelTimeMinLabel: "यात्रा समय (मिनट)",
    mapPinTitle: "मैप पिन और GPS लोकेशन",
    mapPinHint: "अपना पिन सेट करने के लिए मैप बॉक्स पर क्लिक करें या Google Maps लिंक पेस्ट करें।",
    latitudeLabel: "अक्षांश (Latitude)",
    longitudeLabel: "देशांतर (Longitude)",
    useGpsBtn: "GPS उपयोग करें",
    extractMapsBtn: "Maps लिंक से लें",
    fullAddress: "पूरा पता",
    aboutKitchen: "आपकी रसोई के बारे में",
    servingHours: "परोसने का समय (शिफ्ट)",
    shift1RequiredLabel: "पहली शिफ्ट (अनिवार्य *)",
    shift2OptionalLabel: "दूसरी शिफ्ट (वैकल्पिक)",
    shiftFromLabel: "से",
    shiftToLabel: "तक",
    shiftRequiredError: "पहली शिफ्ट का समय भरना अनिवार्य है।",
    priceRange: "अनुमानित कीमत सीमा",
    todaysSpecial: "आज का स्पेशल",
    googleMapsUrl: "Google Maps लिंक",
    fssaiLicenseNo: "FSSAI / लाइसेंस नंबर",
    foodSafetyDocLabel: "फ़ूड सेफ्टी दस्तावेज़ (FSSAI / प्रमाणपत्र)",
    uploadSafetyDoc: "दस्तावेज़ / फ़ोटो अपलोड करें",
    uploadedDocPrefix: "अपलोड किया गया",
    allowCallButtonLabel: "शॉप पेज पर सीधा “Call for advance order” बटन दिखाएं",
    saveAllShopBtn: "दुकान की सभी जानकारी और फ़ोटो सहेजें",
    manageMenuTitle: "मेन्यू और डिश फ़ोटो प्रबंधित करें",
    uploadNewDishImg: "नई डिश की फ़ोटो अपलोड करें",
    pasteDishUrl: "या डिश फ़ोटो URL पेस्ट करें",
    dishNamePlaceholder: "डिश का नाम",
    specialCheckbox: "आज का स्पेशल",
    saveChanges: "बदलाव सहेजें",
    cancel: "रद्द करें",
    specialBadge: "★ स्पेशल",
    available: "उपलब्ध",
    paused: "रुका हुआ",
    edit: "संपादित करें",
    deleteBtn: "हटाएं",
    createNewMenuItem: "+ नया मेन्यू आइटम जोड़ें",
    uploadDishPhoto: "डिश फ़ोटो अपलोड करें",
    pasteDishPhotoUrl: "या डिश फ़ोटो URL पेस्ट करें",
    markAsSpecial: "आज के स्पेशल के रूप में चिह्नित करें",
    addDishBtn: "मेन्यू में डिश जोड़ें",
    carouselAdsTitle: "हेडर कैरोसेल विज्ञापन",
    carouselAdsDesc: "होमपेज कैरोसेल में दिखने वाले स्पॉटलाइट बैनर बनाएं और संपादित करें।",
    active: "सक्रिय",
    adHeadlinePlaceholder: "विज्ञापन शीर्षक (जैसे रविवार स्पेशल थाली ₹150)",
    adSubtextPlaceholder: "सबटेक्स्ट / स्थान",
    featuredDish: "प्रमुख डिश",
    weekendSpecial: "वीकेंड स्पेशल",
    dailyThali: "रोज़ाना थाली",
    launchAdBtn: "+ विज्ञापन शुरू करें",
    saveAdBtn: "विज्ञापन सहेजें",
    dineInQueueTitle: "सक्रिय डाइन-इन कतार",
    noActivePaidOrders: "कोई सक्रिय स्वीकृत/भुगतान किया गया ऑर्डर नहीं है।",
    markPrefix: "स्थिति:",
    stagePreparing: "तैयार हो रहा है",
    stageReady: "तैयार है",
    stageServed: "परोसा गया",
    orderDetailsTitle: "ऑर्डर विवरण और किचन कतार",
    orderDetailsDesc:
      "हर ऑर्डर का ग्राहक संपर्क, डिश विवरण, कस्टमाइज़ेशन नोट्स, पेमेंट रेफरेंस और तैयारी की स्थिति देखें।",
    kpiTotalOrders: "कुल ऑर्डर",
    kpiPending: "लंबित",
    kpiActiveKitchen: "सक्रिय / किचन",
    kpiServed: "परोसे गए",
    kpiPaidRevenue: "भुगतान राजस्व",
    filterAll: "सभी ऑर्डर",
    filterPending: "लंबित",
    filterActive: "सक्रिय व किचन",
    filterServed: "परोसे गए",
    filterClosed: "अस्वीकृत / समाप्त",
    searchOrdersPlaceholder: "ऑर्डर कोड, ग्राहक, फ़ोन या डिश खोजें...",
    noMatchingOrders: "इस फ़िल्टर या खोज से कोई ऑर्डर नहीं मिला।",
    orderedAtLabel: "ऑर्डर समय",
    paymentLabel: "भुगतान",
    paidBadge: "भुगतान किया (PAID)",
    unpaidBadge: "बाकी (UNPAID)",
    paymentRefLabel: "रेफरेंस",
    channelLabel: "चैनल",
    itemsBreakdownLabel: "ऑर्डर की गई डिश",
    waitingCustomerPay: "स्वीकृत — किचन शुरू करने से पहले ग्राहक के भुगतान की प्रतीक्षा है।",
    customerReviewsTitle: "ग्राहकों की ईमानदार समीक्षाएं (1–5 ★)",
    customerReviewsDesc: "आपके रसोई पेज पर ग्राहकों द्वारा दी गई रेटिंग और ईमानदार प्रतिक्रिया।",
    noCustomerReviews: "इस रसोई के लिए अभी तक कोई ग्राहक समीक्षा नहीं है।",
    verifiedDineInBadge: "सत्यापित डाइन-इन",
    toastAccepted: "अनुरोध स्वीकार! ग्राहक अब भुगतान पूरा कर सकता है।",
    toastRejected: "अनुरोध अस्वीकार। ग्राहक से कोई शुल्क नहीं लिया गया।",
    toastOrderUpdated: "ऑर्डर की स्थिति अपडेट:",
    toastShopSaved: "दुकान की सभी जानकारी और फ़ोटो सहेजे गए!",
    toastDishUpdated: "डिश का नाम, कीमत, श्रेणी और फ़ोटो अपडेट हो गए!",
    toastDishRemoved: "मेन्यू आइटम हटाया गया।",
    toastDishAdded: "फ़ोटो के साथ नई डिश आपके मेन्यू में जोड़ी गई!",
    toastAdCreated: "आपकी दुकान के लिए कैरोसेल विज्ञापन बनाया गया!",
    toastAdUpdated: "कैरोसेल विज्ञापन अपडेट हो गया!",
    toastAdRemoved: "विज्ञापन हटाया गया।",
    toastFeePaid: "प्लेटफॉर्म शुल्क भरा गया! आपकी दुकान अब LIVE है।",
    toastReviewDeleted: "ग्राहक समीक्षा हटाई गई।",
    tabOrders: "ऑर्डर और कतार",
    tabShopProfile: "दुकान प्रोफ़ाइल और फ़ोटो",
    tabMenu: "मेन्यू और डिश",
    tabAds: "कैरोसेल विज्ञापन",
    tabReviews: "ग्राहक समीक्षाएं",
  },
};
