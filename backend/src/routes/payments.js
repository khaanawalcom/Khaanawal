const express = require('express');
const { or } = require('@prisma/orm-postgres/orm-client');
const prisma = require('../lib/prisma');
const {
  normalizePhone,
  optionalAuth,
  findUserByPhoneOrEmail,
  validatePasswordStrength,
} = require('../middleware/auth');
const {
  resolveVendorPlan,
  isRazorpayEnabled,
  createRazorpayOrder,
} = require('../lib/razorpay');
const { validatePromoForShop } = require('../lib/promo');

const router = express.Router();

// GET /api/payments/razorpay/status -> Check if Razorpay gateway keys are configured
router.get('/razorpay/status', (_req, res) => {
  res.json({ configured: isRazorpayEnabled() });
});

// POST /api/payments/promo/validate -> Validate an admin-issued First 6 Months free promo code
router.post('/promo/validate', optionalAuth, async (req, res) => {
  try {
    const { promoCode, khanawalId, onboardingTier } = req.body || {};
    let shop = null;
    if (khanawalId) {
      shop = await prisma.orm.public.Khanawal
        .where((k) => or(k.id.eq(String(khanawalId)), k.slug.eq(String(khanawalId))))
        .first();
      if (!shop) {
        return res.status(404).json({ error: 'Khanaval not found.' });
      }
      if (req.user && req.user.role === 'VENDOR' && shop.ownerId !== req.user.id) {
        return res.status(403).json({ error: 'Access denied for this shop.' });
      }
    }

    const result = await validatePromoForShop({
      code: promoCode,
      user: req.user || null,
      shop,
      requestedPlan: onboardingTier || 'PLAN_6M',
    });

    const planLabel =
      result.plan === 'PLAN_1Y'
        ? '1 Year Plan'
        : result.plan === 'REGISTRATION'
        ? 'Registration Fee'
        : '6 Months Plan';

    res.json({
      valid: true,
      code: result.code,
      plan: result.plan,
      standardAmountInr: result.standardAmountInr,
      originalAmountInr: result.originalAmountInr,
      finalAmountInr: 0,
      assignedToLabel: result.promo.assignedToLabel || null,
      message: `Promo ${result.code} applied — ${planLabel} is FREE (₹0 instead of ₹${result.originalAmountInr})!`,
    });
  } catch (err) {
    res.status(err.status || 400).json({ error: err.message });
  }
});

