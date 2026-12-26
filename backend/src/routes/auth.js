const express = require('express');
const prisma = require('../lib/prisma');
const { CITY_CENTERS } = require('../lib/geo');
const {
  encryptField,
  encryptEmail,
  encryptPhone,
  decryptKhanawalFields,
} = require('../lib/crypto');
const {
  hashPassword,
  verifyPassword,
  validatePasswordStrength,
  normalizePhone,
  findUserByIdentifier,
  findUserByPhoneOrEmail,
  checkLoginRateLimit,
  recordLoginFailure,
  clearLoginFailures,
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
    const passwordErr = validatePasswordStrength(password);
    if (passwordErr) {
      return res.status(400).json({ error: passwordErr });
    }

    if (role === 'VENDOR') {
      if (!businessName || !area) {
        return res.status(400).json({ error: 'Khanaval / Shop name and area are required for Vendor sign up.' });
      }
      if (!isNotHotelConfirmed || !termsAccepted) {
        return res.status(400).json({
          error: 'Please confirm this is a homely Khanaval (Not Hotels & No Restaurants) and accept Terms.',
        });
      }
    }

    const existing = await findUserByPhoneOrEmail(cleanPhone, cleanEmail);
    if (existing) {
      return res.status(409).json({ error: 'An account with this phone or email already exists. Please log in.' });
    }

    const user = await prisma.orm.public.User.create({
      name: String(name).trim(),
      phone: encryptPhone(cleanPhone),
      email: cleanEmail ? encryptEmail(cleanEmail) : null,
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
          phone: encryptField(cleanPhone),
          address: String(address || `${area}, ${city}`).trim(),
          area: `${area}${String(area).toLowerCase().includes(city.toLowerCase()) ? '' : `, ${city}`}`,
          city: String(city).trim(),
          lat: cityCenter.lat,
          lng: cityCenter.lng,
          kind,
          typeLabel,
          description: 'Fresh home-cooked meals prepared daily.',
          coverImage: '/images/thali-hero.jpg',
          licenseNumber: encryptField(String(licenseNumber || '').trim() || null),
          foodSafetyDocName: foodSafetyDocName || (foodSafetyDocUrl ? 'Food_Safety_Document' : null),
          foodSafetyDocUrl: encryptField(foodSafetyDocUrl || null),
          panNumber: encryptField(String(panNumber || '').trim().toUpperCase() || null),
          panDocName: panDocName || (panDocUrl ? 'PAN_Card_Document' : null),
          panDocUrl: encryptField(panDocUrl || null),
          aadhaarNumber: encryptField(String(aadhaarNumber || '').trim() || null),
          aadhaarDocName: aadhaarDocName || (aadhaarDocUrl ? 'Aadhaar_Card_Document' : null),
          aadhaarDocUrl: encryptField(aadhaarDocUrl || null),
          onboardingTier,
          marketingPlan,
          feeAmount: TIER_FEE[onboardingTier] || 500,
          feeStatus: 'UNPAID',
          status: 'PENDING_REVIEW',
          isNotHotelConfirmed: true,
          termsAccepted: true,
          aiCheckStatus: hasBlocked ? 'NEEDS_REVIEW' : 'PASSED',
          aiCheckNotes: hasBlocked
            ? 'AI Policy Flag: Name contains hotel/commercial keyword. Admin review required.'
            : foodSafetyDocUrl
            ? 'Food safety document & homely kitchen declaration received. Awaiting Admin approval.'
            : '[AWAITING_SELLER_CHOICE] Account created. Seller will choose Self Fill (₹500) or Fill by Our Team (₹1,500) after login.',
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
        hasEmail: Boolean(cleanEmail),
        khanawalId: createdKhanawal?.id || null,
        hasFoodSafetyDoc: Boolean(foodSafetyDocUrl),
      },
    });

    if (role === 'VENDOR') {
      return res.status(201).json({
        success: true,
        pendingApproval: true,
        message: foodSafetyDocUrl
          ? 'Your Khanawal & Food Safety Document request has been sent to the Admin Panel! Once Admin approves your application, you can log in with your email/mobile and password.'
          : 'Your Khanawal account is created! Log in now to choose Self Fill (₹500) or Fill by Our Team (₹1,500), upload your documents, and unlock your dashboard.',
        user: sanitizeUser(user),
        khanawal: decryptKhanawalFields(createdKhanawal, { includeKyc: true, maskSensitiveIds: true }),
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

// POST /api/auth/login -> Password login with rate limit, role check & Vendor gate
router.post('/login', async (req, res) => {
  try {
    const { identifier, password, expectedRole } = req.body;
    if (!identifier || !password) {
      return res.status(400).json({ error: 'Phone/Email and password are required.' });
    }

    const raw = String(identifier).trim();
    const rateErr = checkLoginRateLimit(req.ip, raw);
    if (rateErr) {
      return res.status(429).json({ error: rateErr });
    }

    const user = await findUserByIdentifier(raw, expectedRole);

    if (!user || !verifyPassword(password, user.passwordHash)) {
      recordLoginFailure(req.ip, raw);
      return res.status(401).json({ error: 'Invalid mobile/email or password.' });
    }

    if (expectedRole && user.role !== expectedRole) {
      return res.status(403).json({
        error: `This account is registered as ${user.role}. Please use the ${user.role} login tab.`,
      });
    }

    if (user.role === 'VENDOR') {
      const shop = await prisma.orm.public.Khanawal
        .where({ ownerId: user.id })
        .orderBy((k) => k.createdAt.desc())
        .first();
      if (!shop) {
        return res.status(403).json({
          error: 'No Khanawal shop linked to this vendor account yet.',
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

    clearLoginFailures(req.ip, raw);
    const token = signToken(user);

    await logAudit({
      actorId: user.id,
      actorRole: user.role,
      action: 'PASSWORD_LOGIN',
      entityType: 'USER',
      entityId: user.id,
      details: { role: user.role },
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
