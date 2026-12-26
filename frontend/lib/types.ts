export interface User {
  id: string;
  phone: string;
  email?: string | null;
  name?: string | null;
  dob?: string | null;
  city?: string | null;
  role: string;
  preferredLang: string;
  phoneVerified?: boolean;
  phoneVerifiedAt?: string | null;
  whatsappOptIn?: boolean;
  smsOptIn?: boolean;
  preferredNotifyChannel?: string;
}

export interface MenuItem {
  id: string;
  khanawalId: string;
  name: string;
  price: number;
  imageUrl: string;
  category: string;
  isAvailable: boolean;
  isSpecial: boolean;
}

export interface Review {
  id: string;
  khanawalId: string;
  authorName: string;
  emojiSentiment: "BAD" | "GOOD" | "VERY_GOOD" | string;
  rating: number;
  comment: string;
  tagsJson: string;
  videoUrl?: string | null;
  isVerifiedDineIn: boolean;
  moderationStatus: string;
  createdAt: string;
}

export interface Khanawal {
  id: string;
  slug: string;
  name: string;
  phone: string;
  address: string;
  area: string;
  city: string;
  lat: number;
  lng: number;
  mapX: number;
  mapY: number;
  googleMapsUrl?: string | null;
  kind: "veg" | "nonveg" | "both" | string;
  typeLabel: string;
  rating: number;
  reviewCount: number;
  badgeTag: string;
  priceRange: string;
  distanceKm: number;
  travelTimeMin: number;
  description: string;
  hours: string;
  todaysSpecial?: string | null;
  coverImage: string;
  photosJson?: string;
  licenseNumber?: string | null;
  foodSafetyDocName?: string | null;
  foodSafetyDocUrl?: string | null;
  panNumber?: string | null;
  panDocName?: string | null;
  panDocUrl?: string | null;
  aadhaarNumber?: string | null;
  aadhaarDocName?: string | null;
  aadhaarDocUrl?: string | null;
  status: string;
  rejectionReason?: string | null;
  recommendations?: string | null;
  onboardingTier: string;
  marketingPlan: string;
  aiCheckStatus: string;
  aiCheckNotes?: string | null;
  feeAmount: number;
  feeStatus: string;
  planBillingCycle: string;
  promoCodeUsed?: string | null;
  renewalDate?: string | null;
  adminTagsJson: string;
  isCallOrderEnabled: boolean;
  notifyOnNewOrder?: boolean;
  notifyOnPayment?: boolean;
  notifyChannel?: string;
  whatsappOptIn?: boolean;
  emojiCounts?: { BAD: number; GOOD: number; VERY_GOOD: number };
  starCounts?: Record<string, number>;
  menuItems: MenuItem[];
  reviews: Review[];
  adCampaigns?: {
    id: string;
    planType: string;
    headline: string;
    subtext: string;
    city: string;
    isActive: boolean;
  }[];
}

export interface OrderItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
}

export interface Order {
  id: string;
  orderCode: string;
  status: string;
  arrivalWindow: string;
  customizationNote?: string | null;
  rejectionReason?: string | null;
  cancelReason?: string | null;
  orderChannel: string;
  totalAmount: number;
  paymentStatus: string;
  paymentRef?: string | null;
  expiresAt?: string | null;
  arrivalTargetAt?: string | null;
  acceptedAt?: string | null;
  paidAt?: string | null;
  preparedAt?: string | null;
  readyAt?: string | null;
  servedAt?: string | null;
  cancelledAt?: string | null;
  createdAt: string;
  items: OrderItem[];
  customer?: { name?: string | null; phone: string; email?: string | null };
  khanawal?: {
    id: string;
    slug: string;
    name: string;
    area: string;
    address: string;
    phone: string;
    googleMapsUrl?: string | null;
  };
}

export interface AdCampaign {
  id: string;
  khanawalId?: string | null;
  planType: string;
  badge: string;
  headline: string;
  line2: string;
  subtext: string;
  imageUrl: string;
  isCutout: boolean;
  ctaLabel: string;
  ctaType: string;
  mealType: string;
  city: string;
  sortOrder: number;
  isActive: boolean;
  translationsJson?: string;
  khanawal?: {
    id: string;
    slug: string;
    name: string;
    area: string;
    city: string;
    coverImage: string;
    typeLabel: string;
  } | null;
}

export interface CityItem {
  id: string;
  name: string;
  defaultArea: string;
  lat: number;
  lng: number;
  sortOrder: number;
  isActive: boolean;
}

export interface PromoCodeItem {
  id: string;
  code: string;
  planType: string;
  assignedToLabel?: string | null;
  assignedPhone?: string | null;
  maxUses: number;
  usedCount: number;
  isActive: boolean;
  expiresAt?: string | null;
  redemptions?: {
    khanawalId?: string | null;
    shopName?: string | null;
    userId?: string | null;
    redeemedAt?: string;
  }[];
  createdAt: string;
}
