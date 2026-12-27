const express = require('express');
const prisma = require('../lib/prisma');
const { CITY_CENTERS, resolveLocalityCoords } = require('../lib/geo');
const {
  encryptField,
  encryptEmail,
  encryptPhone,
  decryptKhanawalFields,
} = require('../lib/crypto');
const { parseAndNormalizePhone } = require('../lib/phone');
const {
  sendVerifyOtp,
  checkVerifyOtp,
  isTwilioWhatsappOtpSupported,
} = require('../lib/twilio');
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
  checkOtpIpRateLimit,
  hashIp,
  signToken,
  requireAuth,
  sanitizeUser,
  logAudit,
} = require('../middleware/auth');

const {
  REGISTRATION_FEE,
  TIER_FEE,
  isRazorpayEnabled,
  verifyRazorpayPayment,
} = require('../lib/razorpay');
const { redeemPromoForShop, validatePromoForShop } = require('../lib/promo');

const router = express.Router();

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
      isNotHotelConfirmed,
      termsAccepted,
      promoCode = '',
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

    // Place 1: Razorpay ₹200 Vendor Registration Fee (or Admin Promo Code) before creating vendor account
    let verifiedRegistrationPayment = null;
    if (role === 'VENDOR') {
      if (promoCode && String(promoCode).trim()) {
        await validatePromoForShop({
          code: promoCode,
          requestedPlan: 'REGISTRATION',
        });
      } else if (isRazorpayEnabled()) {
        verifiedRegistrationPayment = await verifyRazorpayPayment({
          razorpay_order_id,
          razorpay_payment_id,
          razorpay_signature,
          expectedAmountInr: REGISTRATION_FEE,
        });
      }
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

      const cleanCity = String(city).trim();
      const cityKey = Object.keys(CITY_CENTERS).find(
        (k) => k.toLowerCase() === cleanCity.toLowerCase()
      );
      const dbCity = await prisma.orm.public.City
        .where({ isActive: true })
        .all()
        .then((rows) => rows.find((c) => c.name.toLowerCase() === cleanCity.toLowerCase()));
      const geoArea = await resolveLocalityCoords(`${area}, ${cleanCity}`, cleanCity).catch(
        () => null
      );
      const cityCenter = geoArea
        ? { lat: geoArea.lat, lng: geoArea.lng }
        : dbCity
        ? { lat: dbCity.lat, lng: dbCity.lng }
        : (cityKey && CITY_CENTERS[cityKey]) || CITY_CENTERS.Pune;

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
          onboardingTier: 'PLAN_6M',
          marketingPlan: 'NONE',
          feeAmount: verifiedRegistrationPayment ? verifiedRegistrationPayment.amountInr : promoCode ? 0 : REGISTRATION_FEE,
          planBillingCycle: 'PLAN_6M',
          feeStatus: 'UNPAID',
          status: 'PENDING_REVIEW',
          isNotHotelConfirmed: true,
          termsAccepted: true,
          aiCheckStatus: hasBlocked ? 'NEEDS_REVIEW' : 'PASSED',
          aiCheckNotes: hasBlocked
            ? 'AI Policy Flag: Name contains hotel/commercial keyword. Admin review required.'
            : `[REGISTRATION_PAID] Vendor registration fee (${verifiedRegistrationPayment ? `₹${verifiedRegistrationPayment.amountInr} Razorpay: ${verifiedRegistrationPayment.paymentId}` : promoCode ? `Promo: ${String(promoCode).trim().toUpperCase()}` : `₹${REGISTRATION_FEE}`}) completed. Select 6 Months (₹1,000) or 1 Year (₹2,000) plan after login.`,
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
      if (promoCode && String(promoCode).trim()) {
        await redeemPromoForShop({
          code: promoCode,
          user,
          khanawal: createdKhanawal,
          shop: createdKhanawal,
          requestedPlan: 'REGISTRATION',
        });
      }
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
        registrationFeePaid: Boolean(verifiedRegistrationPayment),
        razorpayPaymentId: verifiedRegistrationPayment?.paymentId || null,
      },
    });

    if (role === 'VENDOR') {
      return res.status(201).json({
        success: true,
        pendingApproval: true,
        message: foodSafetyDocUrl
          ? 'Your Khanawal & Food Safety Document request has been sent to the Admin Panel! Once Admin approves your application, you can log in with your email/mobile and password.'
          : 'Registration fee (₹200) received and your Khanawal account is created! Log in now to choose your plan (6 Months ₹1,000 or 1 Year ₹2,000) and complete setup.',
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

// POST /api/auth/send-otp -> Send 6-digit OTP via Twilio Verify (never stored or logged in plaintext)
router.post('/send-otp', async (req, res) => {
  try {
    const {
      phone,
      countryCode = '+91',
      channel = 'sms',
      purpose = 'LOGIN',
      role = 'CUSTOMER',
      lang = 'en',
    } = req.body || {};

    if (role === 'ADMIN') {
      return res.status(403).json({ error: 'Admin accounts must sign in using admin email and password.' });
    }

    const ipErr = checkOtpIpRateLimit(req.ip);
    if (ipErr) {
      return res.status(429).json({ error: ipErr });
    }

    const parsed = parseAndNormalizePhone(phone, countryCode);
    const encryptedPhone = encryptPhone(parsed.e164);
    const now = new Date();

    const latestOtp = await prisma.orm.public.OtpRecord
      .where({ phone: encryptedPhone })
      .orderBy((r) => r.createdAt.desc())
      .first();

    if (latestOtp) {
      if (latestOtp.lockedUntil && new Date(latestOtp.lockedUntil).getTime() > now.getTime()) {
        const mins = Math.max(
          1,
          Math.ceil((new Date(latestOtp.lockedUntil).getTime() - now.getTime()) / 60000)
        );
        return res.status(429).json({
          error: `Too many OTP requests or failed attempts. Please wait ${mins} minute(s).`,
        });
      }
      if (latestOtp.cooldownUntil && new Date(latestOtp.cooldownUntil).getTime() > now.getTime()) {
        const retryAfterSeconds = Math.max(
          1,
          Math.ceil((new Date(latestOtp.cooldownUntil).getTime() - now.getTime()) / 1000)
        );
        return res.status(429).json({
          error: `Please wait ${retryAfterSeconds}s before requesting another OTP.`,
          retryAfterSeconds,
        });
      }
      const withinHour = now.getTime() - new Date(latestOtp.createdAt).getTime() < 60 * 60 * 1000;
      if (withinHour && (latestOtp.sendCount || 1) >= 5) {
        const lockUntil = new Date(now.getTime() + 15 * 60 * 1000);
        await prisma.orm.public.OtpRecord.where({ id: latestOtp.id }).update({
          lockedUntil: lockUntil,
        });
        return res.status(429).json({
          error: 'Hourly OTP limit reached. Please try again after 15 minutes.',
        });
      }
    }

    // Default SMS for Indian numbers; allow WhatsApp only if requested & configured
    const requestedChannel =
      channel === 'whatsapp' && !parsed.isIndian
        ? 'whatsapp'
        : channel === 'whatsapp' && isTwilioWhatsappOtpSupported()
        ? 'whatsapp'
        : channel === 'whatsapp'
        ? 'whatsapp'
        : 'sms';

    const verifyResult = await sendVerifyOtp({
      toE164: parsed.e164,
      requestedChannel,
      locale: ['en', 'mr', 'hi'].includes(lang) ? lang : 'en',
    });

    const cooldownSeconds = 45;
    const expiresSeconds = 10 * 60;
    const nextSendCount =
      latestOtp && now.getTime() - new Date(latestOtp.createdAt).getTime() < 60 * 60 * 1000
        ? (latestOtp.sendCount || 1) + 1
        : 1;

    await prisma.orm.public.OtpRecord.create({
      phone: encryptedPhone,
      code: 'TWILIO_VERIFY',
      purpose: String(purpose || 'LOGIN').slice(0, 32),
      channel: verifyResult.channelUsed,
      attempts: 0,
      sendCount: nextSendCount,
      verified: false,
      expiresAt: new Date(now.getTime() + expiresSeconds * 1000),
      cooldownUntil: new Date(now.getTime() + cooldownSeconds * 1000),
      ipHash: hashIp(req.ip),
      verificationSid: verifyResult.sid || null,
    });

    await logAudit({
      actorRole: role || 'GUEST',
      action: 'OTP_SENT',
      entityType: 'OTP',
      entityId: parsed.masked,
      details: { channelUsed: verifyResult.channelUsed, fallbackUsed: verifyResult.fallbackUsed },
    });

    res.json({
      success: true,
      e164: parsed.e164,
      maskedPhone: parsed.masked,
      channelUsed: verifyResult.channelUsed,
      fallbackUsed: verifyResult.fallbackUsed,
      fallbackReason: verifyResult.fallbackReason,
      resendCooldownSeconds: cooldownSeconds,
      expiresInSeconds: expiresSeconds,
      whatsappOtpSupported: isTwilioWhatsappOtpSupported(),
    });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// POST /api/auth/verify-otp -> Verify 6-digit OTP via Twilio Verify and log in or register
router.post('/verify-otp', async (req, res) => {
  try {
    const {
      phone,
      countryCode = '+91',
      code,
      role = 'CUSTOMER',
      mode, // optional 'LOGIN' | 'SIGNUP' | 'VERIFY_MOBILE'
      name,
      email,
      city = 'Pune',
      dob,
      preferredLang = 'en',
      whatsappOptIn = true,
      smsOptIn = true,
      preferredNotifyChannel = 'WHATSAPP',
      // Optional vendor registration fields when creating a new vendor via OTP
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
      isNotHotelConfirmed,
      termsAccepted,
    } = req.body || {};

    if (role === 'ADMIN') {
      return res.status(403).json({ error: 'Admin accounts cannot log in via mobile OTP.' });
    }
    if (!['CUSTOMER', 'VENDOR'].includes(role)) {
      return res.status(400).json({ error: 'Invalid account role.' });
    }

    const cleanCode = String(code || '').trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      return res.status(400).json({ error: 'Enter the 6-digit numeric verification code.' });
    }

    const parsed = parseAndNormalizePhone(phone, countryCode);
    const encryptedPhone = encryptPhone(parsed.e164);
    const now = new Date();

    const otpRecord = await prisma.orm.public.OtpRecord
      .where({ phone: encryptedPhone })
      .orderBy((r) => r.createdAt.desc())
      .first();

    if (!otpRecord) {
      return res.status(400).json({ error: 'No active OTP found. Please request a new code.' });
    }
    if (otpRecord.lockedUntil && new Date(otpRecord.lockedUntil).getTime() > now.getTime()) {
      const mins = Math.max(
        1,
        Math.ceil((new Date(otpRecord.lockedUntil).getTime() - now.getTime()) / 60000)
      );
      return res.status(429).json({
        error: `Too many wrong OTP attempts. Please wait ${mins} minute(s) and request a new OTP.`,
      });
    }
    if (otpRecord.verified) {
      return res.status(400).json({ error: 'This OTP was already used. Please request a new code.' });
    }
    if (new Date(otpRecord.expiresAt).getTime() < now.getTime()) {
      return res.status(400).json({ error: 'OTP has expired. Please request a new code.' });
    }
    if ((otpRecord.attempts || 0) >= 5) {
      await prisma.orm.public.OtpRecord.where({ id: otpRecord.id }).update({
        lockedUntil: new Date(now.getTime() + 15 * 60 * 1000),
      });
      return res.status(429).json({
        error: 'Maximum OTP attempts exceeded. Locked for 15 minutes.',
      });
    }

    const verifyCheck = await checkVerifyOtp({ toE164: parsed.e164, code: cleanCode });
    if (!verifyCheck.approved) {
      const nextAttempts = (otpRecord.attempts || 0) + 1;
      const shouldLock = nextAttempts >= 5 || verifyCheck.status === 'max_attempts';
      await prisma.orm.public.OtpRecord.where({ id: otpRecord.id }).update({
        attempts: nextAttempts,
        ...(shouldLock ? { lockedUntil: new Date(now.getTime() + 15 * 60 * 1000) } : {}),
      });
      if (verifyCheck.status === 'expired') {
        return res.status(400).json({ error: 'OTP has expired. Please request a new code.' });
      }
      if (shouldLock) {
        return res.status(429).json({
          error: 'Maximum verification attempts exceeded. Please wait 15 minutes and request a new OTP.',
        });
      }
      return res.status(400).json({
        error: `Invalid verification code. ${5 - nextAttempts} attempt(s) remaining.`,
      });
    }

    await prisma.orm.public.OtpRecord.where({ id: otpRecord.id }).update({
      verified: true,
      cooldownUntil: null,
      lockedUntil: null,
    });

    // Successful Twilio verification -> find existing account or register new account
    const existing = await findUserByIdentifier(parsed.e164, role);
    if (existing) {
      if (mode === 'SIGNUP') {
        return res.status(409).json({
          error: 'An account with this mobile number already exists. Please log in with OTP instead.',
        });
      }
      if (role && existing.role !== role) {
        return res.status(403).json({
          error: `This mobile number is registered as ${existing.role}. Please use the ${existing.role} login tab.`,
        });
      }

      if (existing.role === 'VENDOR') {
        const shop = await prisma.orm.public.Khanawal
          .where({ ownerId: existing.id })
          .orderBy((k) => k.createdAt.desc())
          .first();
        if (!shop) {
          return res.status(403).json({ error: 'No Khanawal shop linked to this vendor account yet.' });
        }
        if (shop.status === 'NOT_APPROVED') {
          return res.status(403).json({
            error: `Application Not Approved: ${shop.rejectionReason || 'Please contact Admin support.'}`,
          });
        }
        if (shop.status === 'SUSPENDED') {
          return res.status(403).json({
            error: `Service Paused by Admin: ${shop.recommendations || 'Contact Admin to reactivate.'}`,
          });
        }
      }

      const updatedUser = await prisma.orm.public.User.where({ id: existing.id }).update({
        phoneVerified: true,
        phoneVerifiedAt: now,
        ...(typeof whatsappOptIn === 'boolean' ? { whatsappOptIn } : {}),
        ...(typeof smsOptIn === 'boolean' ? { smsOptIn } : {}),
      });

      const token = signToken(updatedUser);
      await logAudit({
        actorId: updatedUser.id,
        actorRole: updatedUser.role,
        action: 'OTP_LOGIN_VERIFIED',
        entityType: 'USER',
        entityId: updatedUser.id,
        details: { channel: otpRecord.channel },
      });

      return res.json({
        success: true,
        isNewUser: false,
        token,
        user: sanitizeUser(updatedUser),
      });
    }

    // Create new verified user ONLY after successful OTP verification
    const cleanEmail = email ? String(email).trim().toLowerCase() : null;
    if (cleanEmail) {
      const emailOwner = await findUserByPhoneOrEmail(null, cleanEmail);
      if (emailOwner) {
        return res.status(409).json({ error: 'This email address is already registered.' });
      }
    }

    if (role === 'VENDOR') {
      if (!businessName || !area) {
        return res.status(400).json({
          error: 'No vendor account found for this number. Please fill business name and area on Sign Up.',
          code: 'SIGNUP_DETAILS_REQUIRED',
        });
      }
      if (!isNotHotelConfirmed || !termsAccepted) {
        return res.status(400).json({
          error: 'Please confirm this is a homely Khanaval (Not Hotels & No Restaurants) and accept Terms.',
        });
      }
    }

    const createdUser = await prisma.orm.public.User.create({
      phone: encryptedPhone,
      email: cleanEmail ? encryptEmail(cleanEmail) : null,
      passwordHash: null,
      name: String(name || (role === 'VENDOR' ? businessName : 'Khaanawal Guest')).trim(),
      dob: role === 'CUSTOMER' && dob ? String(dob) : null,
      city: String(city || 'Pune').trim(),
      role,
      preferredLang: ['en', 'mr', 'hi'].includes(preferredLang) ? preferredLang : 'en',
      phoneVerified: true,
      phoneVerifiedAt: now,
      whatsappOptIn: Boolean(whatsappOptIn),
      smsOptIn: Boolean(smsOptIn),
      preferredNotifyChannel: ['WHATSAPP', 'SMS', 'BOTH'].includes(preferredNotifyChannel)
        ? preferredNotifyChannel
        : 'WHATSAPP',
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
      const cleanCity = String(city || 'Pune').trim();
      const cityKey = Object.keys(CITY_CENTERS).find(
        (k) => k.toLowerCase() === cleanCity.toLowerCase()
      );
      const dbCity = await prisma.orm.public.City
        .where({ isActive: true })
        .all()
        .then((rows) => rows.find((c) => c.name.toLowerCase() === cleanCity.toLowerCase()));
      const geoArea = await resolveLocalityCoords(`${area}, ${cleanCity}`, cleanCity).catch(
        () => null
      );
      const cityCenter = geoArea
        ? { lat: geoArea.lat, lng: geoArea.lng }
        : dbCity
        ? { lat: dbCity.lat, lng: dbCity.lng }
        : (cityKey && CITY_CENTERS[cityKey]) || CITY_CENTERS.Pune;

      createdKhanawal = await prisma.transaction(async (tx) => {
        const khanawal = await tx.orm.public.Khanawal.create({
          slug,
          name: String(businessName).trim(),
          ownerId: createdUser.id,
          phone: encryptedPhone,
          address: String(address || `${area}, ${cleanCity}`).trim(),
          area: `${area}${String(area).toLowerCase().includes(cleanCity.toLowerCase()) ? '' : `, ${cleanCity}`}`,
          city: cleanCity,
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
          onboardingTier: 'PLAN_6M',
          marketingPlan: 'NONE',
          feeAmount: REGISTRATION_FEE,
          planBillingCycle: 'PLAN_6M',
          feeStatus: 'UNPAID',
          status: 'PENDING_REVIEW',
          isNotHotelConfirmed: true,
          termsAccepted: true,
          aiCheckStatus: hasBlocked ? 'NEEDS_REVIEW' : 'PASSED',
          aiCheckNotes: hasBlocked
            ? 'AI Policy Flag: Name contains hotel/commercial keyword. Admin review required.'
            : '[REGISTRATION_PAID] Mobile-verified vendor created. Choose 6 Months (₹1,000) or 1 Year (₹2,000) plan after login.',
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

      await logAudit({
        actorId: createdUser.id,
        actorRole: 'VENDOR',
        action: 'VENDOR_OTP_REGISTERED',
        entityType: 'KHANAWAL',
        entityId: createdKhanawal.id,
        details: { channel: otpRecord.channel },
      });

      return res.status(201).json({
        success: true,
        isNewUser: true,
        pendingApproval: true,
        message:
          'Your mobile is verified and your Khanawal account is created! Log in now with OTP to complete setup on First 6 Months (₹200 First-Time Offer).',
        user: sanitizeUser(createdUser),
        khanawal: decryptKhanawalFields(createdKhanawal, { includeKyc: true, maskSensitiveIds: true }),
      });
    }

    const token = signToken(createdUser);
    await logAudit({
      actorId: createdUser.id,
      actorRole: createdUser.role,
      action: 'CUSTOMER_OTP_REGISTERED',
      entityType: 'USER',
      entityId: createdUser.id,
      details: { channel: otpRecord.channel },
    });

    return res.status(201).json({
      success: true,
      isNewUser: true,
      token,
      user: sanitizeUser(createdUser),
    });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// PATCH /api/auth/notification-preferences -> Update logged-in user's WhatsApp/SMS opt-in
router.patch('/notification-preferences', requireAuth, async (req, res) => {
  try {
    const { whatsappOptIn, smsOptIn, preferredNotifyChannel } = req.body || {};
    const updates = {};
    if (typeof whatsappOptIn === 'boolean') updates.whatsappOptIn = whatsappOptIn;
    if (typeof smsOptIn === 'boolean') updates.smsOptIn = smsOptIn;
    if (['WHATSAPP', 'SMS', 'BOTH'].includes(preferredNotifyChannel)) {
      updates.preferredNotifyChannel = preferredNotifyChannel;
    }
    if (updates.whatsappOptIn === false && updates.smsOptIn === false) {
      updates.marketingOptOutAt = new Date();
    } else if (updates.whatsappOptIn === true || updates.smsOptIn === true) {
      updates.marketingOptOutAt = null;
    }
    const updated = await prisma.orm.public.User.where({ id: req.user.id }).update(updates);
    res.json({ success: true, user: sanitizeUser(updated) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
