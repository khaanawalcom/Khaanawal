const express = require('express');
const { or } = require('@prisma/orm-postgres/orm-client');
const prisma = require('../lib/prisma');
const { normalizePhone, optionalAuth } = require('../middleware/auth');
const {
  TIER_FEE,
  PLAN_ADDON_FEE,
  isRazorpayEnabled,
  createRazorpayOrder,
} = require('../lib/razorpay');

const router = express.Router();

// GET /api/payments/razorpay/status -> Check if Razorpay gateway keys are configured
router.get('/razorpay/status', (_req, res) => {
  res.json({ configured: isRazorpayEnabled() });
});

// POST /api/payments/razorpay/vendor-order -> Validate vendor application first, then create Razorpay order
router.post('/razorpay/vendor-order', optionalAuth, async (req, res) => {
  try {
    const { flow = 'SIGNUP' } = req.body || {};

    if (flow === 'PLATFORM_FEE') {
      if (!req.user || req.user.role !== 'VENDOR') {
        return res.status(401).json({ error: 'Please log in as vendor first.' });
      }
      const { khanawalId } = req.body || {};
      if (!khanawalId) {
        return res.status(400).json({ error: 'khanawalId is required for platform fee payment.' });
      }
      const shop = await prisma.orm.public.Khanawal
        .where((k) => or(k.id.eq(String(khanawalId)), k.slug.eq(String(khanawalId))))
        .first();
      if (!shop) {
        return res.status(404).json({ error: 'Khanaval not found.' });
      }
      if (shop.ownerId !== req.user.id) {
        return res.status(403).json({ error: 'Access denied. You can only pay for your own shop.' });
      }
      const amountInr = shop.feeAmount || TIER_FEE[shop.onboardingTier] || 500;
      if (!isRazorpayEnabled()) {
        return res.json({ paymentSkipped: true, testingMode: true, amountInr });
      }
      const order = await createRazorpayOrder({
        amountInr,
        receipt: `fee_${Date.now()}`,
        notes: { flow: 'PLATFORM_FEE', khanawalId: shop.id, userId: req.user.id },
      });
      return res.json(order);
    }

    if (flow === 'ONBOARDING') {
      if (!req.user) {
        return res.status(401).json({ error: 'Please log in as vendor first.' });
      }
      const {
        onboardingTier = 'SELF_500',
        licenseNumber = '',
        foodSafetyDocUrl = '',
        panNumber = '',
        panDocUrl = '',
        aadhaarNumber = '',
        aadhaarDocUrl = '',
      } = req.body || {};

      const isLiveTest1 = onboardingTier === 'TEST_1';
      if (!isLiveTest1) {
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
      }

      const amountInr = TIER_FEE[onboardingTier] || 500;
      if (!isRazorpayEnabled()) {
        return res.json({ paymentSkipped: true, testingMode: true, amountInr });
      }
      const order = await createRazorpayOrder({
        amountInr,
        receipt: `onboard_${Date.now()}`,
        notes: { flow: 'ONBOARDING', userId: req.user.id, onboardingTier },
      });
      return res.json(order);
    }

    if (flow === 'ENROLL') {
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
        area,
        onboardingTier = 'SELF_500',
        marketingPlan = 'NONE',
        isNotHotelConfirmed,
        termsAccepted,
      } = req.body || {};

      if (!name || !phone || !area) {
        return res.status(400).json({ error: 'Business name, phone number, and area are required.' });
      }
      if (!isNotHotelConfirmed || !termsAccepted) {
        return res.status(400).json({
          error: 'Please confirm this is a homely Khanaval (Not Hotels & No Restaurants) and accept Terms.',
        });
      }

      const amountInr = (TIER_FEE[onboardingTier] || 500) + (PLAN_ADDON_FEE[marketingPlan] || 0);
      if (!isRazorpayEnabled()) {
        return res.json({ paymentSkipped: true, testingMode: true, amountInr });
      }
      const order = await createRazorpayOrder({
        amountInr,
        receipt: `enroll_${Date.now()}`,
        notes: { flow: 'ENROLL', businessName: String(name).slice(0, 60), onboardingTier },
      });
      return res.json(order);
    }

    // Default: SIGNUP flow (LoginModal Vendor Signup)
    const {
      name,
      phone,
      email,
      password,
      businessName,
      area,
      licenseNumber = '',
      foodSafetyDocUrl = '',
      panNumber = '',
      panDocUrl = '',
      aadhaarNumber = '',
      aadhaarDocUrl = '',
      onboardingTier = 'SELF_500',
      isNotHotelConfirmed,
      termsAccepted,
    } = req.body || {};

    const cleanPhone = normalizePhone(phone);
    const cleanEmail = email ? String(email).trim().toLowerCase() : null;

    if (!name || !cleanPhone) {
      return res.status(400).json({ error: 'Full name and mobile number are required.' });
    }
    if (!password || String(password).length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }
    if (!businessName || !area) {
      return res.status(400).json({ error: 'Khanaval / Shop name and area are required for Vendor sign up.' });
    }
    if (!isNotHotelConfirmed || !termsAccepted) {
      return res.status(400).json({
        error: 'Please confirm this is a homely Khanaval (Not Hotels & No Restaurants) and accept Terms.',
      });
    }

    const existing = await prisma.orm.public.User
      .where((u) =>
        cleanEmail
          ? or(u.phone.eq(cleanPhone), u.email.eq(cleanEmail))
          : u.phone.eq(cleanPhone)
      )
      .first();
    if (existing) {
      return res.status(409).json({
        error: 'An account with this phone or email already exists. Please log in.',
      });
    }

    const amountInr = TIER_FEE[onboardingTier] || 500;
    if (!isRazorpayEnabled()) {
      return res.json({ paymentSkipped: true, testingMode: true, amountInr });
    }
    const order = await createRazorpayOrder({
      amountInr,
      receipt: `vendor_${Date.now()}`,
      notes: {
        flow: 'VENDOR_SIGNUP',
        businessName: String(businessName).slice(0, 60),
        onboardingTier,
      },
    });
    res.json(order);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

module.exports = router;
