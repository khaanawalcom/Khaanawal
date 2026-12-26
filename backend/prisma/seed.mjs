import postgres from '@prisma/orm-postgres/runtime';
import { contractFromJson } from '@prisma/orm-postgres/static';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import contractJson from '../src/prisma/contract.json' with { type: 'json' };

try {
  process.loadEnvFile(new URL('../.env', import.meta.url));
} catch {
  // Environment variables may already be provided by caller
}

const require = createRequire(import.meta.url);
const { encryptField, encryptEmail, encryptPhone } = require('../src/lib/crypto');

const contract = contractFromJson(contractJson);
const db = postgres({ contract, url: process.env.DATABASE_URL });

const unsplash = (id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=700&q=80`;

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

async function main() {
  console.log('Seeding Khanawal database...');

  await db.orm.public.AuditLog.where((f) => f.id.isNotNull()).deleteAll();
  await db.orm.public.AdCampaign.where((f) => f.id.isNotNull()).deleteAll();
  await db.orm.public.Review.where((f) => f.id.isNotNull()).deleteAll();
  await db.orm.public.OrderItem.where((f) => f.id.isNotNull()).deleteAll();
  await db.orm.public.Order.where((f) => f.id.isNotNull()).deleteAll();
  await db.orm.public.MenuItem.where((f) => f.id.isNotNull()).deleteAll();
  await db.orm.public.Khanawal.where((f) => f.id.isNotNull()).deleteAll();
  await db.orm.public.OtpRecord.where((f) => f.id.isNotNull()).deleteAll();
  await db.orm.public.User.where((f) => f.id.isNotNull()).deleteAll();
  await db.orm.public.City.where((f) => f.id.isNotNull()).deleteAll();

  const defaultCities = [
    { name: 'Pune', defaultArea: 'Kothrud, Pune', lat: 18.5074, lng: 73.8077, sortOrder: 1, isActive: true },
    { name: 'Mumbai', defaultArea: 'Dadar West, Mumbai', lat: 19.0178, lng: 72.8478, sortOrder: 2, isActive: true },
    { name: 'Nashik', defaultArea: 'College Road, Nashik', lat: 20.0059, lng: 73.7611, sortOrder: 3, isActive: true },
    { name: 'Kolhapur', defaultArea: 'Rajarampuri, Kolhapur', lat: 16.6956, lng: 74.2433, sortOrder: 4, isActive: true },
    { name: 'Nagpur', defaultArea: 'Dharampeth, Nagpur', lat: 21.1418, lng: 79.0609, sortOrder: 5, isActive: true },
  ];
  for (const c of defaultCities) {
    await db.orm.public.City.create(c);
  }

  async function createSeedUser(data) {
    return db.orm.public.User.create({
      ...data,
      phone: encryptPhone(data.phone),
      email: data.email ? encryptEmail(data.email) : null,
    });
  }

  const admin = await createSeedUser({
    phone: '+919900000001',
    email: 'admin@khaanawal.com',
    passwordHash: hashPassword('Lisha@291122'),
    name: 'Khanawal Admin',
    city: 'Pune',
    role: 'ADMIN',
    preferredLang: 'en',
  });

  const vendorAai = await createSeedUser({
    phone: '+919822011223',
    email: 'aai@khanawal.in',
    passwordHash: hashPassword('khanawal123'),
    name: 'Sunita Deshmukh',
    city: 'Pune',
    role: 'VENDOR',
    preferredLang: 'mr',
  });

  const vendorMauli = await createSeedUser({
    phone: '+919850144556',
    email: 'mauli@khanawal.in',
    passwordHash: hashPassword('khanawal123'),
    name: 'Prakash Shinde',
    city: 'Pune',
    role: 'VENDOR',
    preferredLang: 'mr',
  });

  const vendorSwaad = await createSeedUser({
    phone: '+919765422110',
    email: 'swaad@khanawal.in',
    passwordHash: hashPassword('khanawal123'),
    name: 'Kavita Kulkarni',
    city: 'Pune',
    role: 'VENDOR',
    preferredLang: 'en',
  });

  const vendorAnnapurna = await createSeedUser({
    phone: '+919922177889',
    email: 'annapurna@khanawal.in',
    passwordHash: hashPassword('khanawal123'),
    name: 'Meera Joshi',
    city: 'Pune',
    role: 'VENDOR',
    preferredLang: 'mr',
  });

  const vendorCamp = await createSeedUser({
    phone: '+919823011201',
    email: 'camp@khanawal.in',
    passwordHash: hashPassword('khanawal123'),
    name: 'Farida Irani',
    city: 'Pune',
    role: 'VENDOR',
    preferredLang: 'en',
  });

  const vendorStation = await createSeedUser({
    phone: '+919823011202',
    email: 'station@khanawal.in',
    passwordHash: hashPassword('khanawal123'),
    name: 'Suresh Pawar',
    city: 'Pune',
    role: 'VENDOR',
    preferredLang: 'mr',
  });

  const vendorViman = await createSeedUser({
    phone: '+919823011203',
    email: 'viman@khanawal.in',
    passwordHash: hashPassword('khanawal123'),
    name: 'Anjali Kulkarni',
    city: 'Pune',
    role: 'VENDOR',
    preferredLang: 'en',
  });

  const customer = await createSeedUser({
    phone: '+919876543210',
    email: 'client@khanawal.in',
    passwordHash: hashPassword('client123'),
    name: 'Aarav Kulkarni',
    dob: '1997-08-14',
    city: 'Pune',
    role: 'CUSTOMER',
    preferredLang: 'en',
  });

  const nextMonth = new Date(Date.now() + 26 * 24 * 60 * 60 * 1000);
  const twoMonths = new Date(Date.now() + 55 * 24 * 60 * 60 * 1000);

  async function createKhanawal(data, menu) {
    return db.transaction(async (tx) => {
      const isSecond = data.onboardingTier === 'SECOND_6M';
      const encryptedData = {
        ...data,
        onboardingTier: isSecond ? 'SECOND_6M' : 'FIRST_6M',
        marketingPlan: 'NONE',
        feeAmount: isSecond ? 1000 : 200,
        planBillingCycle: isSecond ? 'SECOND_6M' : 'FIRST_6M',
        renewalDate: data.renewalDate ? new Date(Date.now() + 180 * 24 * 60 * 60 * 1000) : null,
        phone: data.phone ? encryptField(data.phone) : data.phone,
        licenseNumber: data.licenseNumber ? encryptField(data.licenseNumber) : null,
      };
      const khanawal = await tx.orm.public.Khanawal.create(encryptedData);
      for (const item of menu) {
        await tx.orm.public.MenuItem.create({ ...item, khanawalId: khanawal.id });
      }
      return tx.orm.public.Khanawal.include('menuItems').first({ id: khanawal.id });
    });
  }

  const aai = await createKhanawal(
    {
      slug: 'aai',
      name: 'Aai’s Kitchen',
      ownerId: vendorAai.id,
      phone: '+91 98220 11223',
      address: 'Lane 4, Near Karve Statue, Kothrud, Pune 411038',
      area: 'Kothrud, Pune',
      city: 'Pune',
      lat: 18.5074,
      lng: 73.8077,
      mapX: 12,
      mapY: 27,
      googleMapsUrl: 'https://maps.google.com/?q=18.5074,73.8077',
      kind: 'veg',
      typeLabel: 'Pure Veg',
      rating: 4.9,
      reviewCount: 128,
      badgeTag: 'Loved by locals',
      priceRange: '₹90–₹160',
      distanceKm: 0.8,
      travelTimeMin: 4,
      description: 'Simple, seasonal Maharashtrian meals cooked fresh in small batches.',
      hours: '11:30 AM – 3:00 PM · 7:30 PM – 10:00 PM',
      todaysSpecial: 'Pithla Bhakri with Thecha & Bharli Vangi',
      coverImage: '/images/thali-hero.jpg',
      photosJson: JSON.stringify(['/images/thali-hero.jpg', unsplash('photo-1547592180-85f173990554')]),
      licenseNumber: 'FSSAI-MH-21524098001122',
      status: 'LIVE',
      onboardingTier: 'TEAM_1500',
      marketingPlan: 'ALL_PLAN',
      isNotHotelConfirmed: true,
      termsAccepted: true,
      aiCheckStatus: 'PASSED',
      aiCheckNotes: 'Verified home kitchen setup. Not a hotel/restaurant.',
      feeAmount: 1500,
      feeStatus: 'PAID_CONFIRMED',
      planBillingCycle: 'MONTHLY',
      renewalDate: nextMonth,
      adminTagsJson: JSON.stringify(['Homely', 'Hygienic', 'On-Time']),
      isCallOrderEnabled: true,
    },
    [
      { name: 'Pithla Bhakri Thali', price: 140, imageUrl: '/images/thali-hero.jpg', category: 'Thali', isSpecial: true },
      { name: 'Varan Bhaat', price: 110, imageUrl: unsplash('photo-1512621776951-a57141f2eefd'), category: 'Staple' },
      { name: 'Kothimbir Vadi', price: 70, imageUrl: unsplash('photo-1547592180-85f173990554'), category: 'Side' },
    ]
  );

  const mauli = await createKhanawal(
    {
      slug: 'mauli',
      name: 'Mauli Khanawal',
      ownerId: vendorMauli.id,
      phone: '+91 98501 44556',
      address: 'Ideal Colony Road, Paud Phata, Pune 411038',
      area: 'Ideal Colony, Pune',
      city: 'Pune',
      lat: 18.5112,
      lng: 73.8165,
      mapX: 72,
      mapY: 39,
      googleMapsUrl: 'https://maps.google.com/?q=18.5112,73.8165',
      kind: 'nonveg',
      typeLabel: 'Non-Veg',
      rating: 4.8,
      reviewCount: 96,
      badgeTag: 'Popular nearby',
      priceRange: '₹130–₹220',
      distanceKm: 1.4,
      travelTimeMin: 6,
      description: 'Comforting home-style chicken and everyday Maharashtrian favourites.',
      hours: '12:00 PM – 3:30 PM · 7:30 PM – 10:30 PM',
      todaysSpecial: 'Kala Masala Gavran Chicken Thali',
      coverImage: unsplash('photo-1565299624946-b28f40a0ae38'),
      licenseNumber: 'FSSAI-MH-21524098002211',
      status: 'LIVE',
      onboardingTier: 'SELF_500',
      marketingPlan: 'META_ADS',
      feeAmount: 500,
      feeStatus: 'PAID_CONFIRMED',
      planBillingCycle: 'QUARTERLY',
      renewalDate: twoMonths,
      adminTagsJson: JSON.stringify(['Authentic Spice', 'Fresh Batch']),
    },
    [
      { name: 'Chicken Thali', price: 190, imageUrl: unsplash('photo-1565299624946-b28f40a0ae38'), category: 'Thali', isSpecial: true },
      { name: 'Egg Curry Rice', price: 130, imageUrl: unsplash('photo-1547592180-85f173990554'), category: 'Meal' },
      { name: 'Chicken Sukka', price: 180, imageUrl: unsplash('photo-1565299624946-b28f40a0ae38'), category: 'Side' },
    ]
  );

  await createKhanawal(
    {
      slug: 'swaad',
      name: 'Gharacha Swaad',
      ownerId: vendorSwaad.id,
      phone: '+91 97654 22110',
      address: 'Shahu Colony, Karve Nagar, Pune 411052',
      area: 'Karve Nagar, Pune',
      city: 'Pune',
      lat: 18.4915,
      lng: 73.8184,
      mapX: 21,
      mapY: 68,
      googleMapsUrl: 'https://maps.google.com/?q=18.4915,73.8184',
      kind: 'both',
      typeLabel: 'Veg & Non-Veg',
      rating: 4.7,
      reviewCount: 84,
      badgeTag: 'Recommended nearby',
      priceRange: '₹100–₹210',
      distanceKm: 1.9,
      travelTimeMin: 8,
      description: 'A small family kitchen serving familiar comfort food, just like home.',
      hours: '11:30 AM – 2:45 PM · 7:00 PM – 9:45 PM',
      todaysSpecial: 'Masale Bhaat with Mattha',
      coverImage: unsplash('photo-1546069901-ba9599a7e63c'),
      licenseNumber: 'FSSAI-MH-21524098003344',
      status: 'LIVE',
      onboardingTier: 'SELF_500',
      marketingPlan: 'GOOGLE_ADS',
      feeAmount: 500,
      feeStatus: 'PAID_CONFIRMED',
      planBillingCycle: 'MONTHLY',
      renewalDate: nextMonth,
      adminTagsJson: JSON.stringify(['Student Favourite', 'Balanced Spice']),
    },
    [
      { name: 'Masale Bhaat', price: 120, imageUrl: unsplash('photo-1546069901-ba9599a7e63c'), category: 'Rice', isSpecial: true },
      { name: 'Chicken Curry Meal', price: 200, imageUrl: unsplash('photo-1565299624946-b28f40a0ae38'), category: 'Thali' },
      { name: 'Dal Khichdi', price: 100, imageUrl: unsplash('photo-1512621776951-a57141f2eefd'), category: 'Comfort' },
    ]
  );

  await createKhanawal(
    {
      slug: 'annapurna',
      name: 'Annapurna Mess',
      ownerId: vendorAnnapurna.id,
      phone: '+91 99221 77889',
      address: 'Near Mai Mangeshkar Hospital, Warje, Pune 411058',
      area: 'Warje, Pune',
      city: 'Pune',
      lat: 18.4864,
      lng: 73.7966,
      mapX: 70,
      mapY: 74,
      googleMapsUrl: 'https://maps.google.com/?q=18.4864,73.7966',
      kind: 'veg',
      typeLabel: 'Pure Veg',
      rating: 4.6,
      reviewCount: 71,
      badgeTag: 'Great value',
      priceRange: '₹80–₹150',
      distanceKm: 2.6,
      travelTimeMin: 11,
      description: 'Fresh daily thalis and homestyle staples made with local ingredients.',
      hours: '11:00 AM – 3:00 PM · 7:00 PM – 9:30 PM',
      todaysSpecial: 'Phulka Poli, Batata Bhaji & Aamti',
      coverImage: unsplash('photo-1512621776951-a57141f2eefd'),
      licenseNumber: 'FSSAI-MH-21524098004455',
      status: 'LIVE',
      onboardingTier: 'SELF_500',
      marketingPlan: 'CONTENT_MANAGEMENT',
      feeAmount: 500,
      feeStatus: 'PAID_CONFIRMED',
      planBillingCycle: 'MONTHLY',
      renewalDate: nextMonth,
      adminTagsJson: JSON.stringify(['Pocket Friendly', 'Daily Mess']),
    },
    [
      { name: 'Daily Veg Thali', price: 130, imageUrl: unsplash('photo-1512621776951-a57141f2eefd'), category: 'Thali', isSpecial: true },
      { name: 'Chapati Bhaji', price: 90, imageUrl: unsplash('photo-1547592180-85f173990554'), category: 'Meal' },
      { name: 'Curd Rice', price: 80, imageUrl: unsplash('photo-1512621776951-a57141f2eefd'), category: 'Comfort' },
    ]
  );

  // Pune east & station corridor vendors (Camp, Pune Railway Station, Viman Nagar)
  await createKhanawal(
    {
      slug: 'irani-camp',
      name: 'Irani Ghar & Mess',
      ownerId: vendorCamp.id,
      phone: '+91 98230 11201',
      address: 'East Street, Near MG Road, Camp, Pune 411001',
      area: 'Camp, Pune',
      city: 'Pune',
      lat: 18.5158,
      lng: 73.8791,
      mapX: 68,
      mapY: 42,
      googleMapsUrl: 'https://maps.google.com/?q=18.5158,73.8791',
      kind: 'both',
      typeLabel: 'Veg & Non-Veg',
      rating: 4.8,
      reviewCount: 62,
      badgeTag: 'Camp heritage taste',
      priceRange: '₹120–₹220',
      distanceKm: 7.6,
      travelTimeMin: 24,
      description: 'Home-style Camp meals featuring homely chicken dhansak, cutlets, and fresh veg thalis.',
      hours: '11:30 AM – 3:30 PM · 7:00 PM – 10:00 PM',
      todaysSpecial: 'Homely Chicken Dhansak & Brown Rice',
      coverImage: unsplash('photo-1565299624946-b28f40a0ae38'),
      photosJson: JSON.stringify([unsplash('photo-1565299624946-b28f40a0ae38'), unsplash('photo-1547592180-85f173990554')]),
      licenseNumber: 'FSSAI-MH-21524098005511',
      status: 'LIVE',
      onboardingTier: 'SELF_500',
      feeAmount: 500,
      feeStatus: 'PAID_CONFIRMED',
      planBillingCycle: 'MONTHLY',
      renewalDate: nextMonth,
      adminTagsJson: JSON.stringify(['Camp Favourite', 'Homely']),
      isCallOrderEnabled: true,
    },
    [
      { name: 'Chicken Dhansak Thali', price: 210, imageUrl: unsplash('photo-1565299624946-b28f40a0ae38'), category: 'Thali', isSpecial: true },
      { name: 'Veg Cutlet & Dal Meal', price: 130, imageUrl: unsplash('photo-1547592180-85f173990554'), category: 'Meal' },
      { name: 'Baked Caramel Custard', price: 70, imageUrl: unsplash('photo-1512621776951-a57141f2eefd'), category: 'Sweet' },
    ]
  );

  await createKhanawal(
    {
      slug: 'pravas-station',
      name: 'Pravas Homely Khanawal',
      ownerId: vendorStation.id,
      phone: '+91 98230 11202',
      address: 'Agarkar Nagar, Near Pune Railway Station, Pune 411001',
      area: 'Pune Railway Station, Pune',
      city: 'Pune',
      lat: 18.5289,
      lng: 73.8744,
      mapX: 66,
      mapY: 34,
      googleMapsUrl: 'https://maps.google.com/?q=18.5289,73.8744',
      kind: 'veg',
      typeLabel: 'Pure Veg',
      rating: 4.7,
      reviewCount: 91,
      badgeTag: 'Near Railway Station',
      priceRange: '₹90–₹150',
      distanceKm: 7.4,
      travelTimeMin: 22,
      description: 'Clean, quick homely veg thalis and varan bhaat steps away from Pune Junction.',
      hours: '10:30 AM – 3:30 PM · 6:30 PM – 10:30 PM',
      todaysSpecial: 'Hot Chapati Bhaji, Varan Bhaat & Masala Taak',
      coverImage: '/images/thali-hero.jpg',
      photosJson: JSON.stringify(['/images/thali-hero.jpg', unsplash('photo-1512621776951-a57141f2eefd')]),
      licenseNumber: 'FSSAI-MH-21524098005522',
      status: 'LIVE',
      onboardingTier: 'SELF_500',
      feeAmount: 500,
      feeStatus: 'PAID_CONFIRMED',
      planBillingCycle: 'MONTHLY',
      renewalDate: nextMonth,
      adminTagsJson: JSON.stringify(['Traveller Friendly', 'Pure Veg']),
      isCallOrderEnabled: true,
    },
    [
      { name: 'Station Express Homely Thali', price: 130, imageUrl: '/images/thali-hero.jpg', category: 'Thali', isSpecial: true },
      { name: 'Dal Tadka Jeera Rice', price: 110, imageUrl: unsplash('photo-1512621776951-a57141f2eefd'), category: 'Rice' },
      { name: 'Sabudana Khichdi & Curd', price: 85, imageUrl: unsplash('photo-1547592180-85f173990554'), category: 'Comfort' },
    ]
  );

  await createKhanawal(
    {
      slug: 'gruhalaxmi-viman',
      name: 'Gruhalaxmi Viman Mess',
      ownerId: vendorViman.id,
      phone: '+91 98230 11203',
      address: 'Datta Mandir Chowk, Viman Nagar, Pune 411014',
      area: 'Viman Nagar, Pune',
      city: 'Pune',
      lat: 18.5679,
      lng: 73.9143,
      mapX: 80,
      mapY: 18,
      googleMapsUrl: 'https://maps.google.com/?q=18.5679,73.9143',
      kind: 'both',
      typeLabel: 'Veg & Non-Veg',
      rating: 4.8,
      reviewCount: 74,
      badgeTag: 'Viman Nagar favourite',
      priceRange: '₹110–₹210',
      distanceKm: 7.9,
      travelTimeMin: 25,
      description: 'Nutritious daily student & family mess in Viman Nagar serving homestyle veg and chicken meals.',
      hours: '11:30 AM – 3:00 PM · 7:30 PM – 10:15 PM',
      todaysSpecial: 'Matki Usal Bhakri & Homestyle Chicken Curry',
      coverImage: unsplash('photo-1546069901-ba9599a7e63c'),
      photosJson: JSON.stringify([unsplash('photo-1546069901-ba9599a7e63c'), unsplash('photo-1565299624946-b28f40a0ae38')]),
      licenseNumber: 'FSSAI-MH-21524098005533',
      status: 'LIVE',
      onboardingTier: 'SELF_500',
      feeAmount: 500,
      feeStatus: 'PAID_CONFIRMED',
      planBillingCycle: 'MONTHLY',
      renewalDate: nextMonth,
      adminTagsJson: JSON.stringify(['Student Choice', 'Viman Nagar']),
      isCallOrderEnabled: true,
    },
    [
      { name: 'Viman Homely Veg Thali', price: 120, imageUrl: unsplash('photo-1547592180-85f173990554'), category: 'Thali', isSpecial: true },
      { name: 'Homestyle Chicken Masala Thali', price: 195, imageUrl: unsplash('photo-1565299624946-b28f40a0ae38'), category: 'Thali' },
      { name: 'Ghee Puran Poli (2 pcs)', price: 110, imageUrl: unsplash('photo-1512621776951-a57141f2eefd'), category: 'Sweet' },
    ]
  );

  // Additional pilot cities so city chips show real DB data
  await createKhanawal(
    {
      slug: 'kokan-chul',
      name: 'Kokan Chul Khanawal',
      phone: '+91 98201 33441',
      address: 'Gokhale Road North, Dadar West, Mumbai 400028',
      area: 'Dadar West, Mumbai',
      city: 'Mumbai',
      lat: 19.0178,
      lng: 72.8478,
      mapX: 28,
      mapY: 36,
      googleMapsUrl: 'https://maps.google.com/?q=19.0178,72.8478',
      kind: 'both',
      typeLabel: 'Veg & Non-Veg',
      rating: 4.8,
      reviewCount: 64,
      badgeTag: 'Coastal home taste',
      priceRange: '₹120–₹240',
      distanceKm: 1.1,
      travelTimeMin: 6,
      description: 'Malvani & Konkani home-cooked fish and veg thalis served hot.',
      todaysSpecial: 'Surmai Fry Thali with Solkadhi',
      coverImage: unsplash('photo-1565299624946-b28f40a0ae38'),
      status: 'LIVE',
      onboardingTier: 'TEAM_1500',
      marketingPlan: 'BRAND_GROWTH',
      feeAmount: 1500,
      feeStatus: 'PAID_CONFIRMED',
      renewalDate: nextMonth,
    },
    [
      { name: 'Malvani Fish Thali', price: 220, imageUrl: unsplash('photo-1565299624946-b28f40a0ae38'), category: 'Thali', isSpecial: true },
      { name: 'Usal Pav & Solkadhi', price: 120, imageUrl: unsplash('photo-1547592180-85f173990554'), category: 'Veg' },
    ]
  );

  await createKhanawal(
    {
      slug: 'godavari-gruha',
      name: 'Godavari Gruha Bhojanalay',
      phone: '+91 98230 99881',
      address: 'College Road, Near Jehan Circle, Nashik 422005',
      area: 'College Road, Nashik',
      city: 'Nashik',
      lat: 20.0059,
      lng: 73.7611,
      mapX: 44,
      mapY: 32,
      googleMapsUrl: 'https://maps.google.com/?q=20.0059,73.7611',
      kind: 'veg',
      typeLabel: 'Pure Veg',
      rating: 4.8,
      reviewCount: 52,
      badgeTag: 'Loved by families',
      priceRange: '₹100–₹170',
      distanceKm: 1.3,
      travelTimeMin: 5,
      description: 'Wholesome Khandeshi and Nashik-style phulka poli thalis.',
      todaysSpecial: 'Shev Bhaji & Bajra Bhakri',
      coverImage: unsplash('photo-1547592180-85f173990554'),
      status: 'LIVE',
      onboardingTier: 'SELF_500',
      feeAmount: 500,
      feeStatus: 'PAID_CONFIRMED',
      renewalDate: nextMonth,
    },
    [
      { name: 'Khandeshi Veg Thali', price: 150, imageUrl: unsplash('photo-1547592180-85f173990554'), category: 'Thali', isSpecial: true },
      { name: 'Bajra Bhakri Plate', price: 110, imageUrl: unsplash('photo-1512621776951-a57141f2eefd'), category: 'Meal' },
    ]
  );

  await createKhanawal(
    {
      slug: 'tambada-pandhara',
      name: 'Rajaram Gharguti Khanawal',
      phone: '+91 98904 11220',
      address: 'Rajarampuri 6th Lane, Kolhapur 416008',
      area: 'Rajarampuri, Kolhapur',
      city: 'Kolhapur',
      lat: 16.6956,
      lng: 74.2433,
      mapX: 35,
      mapY: 54,
      googleMapsUrl: 'https://maps.google.com/?q=16.6956,74.2433',
      kind: 'nonveg',
      typeLabel: 'Non-Veg',
      rating: 4.9,
      reviewCount: 112,
      badgeTag: 'Authentic Tambda Pandhra',
      priceRange: '₹160–₹260',
      distanceKm: 0.9,
      travelTimeMin: 4,
      description: 'Home-style Kolhapuri mutton & chicken with traditional Tambda Pandhra Rassa.',
      todaysSpecial: 'Mutton Thali with Unlimited Rassa',
      coverImage: unsplash('photo-1565299624946-b28f40a0ae38'),
      status: 'LIVE',
      onboardingTier: 'TEAM_1500',
      marketingPlan: 'PERFORMANCE_MARKETING',
      feeAmount: 1500,
      feeStatus: 'PAID_CONFIRMED',
      renewalDate: nextMonth,
    },
    [
      { name: 'Kolhapuri Mutton Thali', price: 250, imageUrl: unsplash('photo-1565299624946-b28f40a0ae38'), category: 'Thali', isSpecial: true },
      { name: 'Special Chicken Thali', price: 190, imageUrl: unsplash('photo-1546069901-ba9599a7e63c'), category: 'Thali' },
    ]
  );

  await createKhanawal(
    {
      slug: 'saoji-aaji',
      name: 'Aaji’s Saoji Ghar',
      phone: '+91 98225 66778',
      address: 'Dharampeth Extension, Nagpur 440010',
      area: 'Dharampeth, Nagpur',
      city: 'Nagpur',
      lat: 21.1418,
      lng: 79.0609,
      mapX: 60,
      mapY: 42,
      googleMapsUrl: 'https://maps.google.com/?q=21.1418,79.0609',
      kind: 'both',
      typeLabel: 'Veg & Non-Veg',
      rating: 4.7,
      reviewCount: 48,
      badgeTag: 'Vidarbha home kitchen',
      priceRange: '₹110–₹210',
      distanceKm: 1.5,
      travelTimeMin: 7,
      description: 'Warm family kitchen offering Saoji Patodi Rassa & homestyle meals.',
      todaysSpecial: 'Patodi Rassa & Jowar Bhakri',
      coverImage: unsplash('photo-1546069901-ba9599a7e63c'),
      status: 'LIVE',
      onboardingTier: 'SELF_500',
      feeAmount: 500,
      feeStatus: 'PAID_CONFIRMED',
      renewalDate: nextMonth,
    },
    [
      { name: 'Patodi Rassa Thali', price: 140, imageUrl: unsplash('photo-1547592180-85f173990554'), category: 'Thali', isSpecial: true },
      { name: 'Saoji Chicken Plate', price: 200, imageUrl: unsplash('photo-1565299624946-b28f40a0ae38'), category: 'Non-Veg' },
    ]
  );

  // Pending application for Admin review queue
  await createKhanawal(
    {
      slug: 'tulsi-mess-pending',
      name: 'Tulsi Gruha Khanawal',
      phone: '+91 97661 88990',
      address: 'Bavdhan Budruk, Near Chandani Chowk, Pune 411021',
      area: 'Bavdhan, Pune',
      city: 'Pune',
      mapX: 16,
      mapY: 50,
      googleMapsUrl: 'https://maps.google.com/?q=18.5138,73.7795',
      kind: 'veg',
      typeLabel: 'Pure Veg',
      rating: 4.8,
      reviewCount: 0,
      badgeTag: 'New Kitchen',
      priceRange: '₹95–₹150',
      distanceKm: 3.4,
      travelTimeMin: 12,
      description: 'Home-cooked Satvik Maharashtrian thalis prepared by Mrs. Joshi.',
      todaysSpecial: 'Ukadiche Modak & Masala Bhaat',
      coverImage: unsplash('photo-1512621776951-a57141f2eefd'),
      licenseNumber: 'FSSAI-MH-21524098009988',
      foodSafetyDocName: 'Tulsi_FSSAI_Certificate_2026.pdf',
      foodSafetyDocUrl: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
      panNumber: 'ABCDE1234F',
      panDocName: 'Tulsi_Owner_PAN_Card.pdf',
      panDocUrl: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
      aadhaarNumber: 'XXXX-XXXX-4821',
      aadhaarDocName: 'Tulsi_Owner_Aadhaar_Card.pdf',
      aadhaarDocUrl: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
      status: 'PENDING_REVIEW',
      onboardingTier: 'TEAM_1500',
      marketingPlan: 'ALL_PLAN',
      isNotHotelConfirmed: true,
      termsAccepted: true,
      aiCheckStatus: 'PASSED',
      aiCheckNotes: 'Passed automated check: Residential kitchen, valid FSSAI format, no hotel keywords.',
      feeAmount: 1500,
      feeStatus: 'UNPAID',
      adminTagsJson: JSON.stringify(['Awaiting Admin Review']),
    },
    [
      { name: 'Satvik Thali', price: 130, imageUrl: unsplash('photo-1512621776951-a57141f2eefd'), category: 'Thali', isSpecial: true },
    ]
  );

  // Sample incoming order for Vendor Dashboard
  const sampleOrder = await db.transaction(async (tx) => {
    const order = await tx.orm.public.Order.create({
      orderCode: 'KHW-2041',
      customerId: customer.id,
      khanawalId: aai.id,
      status: 'PENDING_VENDOR',
      arrivalWindow: 'In 30 minutes',
      customizationNote: 'Less oil on bhakri, extra thecha please.',
      orderChannel: 'ADVANCE_WEB',
      totalAmount: 210,
      paymentStatus: 'UNPAID',
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    });
    await tx.orm.public.OrderItem.create({
      orderId: order.id,
      menuItemId: aai.menuItems[0].id,
      name: 'Pithla Bhakri Thali',
      price: 140,
      quantity: 1,
    });
    await tx.orm.public.OrderItem.create({
      orderId: order.id,
      menuItemId: aai.menuItems[2].id,
      name: 'Kothimbir Vadi',
      price: 70,
      quantity: 1,
    });
    return order;
  });

  // Sample paid order ready to be updated by vendor
  await db.transaction(async (tx) => {
    const order = await tx.orm.public.Order.create({
      orderCode: 'KHW-2038',
      customerId: customer.id,
      khanawalId: aai.id,
      status: 'PAID',
      arrivalWindow: 'In 45 minutes',
      customizationNote: 'Warm varan bhaat for elder.',
      orderChannel: 'ADVANCE_WEB',
      totalAmount: 140,
      paymentStatus: 'PAID',
      paymentRef: 'UPI-KHW-88412',
      acceptedAt: new Date(Date.now() - 20 * 60 * 1000),
      paidAt: new Date(Date.now() - 15 * 60 * 1000),
    });
    await tx.orm.public.OrderItem.create({
      orderId: order.id,
      menuItemId: aai.menuItems[0].id,
      name: 'Pithla Bhakri Thali',
      price: 140,
      quantity: 1,
    });
  });

  // Sample Reviews including Review Videos & Emoji Feedback
  for (const review of [
    {
      khanawalId: aai.id,
      customerId: customer.id,
      authorName: 'Sneha Joshi',
      emojiSentiment: 'VERY_GOOD',
      rating: 5,
      comment: 'Feels exactly like eating at Aai’s table. Fresh hot jowar bhakri and authentic thecha!',
      tagsJson: JSON.stringify(['Homely', 'Clean Kitchen', 'Fresh Bhakri']),
      videoUrl: 'https://assets.mixkit.co/videos/preview/mixkit-serving-indian-food-on-a-plate-43476-large.mp4',
      isVerifiedDineIn: true,
      moderationStatus: 'APPROVED',
    },
    {
      khanawalId: aai.id,
      authorName: 'Rohan Patil',
      emojiSentiment: 'GOOD',
      rating: 5,
      comment: 'Ordered 30 min ahead and food was ready right when we walked in.',
      tagsJson: JSON.stringify(['On-Time', 'Warm Service']),
      isVerifiedDineIn: true,
      moderationStatus: 'APPROVED',
    },
    {
      khanawalId: mauli.id,
      authorName: 'Vikram Shinde',
      emojiSentiment: 'VERY_GOOD',
      rating: 5,
      comment: 'Best gavran chicken thali in Kothrud without any restaurant oiliness.',
      tagsJson: JSON.stringify(['Authentic Spice', 'Great Portion']),
      videoUrl: 'https://assets.mixkit.co/videos/preview/mixkit-chef-preparing-food-in-the-kitchen-43474-large.mp4',
      isVerifiedDineIn: true,
      moderationStatus: 'APPROVED',
    },
  ]) {
    await db.orm.public.Review.create(review);
  }

  // Featured carousel slides (fully editable by Admin, with English + Marathi + Hindi copy)
  for (const ad of [
    {
      khanawalId: aai.id,
      planType: 'FEATURED_DISH',
      badge: 'Featured Homely Kitchen · Pune',
      headline: 'Homely Maharashtrian food',
      line2: 'cooked fresh every morning',
      subtext: 'in real family kitchens.',
      imageUrl: '/images/carousel-marathi-thali.jpg',
      isCutout: false,
      ctaLabel: 'Visit Aai’s Kitchen',
      ctaType: 'KHANAWAL',
      mealType: 'veg',
      city: 'All',
      sortOrder: 1,
      isActive: true,
      translationsJson: JSON.stringify({
        mr: {
          badge: 'विशेष घरगुती खानावळ · पुणे',
          headline: 'घरगुती महाराष्ट्रीयन जेवण',
          line2: 'दररोज सकाळी ताजे बनवलेले',
          subtext: 'अस्सल घरगुती स्वयंपाकघरांतून.',
          ctaLabel: 'भेट द्या: आईची खानावळ',
        },
        hi: {
          badge: 'प्रमुख घरेलू खानावळ · पुणे',
          headline: 'घर जैसा महाराष्ट्रीयन खाना',
          line2: 'हर सुबह ताज़ा बनाया हुआ',
          subtext: 'असली पारिवारिक रसोई से।',
          ctaLabel: 'देखें: आई की रसोई',
        },
      }),
    },
    {
      khanawalId: aai.id,
      planType: 'FEATURED_DISH',
      badge: 'Featured Kitchen · Pune',
      headline: 'Fresh Pithla Bhakri Thali',
      line2: 'served hot at Aai’s Kitchen,',
      subtext: 'just ₹140 · pure homely veg.',
      imageUrl: '/images/carousel-veg-thali.jpg',
      isCutout: true,
      ctaLabel: 'Visit Aai’s Kitchen',
      ctaType: 'KHANAWAL',
      mealType: 'veg',
      city: 'All',
      sortOrder: 2,
      isActive: true,
      translationsJson: JSON.stringify({
        mr: {
          badge: 'विशेष खानावळ · पुणे',
          headline: 'ताजी पिठलं भाकरी थाळी',
          line2: 'आईच्या खानावळीत गरमागरम,',
          subtext: 'फक्त ₹140 · शुद्ध घरगुती शाकाहारी.',
          ctaLabel: 'भेट द्या: आईची खानावळ',
        },
        hi: {
          badge: 'प्रमुख खानावळ · पुणे',
          headline: 'ताज़ा पिठला भाकरी थाली',
          line2: 'आई की रसोई में गरमागरम,',
          subtext: 'सिर्फ ₹140 · शुद्ध घरेलू शाकाहारी।',
          ctaLabel: 'देखें: आई की रसोई',
        },
      }),
    },
    {
      khanawalId: mauli.id,
      planType: 'WEEKEND_SPECIAL',
      badge: 'Featured Kitchen · Pune',
      headline: 'Weekend Gavran Chicken',
      line2: 'slow-cooked in kala masala,',
      subtext: 'limited fresh batches at Mauli.',
      imageUrl: '/images/carousel-gavran-thali.jpg',
      isCutout: true,
      ctaLabel: 'Visit Mauli Khanawal',
      ctaType: 'KHANAWAL',
      mealType: 'nonveg',
      city: 'All',
      sortOrder: 3,
      isActive: true,
      translationsJson: JSON.stringify({
        mr: {
          badge: 'विशेष खानावळ · पुणे',
          headline: 'वीकेंड स्पेशल गावरान चिकन',
          line2: 'काळा मसाला थाळी माऊली खानावळीत,',
          subtext: 'मर्यादित ताज्या बॅचमध्ये उपलब्ध.',
          ctaLabel: 'भेट द्या: माऊली खानावळ',
        },
        hi: {
          badge: 'प्रमुख खानावळ · पुणे',
          headline: 'वीकेंड स्पेशल गावरान चिकन',
          line2: 'काला मसाला थाली माऊली खानावळ में,',
          subtext: 'सीमित ताज़ा बैच में उपलब्ध।',
          ctaLabel: 'देखें: माऊली खानावळ',
        },
      }),
    },
    {
      khanawalId: null,
      planType: 'PARTNER_PROMO',
      badge: 'Partner With Khanaval',
      headline: 'Serve families nearby',
      line2: 'with dignified home dining',
      subtext: 'and zero commission traps.',
      imageUrl: '/images/thali-hero.jpg',
      isCutout: false,
      ctaLabel: 'List your Khanaval',
      ctaType: 'ENROLL',
      mealType: 'all',
      city: 'All',
      sortOrder: 4,
      isActive: true,
      translationsJson: JSON.stringify({
        mr: {
          badge: 'खानावळसोबत भागीदारी करा',
          headline: 'जवळच्या कुटुंबांपर्यंत पोहोचा',
          line2: 'सन्मानजनक घरगुती जेवणासह',
          subtext: 'कोणत्याही कमिशनच्या कटकटीशिवाय.',
          ctaLabel: 'तुमची खानावळ जोडा',
        },
        hi: {
          badge: 'खानावळ के साथ जुड़ें',
          headline: 'पास के परिवारों को परोसें',
          line2: 'सम्मानजनक घरेलू भोजन के साथ',
          subtext: 'बिना किसी कमीशन झंझट के।',
          ctaLabel: 'अपनी खानावळ जोड़ें',
        },
      }),
    },
  ]) {
    await db.orm.public.AdCampaign.create(ad);
  }

  await db.orm.public.AuditLog.create({
    actorId: admin.id,
    actorRole: 'ADMIN',
    action: 'PILOT_SEED_INITIALIZED',
    entityType: 'SYSTEM',
    entityId: 'pune-pilot',
    detailsJson: JSON.stringify({ sampleOrderCode: sampleOrder.orderCode, cities: ['Pune', 'Mumbai', 'Nashik', 'Kolhapur', 'Nagpur'] }),
  });

  console.log('Seed completed successfully.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
