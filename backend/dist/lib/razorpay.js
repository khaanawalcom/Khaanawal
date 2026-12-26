const crypto = require('node:crypto');

const STANDARD_6M_FEE = 1200;
const SIX_MONTH_DAYS = 180;

const TIER_FEE = {
  FIRST_6M: 200,
  SECOND_6M: 1000,
};

const PLAN_ADDON_FEE = {
  NONE: 0,
};

/**
 * Resolve vendor 6-month plan & INR fee.
 * First-time registration (First 6 Months): ₹200 instead of ₹1,200.
 * Renewal (Second 6 Months): ₹1,000 instead of ₹1,200.
 */
function resolveVendorPlan({ requestedPlan, existingShop } = {}) {
  const alreadyCompletedFirstCycle = Boolean(
    existingShop &&
      (existingShop.feeStatus === 'PAID_CONFIRMED' ||
        existingShop.renewalDate ||
        existingShop.onboardingTier === 'SECOND_6M' ||
        existingShop.planBillingCycle === 'SECOND_6M')
  );
  const plan =
    alreadyCompletedFirstCycle || requestedPlan === 'SECOND_6M' ? 'SECOND_6M' : 'FIRST_6M';
  return {
    plan,
    amountInr: TIER_FEE[plan],
    standardAmountInr: STANDARD_6M_FEE,
    days: SIX_MONTH_DAYS,
  };
}

function getRazorpayConfig() {
  const keyId = String(process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = String(process.env.RAZORPAY_KEY_SECRET || '').trim();
  if (!keyId || !keySecret) return null;
  return { keyId, keySecret };
}

function isRazorpayEnabled() {
  if (String(process.env.RAZORPAY_ENABLED || '').trim().toLowerCase() === 'false') {
    return false;
  }
  return Boolean(getRazorpayConfig());
}

function authHeader(cfg) {
  return `Basic ${Buffer.from(`${cfg.keyId}:${cfg.keySecret}`).toString('base64')}`;
}

async function createRazorpayOrder({ amountInr, receipt, notes = {} }) {
  const cfg = getRazorpayConfig();
  if (!cfg) {
    const err = new Error(
      'Razorpay payment gateway is not configured yet. Please add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in backend/.env.'
    );
    err.status = 503;
    throw err;
  }

  const amountPaise = Math.round(Number(amountInr) * 100);
  const res = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: authHeader(cfg),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: amountPaise,
      currency: 'INR',
      receipt: String(receipt || `khw_${Date.now()}`).slice(0, 40),
      notes,
    }),
  });

  const data = await res.json();
  if (!res.ok || !data?.id) {
    const rawMsg = data?.error?.description || 'Could not initialize Razorpay payment order.';
    const message =
      rawMsg === 'Access Denied'
        ? 'Razorpay blocked order creation (Access Denied). Check Payment Gateway activation / KYC / API permissions in Razorpay Dashboard for this key.'
        : rawMsg;
    const err = new Error(message);
    err.status = res.status >= 400 && res.status < 600 ? res.status : 502;
    throw err;
  }

  return {
    keyId: cfg.keyId,
    orderId: data.id,
    amount: data.amount,
    amountInr: Math.round(data.amount / 100),
    currency: data.currency || 'INR',
  };
}

async function verifyRazorpayPayment({
  razorpay_order_id,
  razorpay_payment_id,
  razorpay_signature,
  expectedAmountInr,
}) {
  const cfg = getRazorpayConfig();
  if (!cfg) {
    const err = new Error(
      'Razorpay payment gateway is not configured yet. Please add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in backend/.env.'
    );
    err.status = 503;
    throw err;
  }

  const orderId = String(razorpay_order_id || '').trim();
  const paymentId = String(razorpay_payment_id || '').trim();
  const signature = String(razorpay_signature || '').trim();

  if (!orderId || !paymentId || !signature) {
    const err = new Error('Razorpay payment is required. Complete payment before submitting your form.');
    err.status = 402;
    throw err;
  }

  const expectedSig = crypto
    .createHmac('sha256', cfg.keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  const sigBuf = Buffer.from(signature, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    const err = new Error('Invalid Razorpay payment signature. Form was not submitted.');
    err.status = 402;
    throw err;
  }

  // Verify live payment status & amount directly with Razorpay API
  const payRes = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`, {
    headers: { Authorization: authHeader(cfg) },
  });
  const payment = await payRes.json();
  if (!payRes.ok || !payment?.id) {
    const err = new Error(payment?.error?.description || 'Could not verify Razorpay payment.');
    err.status = 402;
    throw err;
  }

  const expectedPaise = Math.round(Number(expectedAmountInr) * 100);
  if (payment.order_id !== orderId || payment.amount < expectedPaise) {
    const err = new Error('Razorpay payment amount or order mismatch. Form was not submitted.');
    err.status = 402;
    throw err;
  }

  if (payment.status === 'authorized') {
    const capRes = await fetch(
      `https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}/capture`,
      {
        method: 'POST',
        headers: {
          Authorization: authHeader(cfg),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ amount: payment.amount, currency: payment.currency || 'INR' }),
      }
    );
    const capData = await capRes.json();
    if (!capRes.ok || capData?.status !== 'captured') {
      const err = new Error(capData?.error?.description || 'Payment capture failed. Form was not submitted.');
      err.status = 402;
      throw err;
    }
  } else if (payment.status !== 'captured') {
    const err = new Error(`Payment not completed (status: ${payment.status}). Form was not submitted.`);
    err.status = 402;
    throw err;
  }

  return {
    paymentId,
    orderId,
    amountInr: Math.round(payment.amount / 100),
  };
}

module.exports = {
  STANDARD_6M_FEE,
  SIX_MONTH_DAYS,
  TIER_FEE,
  PLAN_ADDON_FEE,
  resolveVendorPlan,
  getRazorpayConfig,
  isRazorpayEnabled,
  createRazorpayOrder,
  verifyRazorpayPayment,
};
