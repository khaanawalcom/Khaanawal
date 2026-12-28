const express = require('express');
const { or } = require('@prisma/orm-postgres/orm-client');
const prisma = require('../lib/prisma');
const { optionalAuth, requireRole, logAudit } = require('../middleware/auth');
const {
  clamp,
  resolveKhanawalCoordinates,
} = require('../lib/geo');
const {
  resolveVendorPlan,
  isRazorpayEnabled,
  verifyRazorpayPayment,
} = require('../lib/razorpay');
const { redeemPromoForShop } = require('../lib/promo');
const {
  cancelPendingRemindersForOrder,
  enqueueOrderLifecycleEvent,
} = require('../lib/notificationQueue');
const {
  encryptField,
  decryptField,
  isMaskedPlaceholder,
  decryptKhanawalFields,
} = require('../lib/crypto');

function decryptOrderCustomer(order) {
  if (!order || !order.customer) return order;
  return {
    ...order,
    customer: {
      ...order.customer,
      phone: decryptField(order.customer.phone),
      email: decryptField(order.customer.email),
    },
  };
}

const router = express.Router();

function runAiEnrollmentCheck({ name, description, isNotHotelConfirmed, termsAccepted, licenseNumber }) {
  const combined = `${name} ${description}`.toLowerCase();
  const blockedWords = ['hotel', 'resort', 'bar & grill', 'lounge', 'pub', 'fine dining', 'multi-cuisine restaurant'];
  const flaggedWord = blockedWords.find((w) => combined.includes(w));

  if (!isNotHotelConfirmed || !termsAccepted) {
    return {
      status: 'NEEDS_REVIEW',
      notes: 'Mandatory confirmation ("Not a Hotel / Restaurant" and Terms & Conditions) is incomplete.',
    };
  }
  if (flaggedWord) {
    return {
      status: 'NEEDS_REVIEW',
      notes: `AI Policy Flag: Detected "${flaggedWord}". Platform is exclusively for homely Khanavals/messes, not commercial hotels or restaurants.`,
    };
  }
  if (!licenseNumber || licenseNumber.trim().length < 5) {
    return {
      status: 'NEEDS_REVIEW',
      notes: 'AI Check: License/FSSAI reference missing or short; admin manual verification advised.',
    };
  }
  return {
    status: 'PASSED',
    notes: 'AI Pre-Check Passed: Authentic home-style Khanaval profile, T&C accepted, No-Hotel rule confirmed.',
  };
}

async function assertOwnerOrAdmin(khanawalIdOrSlug, user) {
  const shop = await prisma.orm.public.Khanawal
    .where((k) => or(k.id.eq(khanawalIdOrSlug), k.slug.eq(khanawalIdOrSlug)))
    .first();
  if (!shop) return { errorStatus: 404, error: 'Khanaval not found.' };
  if (user.role !== 'ADMIN' && shop.ownerId !== user.id) {
    return { errorStatus: 403, error: 'Access denied. You can only manage your own Khanaval.' };
  }
  return { shop };
}

async function assertOwner(khanawalIdOrSlug, userId) {
  return assertOwnerOrAdmin(khanawalIdOrSlug, { id: userId, role: 'VENDOR' });
}

