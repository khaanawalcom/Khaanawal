const express = require('express');
const { or } = require('@prisma/orm-postgres/orm-client');
const prisma = require('../lib/prisma');
const { CITY_CENTERS } = require('../lib/geo');
const {
  TIER_FEE: RAZORPAY_TIER_FEE,
  isRazorpayEnabled,
  verifyRazorpayPayment,
} = require('../lib/razorpay');
const {
  hashPassword,
  verifyPassword,
  normalizePhone,
  signToken,
  requireAuth,
  sanitizeUser,
  logAudit,
} = require('../middleware/auth');

const router = express.Router();

const TIER_FEE = {
  SELF_500: 500,
  TEAM_1500: 1500,
};

// POST /api/auth/register -> Role-specific Sign Up (CUSTOMER | VENDOR)
router.post('/register', async (req, res) => {
  try {
    const {
      role = 'CUSTOMER',
      name,
      phone,
      email,
      password,
      dob,
      city = 'Pune',
      preferredLang = 'en',
      // Vendor fields
      businessName,
      area,
      address,
      kind = 'veg',
      licenseNumber = '',
      foodSafetyDocName = '',
      foodSafetyDocUrl = '',
      panNumber = '',
      panDocName = '',
      panDocUrl = '',
      aadhaarNumber = '',
      aadhaarDocName = '',
      aadhaarDocUrl = '',
      onboardingTier = 'SELF_500',
      marketingPlan = 'NONE',
      isNotHotelConfirmed,
      termsAccepted,
      razorpay_payment_id,
      razorpay_order_id,
      razorpay_signature,
    } = req.body;

    if (role === 'ADMIN') {
      return res.status(403).json({ error: 'Admin accounts cannot be created via public sign up.' });
    }
    if (!['CUSTOMER', 'VENDOR'].includes(role)) {
      return res.status(400).json({ error: 'Invalid role selected.' });
    }

    const cleanPhone = normalizePhone(phone);
    const cleanEmail = email ? String(email).trim().toLowerCase() : null;

    if (!name || !cleanPhone) {
      return res.status(400).json({ error: 'Full name and mobile number are required.' });
    }
    if (!password || String(password).length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    if (role === 'VENDOR') {
      if (!businessName || !area) {
        return res.status(400).json({ error: 'Khanaval / Shop name and area are required for Vendor sign up.' });
      }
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
      if (!isNotHotelConfirmed || !termsAccepted) {
        return res.status(400).json({
          error: 'Please confirm this is a homely Khanaval (Not Hotels & No Restaurants) and accept Terms.',
        });
      }
    }

    const existing = await prisma.orm.public.User
      .where((u) =>
        cleanEmail
          ? or(u.phone.eq(cleanPhone), u.email.eq(cleanEmail))
          : u.phone.eq(cleanPhone)
      )
      .first();
    if (existing) {
      return res.status(409).json({ error: 'An account with this phone or email already exists. Please log in.' });
    }

    let verifiedPayment = null;
    if (role === 'VENDOR' && isRazorpayEnabled()) {
      const expectedFee = RAZORPAY_TIER_FEE[onboardingTier] || 500;
      verifiedPayment = await verifyRazorpayPayment({
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature,
        expectedAmountInr: expectedFee,
      });
    }

    const user = await prisma.orm.public.User.create({
      name: String(name).trim(),
      phone: cleanPhone,
      email: cleanEmail,
      passwordHash: hashPassword(password),
      dob: dob || null,
      city: String(city).trim(),
      role,
      preferredLang,
    });

    let createdKhanawal = null;
    if (role === 'VENDOR') {
      const slugBase = String(businessName)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      const slug = `${slugBase || 'khanawal'}-${Date.now().toString().slice(-4)}`;
      const typeLabel =
        kind === 'nonveg' ? 'Non-Veg' : kind === 'both' ? 'Veg & Non-Veg' : 'Pure Veg';

      const combinedCheck = `${businessName}`.toLowerCase();
      const hasBlocked = ['hotel', 'resort', 'bar', 'lounge', 'pub'].some((w) =>
        combinedCheck.includes(w)
      );

      const cityCenter = CITY_CENTERS[String(city).trim()] || CITY_CENTERS.Pune;

      createdKhanawal = await prisma.transaction(async (tx) => {
        const khanawal = await tx.orm.public.Khanawal.create({
          slug,
          name: String(businessName).trim(),
          ownerId: user.id,
          phone: cleanPhone,
          address: String(address || `${area}, ${city}`).trim(),
          area: `${area}${String(area).toLowerCase().includes(city.toLowerCase()) ? '' : `, ${city}`}`,
          city: String(city).trim(),
          lat: cityCenter.lat,
          lng: cityCenter.lng,
          kind,
          typeLabel,
          description: 'Fresh home-cooked meals prepared daily.',
          coverImage: '/images/thali-hero.jpg',
          licenseNumber: String(licenseNumber || '').trim() || null,
          foodSafetyDocName: foodSafetyDocName || (foodSafetyDocUrl ? 'Food_Safety_Document' : null),
          foodSafetyDocUrl: foodSafetyDocUrl || null,
          panNumber: String(panNumber || '').trim().toUpperCase() || null,
          panDocName: panDocName || (panDocUrl ? 'PAN_Card_Document' : null),
          panDocUrl: panDocUrl || null,
          aadhaarNumber: String(aadhaarNumber || '').trim() || null,
          aadhaarDocName: aadhaarDocName || (aadhaarDocUrl ? 'Aadhaar_Card_Document' : null),
          aadhaarDocUrl: aadhaarDocUrl || null,
          onboardingTier,
          marketingPlan,
          feeAmount: verifiedPayment ? verifiedPayment.amountInr : (TIER_FEE[onboardingTier] || 500),
          feeStatus: verifiedPayment ? 'PAID_CONFIRMED' : 'UNPAID',
          status: 'PENDING_REVIEW',
          isNotHotelConfirmed: true,
          termsAccepted: true,
          aiCheckStatus: hasBlocked ? 'NEEDS_REVIEW' : 'PASSED',
          aiCheckNotes: `${
            hasBlocked
              ? 'AI Policy Flag: Name contains hotel/commercial keyword. Admin review required.'
              : 'Food safety document & homely kitchen declaration received. Awaiting Admin approval.'
          }${verifiedPayment ? ` · Razorpay Paid (${verifiedPayment.paymentId})` : ''}`,
        });
        await tx.orm.public.MenuItem.create({
          khanawalId: khanawal.id,
          name: 'Daily Homely Thali',
          price: 130,
          imageUrl: '/images/thali-hero.jpg',
          category: 'Thali',
          isSpecial: true,
        });
        return tx.orm.public.Khanawal.include('menuItems').first({ id: khanawal.id });
      });
    }

    await logAudit({
      actorId: user.id,
      actorRole: user.role,
      action: `${role}_REGISTERED`,
      entityType: 'USER',
      entityId: user.id,
      details: {
        phone: cleanPhone,
        email: cleanEmail,
        khanawalId: createdKhanawal?.id || null,
        hasFoodSafetyDoc: Boolean(foodSafetyDocUrl),
        razorpayPaymentId: verifiedPayment?.paymentId || null,
      },
    });

    // Vendors must wait for Admin approval before they can log in
    if (role === 'VENDOR') {
      return res.status(201).json({
        success: true,
        pendingApproval: true,
        message:
          'Your Khanawal & Food Safety Document request has been sent to the Admin Panel! Once Admin approves your application, you can log in with your email/mobile and password.',
        user: sanitizeUser(user),
        khanawal: createdKhanawal,
      });
    }

    const token = signToken(user);
    res.status(201).json({
      success: true,
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// POST /api/auth/login -> Password login with role & Vendor Admin-approval gate
router.post('/login', async (req, res) => {
  try {
    const { identifier, password, expectedRole } = req.body;
    if (!identifier || !password) {
      return res.status(400).json({ error: 'Phone/Email and password are required.' });
    }

    const raw = String(identifier).trim();
    const asPhone = normalizePhone(raw);
    const asEmail = raw.toLowerCase();

    const user = await prisma.orm.public.User
      .where((u) => or(u.phone.eq(asPhone), u.email.eq(asEmail)))
      .first();

    if (!user || !verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ error: 'Invalid mobile/email or password.' });
    }

    if (expectedRole && user.role !== expectedRole) {
      return res.status(403).json({
        error: `This account is registered as ${user.role}. Please use the ${user.role} login tab.`,
      });
    }

    // Enforce Admin Approval Gate for Vendors
    if (user.role === 'VENDOR') {
      const shop = await prisma.orm.public.Khanawal
        .where({ ownerId: user.id })
        .orderBy((k) => k.createdAt.desc())
        .first();
      if (!shop || shop.status === 'PENDING_REVIEW') {
        return res.status(403).json({
          error:
            'Pending Admin Approval: Your Khanawal application and Food Safety documents are under Admin review. You can log in once Admin approves your shop.',
        });
      }
      if (shop.status === 'NOT_APPROVED') {
        return res.status(403).json({
          error: `Application Not Approved: ${shop.rejectionReason || 'Please contact Admin support for details.'}`,
        });
      }
      if (shop.status === 'SUSPENDED') {
        return res.status(403).json({
          error: `Service Paused by Admin: ${shop.recommendations || 'Contact Admin to reactivate your listing.'}`,
        });
      }
    }

    const token = signToken(user);

    await logAudit({
      actorId: user.id,
      actorRole: user.role,
      action: 'PASSWORD_LOGIN',
      entityType: 'USER',
      entityId: user.id,
      details: { identifier: raw },
    });

    res.json({ success: true, token, user: sanitizeUser(user) });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// GET /api/auth/me
router.get('/me', requireAuth, async (req, res) => {
  res.json({ user: sanitizeUser(req.user) });
});

module.exports = router;
