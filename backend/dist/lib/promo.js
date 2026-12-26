const crypto = require('node:crypto');
const prisma = require('./prisma');
const { canonicalizePhone, decryptField, encryptPhone } = require('./crypto');
const { resolveVendorPlan, TIER_FEE, STANDARD_6M_FEE } = require('./razorpay');

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function normalizePromoCode(raw) {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '')
    .replace(/[^A-Z0-9_-]/g, '');
}

function generatePromoCode(prefix = 'KHW') {
  const cleanPrefix = normalizePromoCode(prefix) || 'KHW';
  const pick = (len) => {
    const bytes = crypto.randomBytes(len);
    let out = '';
    for (let i = 0; i < len; i += 1) {
      out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
    }
    return out;
  };
  return `${cleanPrefix}-${pick(4)}-${pick(4)}`;
}

function parseRedemptions(rawJson) {
  try {
    const parsed = JSON.parse(rawJson || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function formatPromoForAdmin(promo) {
  if (!promo) return null;
  const decryptedPhone = promo.assignedPhone ? decryptField(promo.assignedPhone) : null;
  return {
    ...promo,
    assignedPhone: decryptedPhone || null,
    redemptions: parseRedemptions(promo.redemptionsJson),
  };
}

/**
 * Validate whether an admin-issued promo code makes the First 6 Months vendor plan free (₹0).
 */
async function validatePromoForShop({ code, user = null, shop = null, requestedPlan = 'FIRST_6M' }) {
  const cleanCode = normalizePromoCode(code);
  if (!cleanCode || cleanCode.length < 4) {
    const err = new Error('Please enter a valid promo code.');
    err.status = 400;
    throw err;
  }

  const promo = await prisma.orm.public.PromoCode.where({ code: cleanCode }).first();
  if (!promo) {
    const err = new Error('Invalid promo code. Please ask Admin for a valid code.');
    err.status = 404;
    throw err;
  }

  if (!promo.isActive) {
    const err = new Error('This promo code has been deactivated by Admin.');
    err.status = 400;
    throw err;
  }

  if (promo.expiresAt && new Date(promo.expiresAt).getTime() <= Date.now()) {
    const err = new Error('This promo code has expired.');
    err.status = 400;
    throw err;
  }

  if (promo.usedCount >= promo.maxUses) {
    const err = new Error('This promo code has already been redeemed.');
    err.status = 400;
    throw err;
  }

  if (shop?.promoCodeUsed) {
    const err = new Error(`Promo code "${shop.promoCodeUsed}" has already been applied to this Khanaval.`);
    err.status = 400;
    throw err;
  }

  const planCheck = resolveVendorPlan({
    requestedPlan,
    existingShop: shop || undefined,
  });
  if (requestedPlan === 'SECOND_6M' || planCheck.plan !== 'FIRST_6M') {
    const err = new Error(
      'Promo codes apply only to the First 6 Months plan, not Second 6 Months renewals.'
    );
    err.status = 400;
    throw err;
  }

  if (promo.assignedPhone) {
    const expectedPhone = canonicalizePhone(decryptField(promo.assignedPhone));
    const userPhone = user?.phone ? canonicalizePhone(decryptField(user.phone) || user.phone) : '';
    const shopPhone = shop?.phone ? canonicalizePhone(decryptField(shop.phone) || shop.phone) : '';
    if (expectedPhone && expectedPhone !== userPhone && expectedPhone !== shopPhone) {
      const err = new Error('This promo code is assigned to a different recipient phone number.');
      err.status = 403;
      throw err;
    }
  }

  return {
    promo,
    code: cleanCode,
    plan: 'FIRST_6M',
    standardAmountInr: STANDARD_6M_FEE,
    originalAmountInr: TIER_FEE.FIRST_6M,
    finalAmountInr: 0,
  };
}

/**
 * Validate and atomically consume a promo code for a vendor shop.
 */
async function redeemPromoForShop({ code, user = null, shop = null, requestedPlan = 'FIRST_6M' }) {
  const validation = await validatePromoForShop({ code, user, shop, requestedPlan });
  const { promo } = validation;

  const redemptions = parseRedemptions(promo.redemptionsJson);
  redemptions.push({
    khanawalId: shop?.id || null,
    shopName: shop?.name || null,
    userId: user?.id || null,
    redeemedAt: new Date().toISOString(),
  });

  const nextUsedCount = promo.usedCount + 1;
  await prisma.orm.public.PromoCode
    .where({ id: promo.id, usedCount: promo.usedCount, isActive: true })
    .update({
      usedCount: nextUsedCount,
      redemptionsJson: JSON.stringify(redemptions),
    });

  const refreshed = await prisma.orm.public.PromoCode.where({ id: promo.id }).first();
  if (!refreshed || refreshed.usedCount !== nextUsedCount) {
    const err = new Error('Promo code was just redeemed by another request. Please try another code.');
    err.status = 409;
    throw err;
  }

  return {
    ...validation,
    promo: refreshed,
  };
}

function encryptOptionalAssignedPhone(rawPhone) {
  const canonical = canonicalizePhone(rawPhone);
  return canonical ? encryptPhone(canonical) : null;
}

module.exports = {
  normalizePromoCode,
  generatePromoCode,
  formatPromoForAdmin,
  validatePromoForShop,
  redeemPromoForShop,
  encryptOptionalAssignedPhone,
};