// POST /api/payments/razorpay/vendor-order -> Validate vendor application first, then create Razorpay order
router.post('/razorpay/vendor-order', optionalAuth, async (req, res) => {
  try {
    const { flow = 'SIGNUP' } = req.body || {};

    if (flow === 'PLATFORM_FEE') {
      if (!req.user || !['VENDOR', 'ADMIN'].includes(req.user.role)) {
        return res.status(401).json({ error: 'Please log in as vendor or admin first.' });
      }
      const { khanawalId, onboardingTier, promoCode } = req.body || {};
      if (!khanawalId) {
        return res.status(400).json({ error: 'khanawalId is required for platform fee payment.' });
      }
      const shop = await prisma.orm.public.Khanawal
        .where((k) => or(k.id.eq(String(khanawalId)), k.slug.eq(String(khanawalId))))
        .first();
      if (!shop) {
        return res.status(404).json({ error: 'Khanaval not found.' });
      }
      if (req.user.role !== 'ADMIN' && shop.ownerId !== req.user.id) {
        return res.status(403).json({ error: 'Access denied. You can only pay for your own shop.' });
      }
      if (promoCode && String(promoCode).trim()) {
        const promoResult = await validatePromoForShop({
          code: promoCode,
          user: req.user,
          shop,
          requestedPlan: onboardingTier || 'PLAN_6M',
        });
        return res.json({
          paymentSkipped: true,
          freeViaPromo: true,
          promoCode: promoResult.code,
          amountInr: 0,
          plan: promoResult.plan,
        });
      }
      const { plan, amountInr } = resolveVendorPlan({
        requestedPlan: onboardingTier || 'PLAN_6M',
        existingShop: shop,
      });
      if (!isRazorpayEnabled()) {
        return res.json({ paymentSkipped: true, testingMode: true, amountInr, plan });
      }
      const order = await createRazorpayOrder({
        amountInr,
        receipt: `fee_${Date.now()}`,
        notes: { flow: 'PLATFORM_FEE', khanawalId: shop.id, userId: req.user.id, plan },
      });
      return res.json({ ...order, plan });
    }

    if (flow === 'ONBOARDING') {
      if (!req.user) {
        return res.status(401).json({ error: 'Please log in as vendor first.' });
      }
      const {
        onboardingTier = 'PLAN_6M',
        licenseNumber = '',
        foodSafetyDocUrl = '',
        panNumber = '',
        panDocUrl = '',
        aadhaarNumber = '',
        aadhaarDocUrl = '',
        promoCode = '',
      } = req.body || {};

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

      const { plan, amountInr } = resolveVendorPlan({ requestedPlan: onboardingTier || 'PLAN_6M' });

      if (promoCode && String(promoCode).trim()) {
        const ownedShop = await prisma.orm.public.Khanawal
          .where({ ownerId: req.user.id })
          .first();
        const promoResult = await validatePromoForShop({
          code: promoCode,
          user: req.user,
          shop: ownedShop || null,
          requestedPlan: plan,
        });
        return res.json({
          paymentSkipped: true,
          freeViaPromo: true,
          promoCode: promoResult.code,
          amountInr: 0,
          plan: promoResult.plan,
        });
      }

      if (!isRazorpayEnabled()) {
        return res.json({ paymentSkipped: true, testingMode: true, amountInr, plan });
      }
      const order = await createRazorpayOrder({
        amountInr,
        receipt: `onboard_${Date.now()}`,
        notes: { flow: 'ONBOARDING', userId: req.user.id, onboardingTier: plan },
      });
      return res.json({ ...order, plan });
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

      const { plan, amountInr } = resolveVendorPlan({ requestedPlan: 'REGISTRATION' });
      if (!isRazorpayEnabled()) {
        return res.json({ paymentSkipped: true, testingMode: true, amountInr, plan });
      }
      const order = await createRazorpayOrder({
        amountInr,
        receipt: `enroll_${Date.now()}`,
        notes: { flow: 'ENROLL', businessName: String(name).slice(0, 60), onboardingTier: plan },
      });
      return res.json({ ...order, plan });
    }

    // Default: SIGNUP flow (Place 1 - Vendor Registration Fee ₹200)
    const {
      name,
      phone,
      email,
      password,
      businessName,
      area,
      isNotHotelConfirmed,
      termsAccepted,
      promoCode = '',
    } = req.body || {};

    const cleanPhone = normalizePhone(phone);
    const cleanEmail = email ? String(email).trim().toLowerCase() : null;

    if (!name || !cleanPhone) {
      return res.status(400).json({ error: 'Full name and mobile number are required.' });
    }
    const passwordErr = validatePasswordStrength(password);
    if (passwordErr) {
      return res.status(400).json({ error: passwordErr });
    }
    if (!businessName || !area) {
      return res.status(400).json({ error: 'Khanaval / Shop name and area are required for Vendor sign up.' });
    }
    if (!isNotHotelConfirmed || !termsAccepted) {
      return res.status(400).json({
        error: 'Please confirm this is a homely Khanaval (Not Hotels & No Restaurants) and accept Terms.',
      });
    }

    const existing = await findUserByPhoneOrEmail(cleanPhone, cleanEmail);
    if (existing) {
      return res.status(409).json({
        error: 'An account with this phone or email already exists. Please log in.',
      });
    }

    if (promoCode && String(promoCode).trim()) {
      const promoResult = await validatePromoForShop({
        code: promoCode,
        requestedPlan: 'REGISTRATION',
      });
      return res.json({
        paymentSkipped: true,
        freeViaPromo: true,
        promoCode: promoResult.code,
        amountInr: 0,
        plan: 'REGISTRATION',
      });
    }

    const { plan, amountInr } = resolveVendorPlan({ requestedPlan: 'REGISTRATION' });
    if (!isRazorpayEnabled()) {
      return res.json({ paymentSkipped: true, testingMode: true, amountInr, plan });
    }
    const order = await createRazorpayOrder({
      amountInr,
      receipt: `reg_${Date.now()}`,
      notes: {
        flow: 'VENDOR_SIGNUP',
        businessName: String(businessName).slice(0, 60),
        onboardingTier: plan,
      },
    });
    res.json({ ...order, plan });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

module.exports = router;