// POST /api/vendor/enroll -> Submit application (one shop per Vendor owner)
router.post('/enroll', optionalAuth, async (req, res) => {
  try {
    if (req.user?.role === 'VENDOR') {
      const existingShop = await prisma.orm.public.Khanawal
        .where({ ownerId: req.user.id })
        .first();
      if (existingShop) {
        return res.status(409).json({
          error: `Your account already owns "${existingShop.name}". One vendor account manages one Khanaval shop.`,
        });
      }
    }

    const {
      name,
      phone,
      address,
      area,
      city = 'Pune',
      googleMapsUrl,
      lat = 18.5074,
      lng = 73.8077,
      kind = 'veg',
      hours = '11:30 AM – 3:00 PM · 7:30 PM – 10:00 PM',
      todaysSpecial = '',
      description = 'Homely fresh meals prepared daily.',
      licenseNumber = '',
      isNotHotelConfirmed = false,
      termsAccepted = false,
      menuItems = [],
      razorpay_payment_id,
      razorpay_order_id,
      razorpay_signature,
    } = req.body;

    if (!name || !phone || !area) {
      return res.status(400).json({ error: 'Business name, phone number, and area are required.' });
    }
    if (!isNotHotelConfirmed) {
      return res.status(400).json({
        error: 'Mandatory Alert: You must confirm this is a homely Khanaval and NOT a hotel or commercial restaurant.',
      });
    }
    if (!termsAccepted) {
      return res.status(400).json({ error: 'Please accept the Terms & Conditions for AI & Admin review.' });
    }

    const aiCheck = runAiEnrollmentCheck({
      name,
      description,
      isNotHotelConfirmed,
      termsAccepted,
      licenseNumber,
    });

    const slugBase = String(name)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const slug = `${slugBase || 'khanawal'}-${Date.now().toString().slice(-4)}`;

    if (hours !== undefined && !String(hours).trim()) {
      return res.status(400).json({ error: '1st Shift serving hours are compulsory.' });
    }

    const typeLabel =
      kind === 'nonveg' ? 'Non-Veg' : kind === 'both' ? 'Veg & Non-Veg' : 'Pure Veg';
    const { plan, amountInr: feeAmount } = resolveVendorPlan({ requestedPlan: 'REGISTRATION' });

    let verifiedPayment = null;
    if (isRazorpayEnabled()) {
      verifiedPayment = await verifyRazorpayPayment({
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature,
        expectedAmountInr: feeAmount,
      });
    }

    const parsedMenu =
      Array.isArray(menuItems) && menuItems.length > 0
        ? menuItems
            .filter((m) => m.name && m.price)
            .map((m) => ({
              name: String(m.name),
              price: parseInt(m.price, 10) || 120,
              imageUrl:
                m.imageUrl ||
                'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=700&q=80',
              category: m.category || 'Thali',
              isAvailable: true,
              isSpecial: Boolean(m.isSpecial),
            }))
        : [
            {
              name: todaysSpecial || 'Daily Homely Thali',
              price: 130,
              imageUrl:
                'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=700&q=80',
              category: 'Thali',
              isAvailable: true,
              isSpecial: true,
            },
          ];

    const resolvedLoc = await resolveKhanawalCoordinates({
      googleMapsUrl,
      lat,
      lng,
      address,
      area,
      city,
      name,
      preferGmbOverPin: Boolean(googleMapsUrl && String(googleMapsUrl).trim()),
    });
    const resolvedLat = resolvedLoc.lat;
    const resolvedLng = resolvedLoc.lng;

    const khanawal = await prisma.transaction(async (tx) => {
      const created = await tx.orm.public.Khanawal.create({
        slug,
        name: String(name).trim(),
        ownerId: req.user?.role === 'VENDOR' ? req.user.id : null,
        phone: encryptField(String(phone).trim()),
        address: String(address || `${area}, ${city}`).trim(),
        area: `${area}${String(area).toLowerCase().includes(city.toLowerCase()) ? '' : `, ${city}`}`,
        city: String(city).trim(),
        lat: resolvedLat,
        lng: resolvedLng,
        mapX: Math.floor(15 + Math.random() * 65),
        mapY: Math.floor(20 + Math.random() * 55),
        googleMapsUrl: googleMapsUrl || `https://maps.google.com/?q=${encodeURIComponent(`${name} ${area} ${city}`)}`,
        kind,
        typeLabel,
        badgeTag: 'New Kitchen',
        priceRange: '₹90–₹180',
        distanceKm: 1.5,
        travelTimeMin: 6,
        description,
        hours,
        todaysSpecial: todaysSpecial || null,
        coverImage:
          'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=700&q=80',
        licenseNumber: licenseNumber ? encryptField(String(licenseNumber).trim()) : null,
        status: 'PENDING_REVIEW',
        onboardingTier: plan,
        marketingPlan: 'NONE',
        planBillingCycle: plan,
        isNotHotelConfirmed: Boolean(isNotHotelConfirmed),
        termsAccepted: Boolean(termsAccepted),
        aiCheckStatus: aiCheck.status,
        aiCheckNotes: `${aiCheck.notes}${verifiedPayment ? ` · Razorpay Paid (${verifiedPayment.paymentId})` : ''}`,
        feeAmount: verifiedPayment ? verifiedPayment.amountInr : feeAmount,
        feeStatus: verifiedPayment ? 'PAID_CONFIRMED' : 'UNPAID',
        adminTagsJson: JSON.stringify(['New Enrollment']),
      });
      for (const item of parsedMenu) {
        await tx.orm.public.MenuItem.create({ ...item, khanawalId: created.id });
      }
      return tx.orm.public.Khanawal.include('menuItems').first({ id: created.id });
    });

    await logAudit({
      actorId: req.user?.id || null,
      actorRole: req.user?.role || 'VENDOR_APPLICANT',
      action: 'VENDOR_ENROLLED',
      entityType: 'KHANAWAL',
      entityId: khanawal.id,
      details: {
        name: khanawal.name,
        city: khanawal.city,
        onboardingTier: plan,
        marketingPlan: 'NONE',
        aiCheck,
        ...(verifiedPayment ? { razorpayPaymentId: verifiedPayment.paymentId } : {}),
      },
    });

    res.status(201).json({
      khanawal: decryptKhanawalFields(khanawal, { includeKyc: true, maskSensitiveIds: true }),
      aiCheck,
    });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// GET /api/vendor/dashboard -> Scoped to logged-in VENDOR's own shops, or any requested shop when ADMIN inspects
router.get('/dashboard', requireRole('VENDOR', 'ADMIN'), async (req, res) => {
  try {
    const { khanawalId } = req.query;
    const isAdmin = req.user.role === 'ADMIN';
    const myKhanawals = await (
      isAdmin
        ? prisma.orm.public.Khanawal
            .select('id', 'slug', 'name', 'city', 'status')
            .orderBy((k) => k.name.asc())
        : prisma.orm.public.Khanawal
            .select('id', 'slug', 'name', 'city', 'status')
            .where({ ownerId: req.user.id })
            .orderBy((k) => k.createdAt.asc())
    ).all();

    if (myKhanawals.length === 0) {
      return res.json({ khanawals: [], activeKhanawal: null, orders: [], isAdminPreview: isAdmin });
    }

    const requested = khanawalId
      ? myKhanawals.find((k) => k.id === String(khanawalId) || k.slug === String(khanawalId))
      : null;

    const targetId = requested ? requested.id : myKhanawals[0].id;
    const target = await prisma.orm.public.Khanawal
      .include('menuItems')
      .include('reviews', (r) => r.orderBy((x) => x.createdAt.desc()))
      .include('adCampaigns', (a) => a.orderBy((x) => x.createdAt.desc()))
      .first({ id: targetId });

    const orders = await prisma.orm.public.Order
      .where({ khanawalId: target.id })
      .include('items')
      .include('customer', (c) => c.select('name', 'phone', 'email'))
      .orderBy((o) => o.createdAt.desc())
      .all();

    res.json({
      khanawals: myKhanawals,
      activeKhanawal: decryptKhanawalFields(target, { includeKyc: true, maskSensitiveIds: !isAdmin }),
      orders: orders.map(decryptOrderCustomer),
      isAdminPreview: isAdmin,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/vendor/onboarding/:id -> Submit first 6 months registration (₹200 First-Time Offer, reg. ₹1,200) after seller login
router.post('/onboarding/:id', requireRole('VENDOR', 'ADMIN'), async (req, res) => {
  try {
    const check = await assertOwnerOrAdmin(req.params.id, req.user);
    if (check.error) return res.status(check.errorStatus).json({ error: check.error });

    const {
      onboardingTier = 'PLAN_6M',
      licenseNumber = '',
      foodSafetyDocName = '',
      foodSafetyDocUrl = '',
      panNumber = '',
      panDocName = '',
      panDocUrl = '',
      aadhaarNumber = '',
      aadhaarDocName = '',
      aadhaarDocUrl = '',
      // Full kitchen startup fields
      name,
      phone,
      city,
      area,
      address,
      kind,
      badgeTag,
      hours,
      priceRange,
      todaysSpecial,
      description,
      coverImage,
      photos,
      distanceKm,
      travelTimeMin,
      lat,
      lng,
      googleMapsUrl,
      isCallOrderEnabled,
      menuItems = [],
      dishName,
      dishPrice,
      teamNotes = '',
      paymentReference = '',
      promoCode = '',
      razorpay_payment_id,
      razorpay_order_id,
      razorpay_signature,
    } = req.body || {};

    const { plan: cleanTier, amountInr: feeAmount, days: planDays } = resolveVendorPlan({
      requestedPlan: onboardingTier || 'PLAN_6M',
    });

    if (!foodSafetyDocUrl && (!licenseNumber || String(licenseNumber).trim().length < 4)) {
      return res.status(400).json({
        error: 'Please upload your FSSAI / Food Safety Document or enter a valid License Number.',
      });
    }
    if (!panDocUrl && !panNumber) {
      return res.status(400).json({
        error: 'Please provide your PAN Card number or upload your PAN Card document.',
      });
    }
    if (!aadhaarDocUrl && !aadhaarNumber) {
      return res.status(400).json({
        error: 'Please provide your Aadhaar Card number or upload your Aadhaar Card document.',
      });
    }

    let redeemedPromo = null;
    let verifiedPayment = null;
    if (promoCode && String(promoCode).trim()) {
      redeemedPromo = await redeemPromoForShop({
        code: promoCode,
        user: req.user,
        shop: check.shop,
        requestedPlan: cleanTier,
      });
    } else if (isRazorpayEnabled()) {
      verifiedPayment = await verifyRazorpayPayment({
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature,
        expectedAmountInr: feeAmount,
      });
    }

    const typeLabel =
      kind === 'nonveg' ? 'Non-Veg' : kind === 'both' ? 'Veg & Non-Veg' : kind === 'veg' ? 'Pure Veg' : undefined;

    const effectiveGmbUrl =
      googleMapsUrl !== undefined ? String(googleMapsUrl).trim() : check.shop.googleMapsUrl;
    const gmbChanged =
      googleMapsUrl !== undefined &&
      String(googleMapsUrl).trim() &&
      String(googleMapsUrl).trim() !== String(check.shop.googleMapsUrl || '').trim();
    const shouldResolveCoords =
      gmbChanged ||
      lat !== undefined ||
      lng !== undefined ||
      address !== undefined ||
      area !== undefined ||
      city !== undefined;

    let parsedLat;
    let parsedLng;
    if (shouldResolveCoords) {
      const resolvedLoc = await resolveKhanawalCoordinates({
        googleMapsUrl: effectiveGmbUrl,
        lat: lat !== undefined && lat !== '' ? lat : check.shop.lat,
        lng: lng !== undefined && lng !== '' ? lng : check.shop.lng,
        address: address !== undefined ? address : check.shop.address,
        area: area !== undefined ? area : check.shop.area,
        city: city !== undefined ? city : check.shop.city,
        name: name !== undefined ? name : check.shop.name,
        preferGmbOverPin: Boolean(gmbChanged || (effectiveGmbUrl && !String(effectiveGmbUrl).includes('maps.google.com/?q='))),
      });
      parsedLat = resolvedLoc.lat;
      parsedLng = resolvedLoc.lng;
    }
    const parsedDistance =
      distanceKm !== undefined && distanceKm !== '' && !Number.isNaN(Number(distanceKm))
        ? Math.max(0.1, Number(distanceKm))
        : undefined;
    const parsedTravelTime =
      travelTimeMin !== undefined && travelTimeMin !== '' && !Number.isNaN(Number(travelTimeMin))
        ? Math.max(1, Math.round(Number(travelTimeMin)))
        : undefined;

    const paymentNote = redeemedPromo
      ? `Free via Admin Promo Code (${redeemedPromo.code} -> ₹0)`
      : verifiedPayment
      ? `Razorpay Paid (${verifiedPayment.paymentId})`
      : paymentReference && String(paymentReference).trim()
      ? `Payment Ref: ${String(paymentReference).trim()}`
      : 'Payment submitted (awaiting Admin confirmation)';

    const planTitle = cleanTier === 'PLAN_1Y' ? '1 Year Plan (₹2,000)' : '6 Months Plan (₹1,000)';
    const modeTag = `[${cleanTier}_SUBMITTED] ${planTitle} · ${paymentNote}${
      teamNotes ? ` · Note: ${String(teamNotes).trim()}` : ''
    }`;

    const rawLicense = String(licenseNumber || '').trim();
    const rawPan = String(panNumber || '').trim().toUpperCase();
    const rawAadhaar = String(aadhaarNumber || '').trim();

    const updated = await prisma.orm.public.Khanawal
      .where({ id: check.shop.id })
      .update({
        onboardingTier: cleanTier,
        marketingPlan: 'NONE',
        planBillingCycle: cleanTier,
        feeAmount: redeemedPromo ? 0 : verifiedPayment ? verifiedPayment.amountInr : feeAmount,
        feeStatus: redeemedPromo || verifiedPayment ? 'PAID_CONFIRMED' : 'UNPAID',
        ...(redeemedPromo || verifiedPayment
          ? { renewalDate: new Date(Date.now() + planDays * 24 * 60 * 60 * 1000) }
          : {}),
        ...(redeemedPromo ? { promoCodeUsed: redeemedPromo.code } : {}),
        status: 'PENDING_REVIEW',
        licenseNumber: rawLicense ? encryptField(rawLicense) : check.shop.licenseNumber || null,
        foodSafetyDocName:
          foodSafetyDocName || (foodSafetyDocUrl ? 'Food_Safety_Document' : check.shop.foodSafetyDocName),
        foodSafetyDocUrl: foodSafetyDocUrl
          ? encryptField(String(foodSafetyDocUrl))
          : check.shop.foodSafetyDocUrl || null,
        panNumber:
          rawPan && !isMaskedPlaceholder(rawPan)
            ? encryptField(rawPan)
            : check.shop.panNumber || null,
        panDocName: panDocName || (panDocUrl ? 'PAN_Card_Document' : check.shop.panDocName),
        panDocUrl: panDocUrl ? encryptField(String(panDocUrl)) : check.shop.panDocUrl || null,
        aadhaarNumber:
          rawAadhaar && !isMaskedPlaceholder(rawAadhaar)
            ? encryptField(rawAadhaar)
            : check.shop.aadhaarNumber || null,
        aadhaarDocName: aadhaarDocName || (aadhaarDocUrl ? 'Aadhaar_Card_Document' : check.shop.aadhaarDocName),
        aadhaarDocUrl: aadhaarDocUrl
          ? encryptField(String(aadhaarDocUrl))
          : check.shop.aadhaarDocUrl || null,
        ...(name !== undefined && String(name).trim() ? { name: String(name).trim() } : {}),
        ...(phone !== undefined && String(phone).trim()
          ? { phone: encryptField(String(phone).trim()) }
          : {}),
        ...(city !== undefined && String(city).trim() ? { city: String(city).trim() } : {}),
        ...(area !== undefined && String(area).trim() ? { area: String(area).trim() } : {}),
        ...(address !== undefined && String(address).trim() ? { address: String(address).trim() } : {}),
        ...(kind !== undefined ? { kind, typeLabel } : {}),
        ...(badgeTag !== undefined && String(badgeTag).trim() ? { badgeTag: String(badgeTag).trim() } : {}),
        ...(hours !== undefined && String(hours).trim() ? { hours: String(hours).trim() } : {}),
        ...(priceRange !== undefined && String(priceRange).trim()
          ? { priceRange: String(priceRange).trim() }
          : {}),
        ...(todaysSpecial !== undefined ? { todaysSpecial } : {}),
        ...(description !== undefined && String(description).trim()
          ? { description: String(description).trim() }
          : {}),
        ...(coverImage !== undefined && String(coverImage).trim()
          ? { coverImage: String(coverImage).trim() }
          : {}),
        ...(Array.isArray(photos) ? { photosJson: JSON.stringify(photos.filter(Boolean)) } : {}),
        ...(parsedDistance !== undefined ? { distanceKm: parsedDistance } : {}),
        ...(parsedTravelTime !== undefined ? { travelTimeMin: parsedTravelTime } : {}),
        ...(parsedLat !== undefined ? { lat: parsedLat } : {}),
        ...(parsedLng !== undefined ? { lng: parsedLng } : {}),
        ...(googleMapsUrl !== undefined && String(googleMapsUrl).trim()
          ? { googleMapsUrl: String(googleMapsUrl).trim() }
          : {}),
        ...(isCallOrderEnabled !== undefined
          ? { isCallOrderEnabled: Boolean(isCallOrderEnabled) }
          : {}),
        ...(teamNotes ? { recommendations: String(teamNotes).trim() } : {}),
        aiCheckStatus: 'PASSED',
        aiCheckNotes: modeTag,
      });

    const normalizedDishes =
      Array.isArray(menuItems) && menuItems.length > 0
        ? menuItems
            .filter((m) => m && String(m.name || '').trim())
            .map((m) => ({
              name: String(m.name).trim(),
              price: parseInt(m.price, 10) || 130,
              category: String(m.category || 'Thali'),
              isSpecial: Boolean(m.isSpecial),
              imageUrl:
                (m.imageUrl && String(m.imageUrl).trim()) ||
                (coverImage && String(coverImage).trim()) ||
                check.shop.coverImage ||
                '/images/thali-hero.jpg',
            }))
        : dishName && String(dishName).trim()
        ? [
            {
              name: String(dishName).trim(),
              price: parseInt(dishPrice, 10) || 130,
              category: 'Thali',
              isSpecial: true,
              imageUrl:
                (coverImage && String(coverImage).trim()) ||
                check.shop.coverImage ||
                '/images/thali-hero.jpg',
            },
          ]
        : [];

    if (normalizedDishes.length > 0) {
      const existingItems = await prisma.orm.public.MenuItem
        .where({ khanawalId: check.shop.id })
        .all();
      // Remove initial signup placeholder if present before inserting seller-defined dishes
      for (const oldItem of existingItems) {
        if (oldItem.name === 'Daily Homely Thali' && existingItems.length === 1) {
          await prisma.orm.public.MenuItem.where({ id: oldItem.id }).delete();
        }
      }
      for (const d of normalizedDishes) {
        await prisma.orm.public.MenuItem.create({
          khanawalId: check.shop.id,
          name: d.name,
          price: d.price,
          category: d.category,
          isSpecial: d.isSpecial,
          isAvailable: true,
          imageUrl: d.imageUrl,
        });
      }
      await syncTodaysSpecialFromMenu(check.shop.id);
    }

    await logAudit({
      actorId: req.user.id,
      actorRole: req.user.role,
      action: redeemedPromo ? 'PROMO_CODE_REDEEMED' : 'VENDOR_ONBOARDING_SUBMITTED',
      entityType: 'KHANAWAL',
      entityId: check.shop.id,
      details: {
        onboardingTier: cleanTier,
        feeAmount: redeemedPromo ? 0 : feeAmount,
        promoCode: redeemedPromo?.code || null,
        paymentNote,
        razorpayPaymentId: verifiedPayment?.paymentId || null,
      },
    });

    res.json({
      khanawal: decryptKhanawalFields(updated, {
        includeKyc: true,
        maskSensitiveIds: req.user.role !== 'ADMIN',
      }),
    });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// PATCH /api/vendor/listing/:id -> Update full shop profile (owner OR Team Khanaval / Admin)
router.patch('/listing/:id', requireRole('VENDOR', 'ADMIN'), async (req, res) => {
  try {
    const check = await assertOwnerOrAdmin(req.params.id, req.user);
    if (check.error) return res.status(check.errorStatus).json({ error: check.error });

    const {
      name,
      description,
      city,
      area,
      address,
      phone,
      googleMapsUrl,
      licenseNumber,
      badgeTag,
      kind,
      hours,
      todaysSpecial,
      priceRange,
      distanceKm,
      travelTimeMin,
      lat,
      lng,
      mapX,
      mapY,
      coverImage,
      photos,
      foodSafetyDocName,
      foodSafetyDocUrl,
      panNumber,
      panDocName,
      panDocUrl,
      aadhaarNumber,
      aadhaarDocName,
      aadhaarDocUrl,
      isCallOrderEnabled,
      // Admin-only full control fields
      status,
      feeStatus,
      feeAmount,
      onboardingTier,
      planBillingCycle,
      renewalDate,
      rejectionReason,
      recommendations,
      adminTags,
    } = req.body;

    if (hours !== undefined && !String(hours).trim()) {
      return res.status(400).json({ error: '1st Shift serving hours are compulsory.' });
    }

    const typeLabel =
      kind === 'nonveg' ? 'Non-Veg' : kind === 'both' ? 'Veg & Non-Veg' : kind === 'veg' ? 'Pure Veg' : undefined;

    const parsedDistance =
      distanceKm !== undefined && distanceKm !== '' && !Number.isNaN(Number(distanceKm))
        ? Math.max(0.1, Number(distanceKm))
        : undefined;
    const parsedTravelTime =
      travelTimeMin !== undefined && travelTimeMin !== '' && !Number.isNaN(Number(travelTimeMin))
        ? Math.max(1, Math.round(Number(travelTimeMin)))
        : undefined;

    const effectiveGmbUrl =
      googleMapsUrl !== undefined ? String(googleMapsUrl).trim() : check.shop.googleMapsUrl;
    const gmbChanged =
      googleMapsUrl !== undefined &&
      String(googleMapsUrl).trim() &&
      String(googleMapsUrl).trim() !== String(check.shop.googleMapsUrl || '').trim();
    const shouldResolveCoords =
      gmbChanged ||
      lat !== undefined ||
      lng !== undefined ||
      address !== undefined ||
      area !== undefined ||
      city !== undefined;

    let parsedLat;
    let parsedLng;
    if (shouldResolveCoords) {
      const resolvedLoc = await resolveKhanawalCoordinates({
        googleMapsUrl: effectiveGmbUrl,
        lat: lat !== undefined && lat !== '' ? lat : check.shop.lat,
        lng: lng !== undefined && lng !== '' ? lng : check.shop.lng,
        address: address !== undefined ? address : check.shop.address,
        area: area !== undefined ? area : check.shop.area,
        city: city !== undefined ? city : check.shop.city,
        name: name !== undefined ? name : check.shop.name,
        preferGmbOverPin: Boolean(gmbChanged || (effectiveGmbUrl && !String(effectiveGmbUrl).includes('maps.google.com/?q='))),
      });
      parsedLat = resolvedLoc.lat;
      parsedLng = resolvedLoc.lng;
    }
    const parsedMapX =
      mapX !== undefined && mapX !== '' && Number.isFinite(Number(mapX))
        ? Math.round(clamp(Number(mapX), 8, 88))
        : undefined;
    const parsedMapY =
      mapY !== undefined && mapY !== '' && Number.isFinite(Number(mapY))
        ? Math.round(clamp(Number(mapY), 12, 84))
        : undefined;

    const isAdminActor = req.user.role === 'ADMIN';
    const rawPanUpdate = panNumber !== undefined ? String(panNumber).trim().toUpperCase() : undefined;
    const rawAadhaarUpdate = aadhaarNumber !== undefined ? String(aadhaarNumber).trim() : undefined;

    await prisma.orm.public.Khanawal.where({ id: check.shop.id }).update({
      ...(name !== undefined && String(name).trim() ? { name: String(name).trim() } : {}),
      ...(description !== undefined ? { description } : {}),
      ...(city !== undefined && String(city).trim() ? { city: String(city).trim() } : {}),
      ...(area !== undefined ? { area } : {}),
      ...(address !== undefined ? { address } : {}),
      ...(phone !== undefined ? { phone: phone ? encryptField(String(phone).trim()) : '' } : {}),
      ...(googleMapsUrl !== undefined ? { googleMapsUrl } : {}),
      ...(licenseNumber !== undefined
        ? { licenseNumber: licenseNumber ? encryptField(String(licenseNumber).trim()) : null }
        : {}),
      ...(foodSafetyDocName !== undefined ? { foodSafetyDocName } : {}),
      ...(foodSafetyDocUrl !== undefined
        ? { foodSafetyDocUrl: foodSafetyDocUrl ? encryptField(String(foodSafetyDocUrl)) : null }
        : {}),
      ...(rawPanUpdate !== undefined && !isMaskedPlaceholder(rawPanUpdate)
        ? { panNumber: rawPanUpdate ? encryptField(rawPanUpdate) : null }
        : {}),
      ...(panDocName !== undefined ? { panDocName } : {}),
      ...(panDocUrl !== undefined
        ? { panDocUrl: panDocUrl ? encryptField(String(panDocUrl)) : null }
        : {}),
      ...(rawAadhaarUpdate !== undefined && !isMaskedPlaceholder(rawAadhaarUpdate)
        ? { aadhaarNumber: rawAadhaarUpdate ? encryptField(rawAadhaarUpdate) : null }
        : {}),
      ...(aadhaarDocName !== undefined ? { aadhaarDocName } : {}),
      ...(aadhaarDocUrl !== undefined
        ? { aadhaarDocUrl: aadhaarDocUrl ? encryptField(String(aadhaarDocUrl)) : null }
        : {}),
      ...(badgeTag !== undefined && String(badgeTag).trim() ? { badgeTag: String(badgeTag).trim() } : {}),
      ...(kind !== undefined ? { kind, typeLabel } : {}),
      ...(hours !== undefined ? { hours } : {}),
      ...(todaysSpecial !== undefined ? { todaysSpecial } : {}),
      ...(priceRange !== undefined ? { priceRange } : {}),
      ...(parsedDistance !== undefined ? { distanceKm: parsedDistance } : {}),
      ...(parsedTravelTime !== undefined ? { travelTimeMin: parsedTravelTime } : {}),
      ...(parsedLat !== undefined ? { lat: parsedLat } : {}),
      ...(parsedLng !== undefined ? { lng: parsedLng } : {}),
      ...(parsedMapX !== undefined ? { mapX: parsedMapX } : {}),
      ...(parsedMapY !== undefined ? { mapY: parsedMapY } : {}),
      ...(coverImage !== undefined && String(coverImage).trim() ? { coverImage: String(coverImage).trim() } : {}),
      ...(Array.isArray(photos) ? { photosJson: JSON.stringify(photos.filter(Boolean)) } : {}),
      ...(isCallOrderEnabled !== undefined ? { isCallOrderEnabled: Boolean(isCallOrderEnabled) } : {}),
      ...(isAdminActor &&
      ['PENDING_REVIEW', 'APPROVED_FEE_PENDING', 'LIVE', 'NOT_APPROVED', 'SUSPENDED'].includes(status)
        ? { status }
        : {}),
      ...(isAdminActor && ['UNPAID', 'PAID_CONFIRMED'].includes(feeStatus) ? { feeStatus } : {}),
      ...(isAdminActor && feeAmount !== undefined && feeAmount !== '' && Number.isFinite(Number(feeAmount))
        ? { feeAmount: Math.max(0, Math.round(Number(feeAmount))) }
        : {}),
      ...(isAdminActor && ['FIRST_6M', 'SECOND_6M'].includes(onboardingTier)
        ? { onboardingTier }
        : {}),
      ...(isAdminActor && ['FIRST_6M', 'SECOND_6M'].includes(planBillingCycle)
        ? { planBillingCycle }
        : {}),
      ...(isAdminActor && renewalDate !== undefined
        ? { renewalDate: renewalDate ? new Date(renewalDate) : null }
        : {}),
      ...(isAdminActor && rejectionReason !== undefined ? { rejectionReason: rejectionReason || null } : {}),
      ...(isAdminActor && recommendations !== undefined ? { recommendations: recommendations || null } : {}),
      ...(isAdminActor && Array.isArray(adminTags)
        ? { adminTagsJson: JSON.stringify(adminTags.map((t) => String(t).trim()).filter(Boolean)) }
        : {}),
    });

    const updated = await prisma.orm.public.Khanawal
      .include('menuItems')
      .include('reviews', (r) => r.orderBy((x) => x.createdAt.desc()))
      .include('adCampaigns', (a) => a.orderBy((x) => x.createdAt.desc()))
      .first({ id: check.shop.id });

    await logAudit({
      actorId: req.user.id,
      actorRole: req.user.role,
      action: 'LISTING_UPDATED',
      entityType: 'KHANAWAL',
      entityId: updated.id,
      details: { name: updated.name, hours: updated.hours, todaysSpecial: updated.todaysSpecial },
    });

    res.json({
      khanawal: decryptKhanawalFields(updated, { includeKyc: true, maskSensitiveIds: !isAdminActor }),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

async function syncTodaysSpecialFromMenu(khanawalId) {
  const items = await prisma.orm.public.MenuItem.where({ khanawalId }).all();
  const specialNames = items
    .filter((m) => m.isSpecial && m.isAvailable)
    .map((m) => m.name)
    .filter(Boolean);
  const nextSpecial = specialNames.join(', ');
  await prisma.orm.public.Khanawal
    .where({ id: khanawalId })
    .update({ todaysSpecial: nextSpecial || null });
  return nextSpecial;
}

// PATCH /api/vendor/menu/:menuItemId -> Edit dish details or toggle availability (owner or Admin)
router.patch('/menu/:menuItemId', requireRole('VENDOR', 'ADMIN'), async (req, res) => {
  try {
    const existing = await prisma.orm.public.MenuItem
      .include('khanawal')
      .first({ id: req.params.menuItemId });
    if (!existing) return res.status(404).json({ error: 'Menu item not found.' });
    if (req.user.role !== 'ADMIN' && existing.khanawal.ownerId !== req.user.id) {
      return res.status(403).json({ error: 'Access denied. You can only edit your own menu.' });
    }

    const { name, price, category, imageUrl, isAvailable, isSpecial } = req.body;
    const item = await prisma.orm.public.MenuItem.where({ id: existing.id }).update({
      ...(name !== undefined && String(name).trim() ? { name: String(name).trim() } : {}),
      ...(price !== undefined ? { price: parseInt(price, 10) } : {}),
      ...(category !== undefined ? { category } : {}),
      ...(imageUrl !== undefined && String(imageUrl).trim() ? { imageUrl: String(imageUrl).trim() } : {}),
      ...(isAvailable !== undefined ? { isAvailable: Boolean(isAvailable) } : {}),
      ...(isSpecial !== undefined ? { isSpecial: Boolean(isSpecial) } : {}),
    });

    let todaysSpecial;
    if (
      isSpecial !== undefined ||
      isAvailable !== undefined ||
      (name !== undefined && existing.isSpecial)
    ) {
      todaysSpecial = await syncTodaysSpecialFromMenu(existing.khanawalId);
    }

    res.json({ menuItem: item, ...(todaysSpecial !== undefined ? { todaysSpecial } : {}) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/vendor/menu/:menuItemId -> Remove dish (owner or Admin)
router.delete('/menu/:menuItemId', requireRole('VENDOR', 'ADMIN'), async (req, res) => {
  try {
    const existing = await prisma.orm.public.MenuItem
      .include('khanawal')
      .first({ id: req.params.menuItemId });
    if (!existing) return res.status(404).json({ error: 'Menu item not found.' });
    if (req.user.role !== 'ADMIN' && existing.khanawal.ownerId !== req.user.id) {
      return res.status(403).json({ error: 'Access denied.' });
    }
    await prisma.orm.public.MenuItem.where({ id: existing.id }).delete();
    let todaysSpecial;
    if (existing.isSpecial) {
      todaysSpecial = await syncTodaysSpecialFromMenu(existing.khanawalId);
    }
    res.json({ success: true, ...(todaysSpecial !== undefined ? { todaysSpecial } : {}) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/vendor/menu/:khanawalId -> Add new dish (owner or Admin)
router.post('/menu/:khanawalId', requireRole('VENDOR', 'ADMIN'), async (req, res) => {
  try {
    const check = await assertOwnerOrAdmin(req.params.khanawalId, req.user);
    if (check.error) return res.status(check.errorStatus).json({ error: check.error });

    const { name, price, category = 'Thali', imageUrl, isSpecial = false } = req.body;
    if (!name || !price) return res.status(400).json({ error: 'Dish name and price are required.' });
    const item = await prisma.orm.public.MenuItem.create({
      khanawalId: check.shop.id,
      name: String(name).trim(),
      price: parseInt(price, 10) || 120,
      category,
      isSpecial: Boolean(isSpecial),
      imageUrl:
        imageUrl ||
        'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=700&q=80',
    });
    let todaysSpecial;
    if (item.isSpecial) {
      todaysSpecial = await syncTodaysSpecialFromMenu(check.shop.id);
    }
    res.status(201).json({ menuItem: item, ...(todaysSpecial !== undefined ? { todaysSpecial } : {}) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/vendor/orders/:orderId/decision -> Accept, Reject (with reason), or Timeout (owner or Admin)
router.post('/orders/:orderId/decision', requireRole('VENDOR', 'ADMIN'), async (req, res) => {
  try {
    const { decision, rejectionReason = '' } = req.body; // ACCEPT | REJECT | EXPIRE
    const order = await prisma.orm.public.Order
      .include('khanawal')
      .first({ id: req.params.orderId });
    if (!order) return res.status(404).json({ error: 'Order not found.' });
    if (req.user.role !== 'ADMIN' && order.khanawal.ownerId !== req.user.id) {
      return res.status(403).json({ error: 'Access denied.' });
    }
    if (order.status !== 'PENDING_VENDOR') {
      return res.status(400).json({ error: `Order already processed (${order.status}).` });
    }

    let nextStatus = 'REJECTED';
    if (decision === 'ACCEPT') nextStatus = 'ACCEPTED';
    if (decision === 'EXPIRE') nextStatus = 'EXPIRED';
    const cleanReason =
      nextStatus === 'REJECTED'
        ? String(rejectionReason || 'Kitchen currently at full capacity').trim().slice(0, 240)
        : null;

    await prisma.orm.public.Order.where({ id: order.id }).update({
      status: nextStatus,
      ...(nextStatus === 'ACCEPTED' ? { acceptedAt: new Date() } : {}),
      ...(cleanReason ? { rejectionReason: cleanReason } : {}),
    });

    const updated = await prisma.orm.public.Order
      .include('items')
      .include('customer', (c) => c.select('name', 'phone', 'email'))
      .first({ id: order.id });

    await logAudit({
      actorId: req.user.id,
      actorRole: req.user.role,
      action: `ORDER_${nextStatus}`,
      entityType: 'ORDER',
      entityId: order.id,
      details: { orderCode: order.orderCode, ...(cleanReason ? { rejectionReason: cleanReason } : {}) },
    });

    if (nextStatus === 'ACCEPTED') {
      enqueueOrderLifecycleEvent('ORDER_ACCEPTED', order.id).catch(() => {});
    } else if (nextStatus === 'REJECTED') {
      await cancelPendingRemindersForOrder(order.id).catch(() => {});
      enqueueOrderLifecycleEvent('ORDER_REJECTED', order.id, { reason: cleanReason }).catch(() => {});
    }

    res.json({ order: decryptOrderCustomer(updated) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/vendor/orders/:orderId/stage -> Update paid order: PREPARING | READY | SERVED (owner or Admin)
router.post('/orders/:orderId/stage', requireRole('VENDOR', 'ADMIN'), async (req, res) => {
  try {
    const { stage } = req.body;
    const allowed = ['PREPARING', 'READY', 'SERVED'];
    if (!allowed.includes(stage)) {
      return res.status(400).json({ error: 'Invalid stage. Use PREPARING, READY, or SERVED.' });
    }
    const order = await prisma.orm.public.Order
      .include('khanawal')
      .first({ id: req.params.orderId });
    if (!order) return res.status(404).json({ error: 'Order not found.' });
    if (req.user.role !== 'ADMIN' && order.khanawal.ownerId !== req.user.id) {
      return res.status(403).json({ error: 'Access denied.' });
    }
    if (order.paymentStatus !== 'PAID') {
      return res.status(400).json({ error: 'Customer payment must be confirmed before preparing.' });
    }

    const timestampField =
      stage === 'PREPARING'
        ? { preparedAt: new Date() }
        : stage === 'READY'
        ? { readyAt: new Date() }
        : { servedAt: new Date() };

    await prisma.orm.public.Order.where({ id: order.id }).update({
      status: stage,
      ...timestampField,
    });

    const updated = await prisma.orm.public.Order
      .include('items')
      .include('customer', (c) => c.select('name', 'phone', 'email'))
      .first({ id: order.id });

    await logAudit({
      actorId: req.user.id,
      actorRole: req.user.role,
      action: `ORDER_STAGE_${stage}`,
      entityType: 'ORDER',
      entityId: order.id,
      details: { orderCode: order.orderCode },
    });

    const stageEvent =
      stage === 'PREPARING'
        ? 'ORDER_PREPARING'
        : stage === 'READY'
        ? 'ORDER_READY'
        : 'ORDER_COMPLETED';
    enqueueOrderLifecycleEvent(stageEvent, order.id).catch(() => {});

    res.json({ order: decryptOrderCustomer(updated) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/vendor/notification-preferences/:id -> Save vendor WhatsApp/SMS alert preferences
router.patch('/notification-preferences/:id', requireRole('VENDOR', 'ADMIN'), async (req, res) => {
  try {
    const check = await assertOwnerOrAdmin(req.params.id, req.user);
    if (check.error) return res.status(check.errorStatus).json({ error: check.error });

    const { notifyOnNewOrder, notifyOnPayment, notifyChannel, whatsappOptIn } = req.body || {};
    const updates = {};
    if (typeof notifyOnNewOrder === 'boolean') updates.notifyOnNewOrder = notifyOnNewOrder;
    if (typeof notifyOnPayment === 'boolean') updates.notifyOnPayment = notifyOnPayment;
    if (typeof whatsappOptIn === 'boolean') updates.whatsappOptIn = whatsappOptIn;
    if (['WHATSAPP', 'SMS', 'BOTH'].includes(notifyChannel)) updates.notifyChannel = notifyChannel;

    const updated = await prisma.orm.public.Khanawal
      .where({ id: check.shop.id })
      .update(updates);

    res.json({
      success: true,
      khanawal: decryptKhanawalFields(updated, { includeKyc: true, maskSensitiveIds: true }),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/vendor/fee/:khanawalId -> Pay/activate platform fee (owner or Admin)
router.post('/fee/:khanawalId', requireRole('VENDOR', 'ADMIN'), async (req, res) => {
  try {
    const check = await assertOwnerOrAdmin(req.params.khanawalId, req.user);
    if (check.error) return res.status(check.errorStatus).json({ error: check.error });

    const {
      billingCycle,
      promoCode = '',
      razorpay_payment_id,
      razorpay_order_id,
      razorpay_signature,
    } = req.body || {};

    const { plan, amountInr, days } = resolveVendorPlan({
      requestedPlan: billingCycle,
      existingShop: check.shop,
    });

    let redeemedPromo = null;
    let verifiedPayment = null;
    if (promoCode && String(promoCode).trim()) {
      redeemedPromo = await redeemPromoForShop({
        code: promoCode,
        user: req.user,
        shop: check.shop,
        requestedPlan: plan,
      });
    } else if (isRazorpayEnabled()) {
      verifiedPayment = await verifyRazorpayPayment({
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature,
        expectedAmountInr: amountInr,
      });
    }

    const baseMs =
      check.shop.renewalDate && new Date(check.shop.renewalDate).getTime() > Date.now()
        ? new Date(check.shop.renewalDate).getTime()
        : Date.now();
    const renewalDate = new Date(baseMs + days * 24 * 60 * 60 * 1000);

    const khanawal = await prisma.orm.public.Khanawal.where({ id: check.shop.id }).update({
      feeStatus: 'PAID_CONFIRMED',
      status: 'LIVE',
      onboardingTier: plan,
      planBillingCycle: plan,
      feeAmount: redeemedPromo ? 0 : verifiedPayment ? verifiedPayment.amountInr : amountInr,
      ...(redeemedPromo ? { promoCodeUsed: redeemedPromo.code } : {}),
      renewalDate,
      ...(redeemedPromo
        ? {
            aiCheckNotes: `${check.shop.aiCheckNotes ? `${check.shop.aiCheckNotes} · ` : ''}Free via Admin Promo (${redeemedPromo.code} -> ₹0)`,
          }
        : verifiedPayment
        ? {
            aiCheckNotes: `${check.shop.aiCheckNotes ? `${check.shop.aiCheckNotes} · ` : ''}Razorpay ${plan} Paid (${verifiedPayment.paymentId})`,
          }
        : {}),
    });
    await logAudit({
      actorId: req.user.id,
      actorRole: req.user.role,
      action: redeemedPromo
        ? 'PROMO_CODE_REDEEMED'
        : plan === 'SECOND_6M'
        ? 'SECOND_6M_RENEWAL_PAID'
        : 'PLATFORM_FEE_PAID',
      entityType: 'KHANAWAL',
      entityId: khanawal.id,
      details: {
        feeAmount: khanawal.feeAmount,
        billingCycle: plan,
        renewalDate,
        ...(redeemedPromo ? { promoCode: redeemedPromo.code } : {}),
        ...(verifiedPayment ? { razorpayPaymentId: verifiedPayment.paymentId } : {}),
      },
    });
    res.json({
      khanawal: decryptKhanawalFields(khanawal, {
        includeKyc: true,
        maskSensitiveIds: req.user.role !== 'ADMIN',
      }),
    });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// POST /api/vendor/ads/:khanawalId -> Create carousel advertisement (owner or Admin)
router.post('/ads/:khanawalId', requireRole('VENDOR', 'ADMIN'), async (req, res) => {
  try {
    const check = await assertOwnerOrAdmin(req.params.khanawalId, req.user);
    if (check.error) return res.status(check.errorStatus).json({ error: check.error });

    const { headline, subtext = '', planType = 'ALL_PLAN' } = req.body;
    if (!headline || !String(headline).trim()) {
      return res.status(400).json({ error: 'Advertisement headline is required.' });
    }

    const ad = await prisma.orm.public.AdCampaign.create({
      khanawalId: check.shop.id,
      headline: String(headline).trim(),
      subtext: String(subtext || `${check.shop.area} · Dine-in & Advance Arrival`).trim(),
      planType,
      city: check.shop.city,
      isActive: true,
    });
    res.status(201).json({ ad });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/vendor/ads/:adId -> Edit or toggle advertisement (owner or Admin)
router.patch('/ads/:adId', requireRole('VENDOR', 'ADMIN'), async (req, res) => {
  try {
    const existing = await prisma.orm.public.AdCampaign
      .include('khanawal')
      .first({ id: req.params.adId });
    if (!existing) return res.status(404).json({ error: 'Ad campaign not found.' });
    if (req.user.role !== 'ADMIN' && existing.khanawal.ownerId !== req.user.id) {
      return res.status(403).json({ error: 'Access denied.' });
    }

    const { headline, subtext, planType, isActive } = req.body;
    const ad = await prisma.orm.public.AdCampaign.where({ id: existing.id }).update({
      ...(headline !== undefined && String(headline).trim() ? { headline: String(headline).trim() } : {}),
      ...(subtext !== undefined ? { subtext } : {}),
      ...(planType !== undefined ? { planType } : {}),
      ...(isActive !== undefined ? { isActive: Boolean(isActive) } : {}),
    });
    res.json({ ad });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/vendor/ads/:adId -> Delete advertisement (owner or Admin)
router.delete('/ads/:adId', requireRole('VENDOR', 'ADMIN'), async (req, res) => {
  try {
    const existing = await prisma.orm.public.AdCampaign
      .include('khanawal')
      .first({ id: req.params.adId });
    if (!existing) return res.status(404).json({ error: 'Ad campaign not found.' });
    if (req.user.role !== 'ADMIN' && existing.khanawal.ownerId !== req.user.id) {
      return res.status(403).json({ error: 'Access denied.' });
    }
    await prisma.orm.public.AdCampaign.where({ id: existing.id }).delete();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/vendor/reviews/:reviewId -> Delete customer review (owner or Admin)
router.delete('/reviews/:reviewId', requireRole('VENDOR', 'ADMIN'), async (req, res) => {
  try {
    const existing = await prisma.orm.public.Review
      .include('khanawal')
      .first({ id: req.params.reviewId });
    if (!existing) return res.status(404).json({ error: 'Review not found.' });
    if (req.user.role !== 'ADMIN' && existing.khanawal.ownerId !== req.user.id) {
      return res.status(403).json({ error: 'Access denied. You can only delete reviews for your own shop.' });
    }

    await prisma.orm.public.Review.where({ id: existing.id }).delete();

    const approvedReviews = await prisma.orm.public.Review
      .select('rating')
      .where({ khanawalId: existing.khanawalId, moderationStatus: 'APPROVED' })
      .all();
    const reviewCount = approvedReviews.length;
    const rating =
      reviewCount > 0
        ? Math.round((approvedReviews.reduce((sum, r) => sum + r.rating, 0) / reviewCount) * 10) / 10
        : 4.8;
    await prisma.orm.public.Khanawal
      .where({ id: existing.khanawalId })
      .update({ rating, reviewCount });

    await logAudit({
      actorId: req.user.id,
      actorRole: req.user.role,
      action: 'VENDOR_REVIEW_DELETED',
      entityType: 'REVIEW',
      entityId: existing.id,
      details: { khanawalId: existing.khanawalId, authorName: existing.authorName },
    });

    res.json({ success: true, rating, reviewCount });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
