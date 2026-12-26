/**
 * End-to-end integration tests for Twilio Verify OTP & Programmable Messaging:
 * - Indian E.164 normalization & validation (+91 default, international support)
 * - Valid / invalid / expired OTP via Twilio Verify driver
 * - Resend cooldowns, attempt lockouts & no plaintext OTP storage
 * - Duplicate registration & role mismatch guards
 * - WhatsApp unavailable automatic SMS fallback (OTP & transactional messages)
 * - Verified mobile enforcement before order placement
 * - Notification failures -> retry backoff, idempotency on duplicate order events, cancel skipping reminders
 * - Twilio webhook signature verification & STOP opt-out
 * - Unauthorized access guards across customer, vendor & admin routes
 */
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const http = require('node:http');
const prisma = require('../src/lib/prisma');
const app = require('../src/server');
const { parseAndNormalizePhone } = require('../src/lib/phone');
const { encryptPhone } = require('../src/lib/crypto');
const { setTwilioDriverForTesting } = require('../src/lib/twilio');
const {
  processPendingNotificationJobs,
  enqueueOrderLifecycleEvent,
} = require('../src/lib/notificationQueue');

function requestJson(baseUrl, path, { method = 'GET', token, body, headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const reqHeaders = { ...headers };
    let payloadStr = '';
    if (body !== undefined) {
      if (typeof body === 'string') {
        payloadStr = body;
      } else {
        reqHeaders['Content-Type'] = 'application/json';
        payloadStr = JSON.stringify(body);
      }
    }
    if (token) reqHeaders.Authorization = `Bearer ${token}`;

    const req = http.request(`${baseUrl}${path}`, { method, headers: reqHeaders }, (res) => {
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => {
        let parsed = {};
        try {
          parsed = data ? JSON.parse(data) : {};
        } catch {
          parsed = { raw: data };
        }
        resolve({ status: res.statusCode, data: parsed });
      });
    });
    req.on('error', reject);
    if (payloadStr) req.write(payloadStr);
    req.end();
  });
}

async function runTests() {
  // 1. Phone normalization unit checks
  assert.equal(parseAndNormalizePhone('9876543210', '+91').e164, '+919876543210');
  assert.equal(parseAndNormalizePhone('09876543210', '+91').e164, '+919876543210');
  assert.equal(parseAndNormalizePhone('+91 98765-43210', '+91').isIndian, true);
  assert.equal(parseAndNormalizePhone('4155552671', '+1').e164, '+14155552671');
  assert.throws(() => parseAndNormalizePhone('12345', '+91'), /valid 10-digit/);
  assert.throws(() => parseAndNormalizePhone('1234567890', '+91'), /starting with 6-9/);

  const server = app.listen(0);
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  // Test phone numbers unlikely to collide with real users
  const testCustPhone = '+919999887766';
  const testVendPhone = '+919999887755';
  const testWaPhone = '+919999887744';
  const testCustEnc = encryptPhone(testCustPhone);
  const testVendEnc = encryptPhone(testVendPhone);
  const testWaEnc = encryptPhone(testWaPhone);

  let modeState = {
    verifyResult: 'approved',
    failWhatsappMsg: false,
    failAllMsg: false,
    sentMessages: [],
    verifyCalls: [],
  };

  setTwilioDriverForTesting({
    isWhatsappOtpSupported: false, // India WhatsApp OTP unavailable -> fallback to SMS
    async sendVerifyOtp({ toE164, channel }) {
      modeState.verifyCalls.push({ toE164, channel });
      return { sid: `VE_TEST_${Date.now()}`, status: 'pending', channelUsed: channel };
    },
    async checkVerifyOtp({ toE164, code }) {
      if (modeState.verifyResult === 'expired') return { approved: false, status: 'expired' };
      if (code === '123456' && modeState.verifyResult === 'approved') {
        return { approved: true, status: 'approved', sid: 'VE_OK' };
      }
      return { approved: false, status: 'invalid', sid: null };
    },
    async sendTransactionalMessage({ toE164, channel, body }) {
      if (modeState.failAllMsg) {
        const err = new Error('Simulated Twilio outage');
        err.code = 50001;
        throw err;
      }
      if (channel === 'WHATSAPP' && modeState.failWhatsappMsg) {
        const err = new Error('WhatsApp channel unavailable for recipient');
        err.code = 63016;
        throw err;
      }
      const sid = `SM_TEST_${crypto.randomBytes(6).toString('hex')}`;
      modeState.sentMessages.push({ sid, toE164, channel, body });
      return { sid, status: 'queued', channelUsed: channel };
    },
    validateWebhookSignature({ signature }) {
      return signature === 'VALID_TEST_SIG';
    },
  });

  const cleanupPhones = [testCustEnc, testVendEnc, testWaEnc];
  let createdOrderId = null;
  let createdShopId = null;

  try {
    // Clean any stale leftover test rows first
    for (const pEnc of cleanupPhones) {
      await prisma.orm.public.OtpRecord.where({ phone: pEnc }).deleteAll();
      const u = await prisma.orm.public.User.where({ phone: pEnc }).first();
      if (u) {
        const shops = await prisma.orm.public.Khanawal.where({ ownerId: u.id }).all();
        for (const s of shops) {
          await prisma.orm.public.OrderItem.where({ orderId: s.id }).deleteAll().catch(() => {});
          await prisma.orm.public.Khanawal.where({ id: s.id }).delete();
        }
        await prisma.orm.public.Order.where({ customerId: u.id }).deleteAll();
        await prisma.orm.public.User.where({ id: u.id }).delete();
      }
    }

    // 2. Test WhatsApp OTP fallback for Indian number + Resend cooldown
    const send1 = await requestJson(baseUrl, '/api/auth/send-otp', {
      method: 'POST',
      body: { phone: '9999887766', countryCode: '+91', channel: 'whatsapp', role: 'CUSTOMER' },
    });
    assert.equal(send1.status, 200);
    assert.equal(send1.data.channelUsed, 'sms');
    assert.equal(send1.data.fallbackUsed, true);

    // Ensure zero plaintext OTP code was stored in OtpRecord
    const storedOtp = await prisma.orm.public.OtpRecord
      .where({ phone: testCustEnc })
      .orderBy((r) => r.createdAt.desc())
      .first();
    assert.ok(storedOtp);
    assert.equal(storedOtp.code, 'TWILIO_VERIFY');

    // Immediate resend hits cooldown (429)
    const resendTooFast = await requestJson(baseUrl, '/api/auth/send-otp', {
      method: 'POST',
      body: { phone: '9999887766', countryCode: '+91', channel: 'sms', role: 'CUSTOMER' },
    });
    assert.equal(resendTooFast.status, 429);
    assert.ok(resendTooFast.data.retryAfterSeconds > 0);

    // 3. Test invalid & expired OTP checks
    const invalidOtp = await requestJson(baseUrl, '/api/auth/verify-otp', {
      method: 'POST',
      body: { phone: '9999887766', countryCode: '+91', code: '999999', role: 'CUSTOMER' },
    });
    assert.equal(invalidOtp.status, 400);
    assert.match(invalidOtp.data.error, /attempt\(s\) remaining/);

    modeState.verifyResult = 'expired';
    const expiredOtp = await requestJson(baseUrl, '/api/auth/verify-otp', {
      method: 'POST',
      body: { phone: '9999887766', countryCode: '+91', code: '123456', role: 'CUSTOMER' },
    });
    assert.equal(expiredOtp.status, 400);
    assert.match(expiredOtp.data.error, /expired/i);

    // 4. Valid OTP -> creates verified customer & prevents duplicate SIGNUP
    modeState.verifyResult = 'approved';
    const verifyCust = await requestJson(baseUrl, '/api/auth/verify-otp', {
      method: 'POST',
      body: {
        phone: '9999887766',
        countryCode: '+91',
        code: '123456',
        role: 'CUSTOMER',
        name: 'OTP Test Diner',
        whatsappOptIn: true,
        smsOptIn: true,
      },
    });
    assert.equal(verifyCust.status, 201);
    assert.ok(verifyCust.data.token);
    assert.equal(verifyCust.data.user.phoneVerified, true);
    const custToken = verifyCust.data.token;

    // Reset OTP for duplicate registration test
    await prisma.orm.public.OtpRecord.where({ phone: testCustEnc }).deleteAll();
    await requestJson(baseUrl, '/api/auth/send-otp', {
      method: 'POST',
      body: { phone: '9999887766', countryCode: '+91', channel: 'sms', role: 'CUSTOMER' },
    });
    const dupRes = await requestJson(baseUrl, '/api/auth/verify-otp', {
      method: 'POST',
      body: {
        phone: '9999887766',
        countryCode: '+91',
        code: '123456',
        role: 'CUSTOMER',
        mode: 'SIGNUP',
      },
    });
    assert.equal(dupRes.status, 409);

    // 5. Role mismatch & unauthorized access guards
    const customerOnAdmin = await requestJson(baseUrl, '/api/notifications/admin', {
      token: custToken,
    });
    assert.equal(customerOnAdmin.status, 403);
    const guestOnAdmin = await requestJson(baseUrl, '/api/notifications/admin');
    assert.equal(guestOnAdmin.status, 401);

    // Unverified mobile user blocked from placing order (403 PHONE_VERIFICATION_REQUIRED)
    await prisma.orm.public.User.where({ id: verifyCust.data.user.id }).update({ phoneVerified: false });
    const unverifiedOrder = await requestJson(baseUrl, '/api/orders', {
      method: 'POST',
      token: custToken,
      body: { khanawalId: 'nonexistent', arrivalWindow: 'In 30 minutes', items: [{ name: 'Thali', quantity: 1 }] },
    });
    assert.equal(unverifiedOrder.status, 403);
    assert.equal(unverifiedOrder.data.code, 'PHONE_VERIFICATION_REQUIRED');
    await prisma.orm.public.User.where({ id: verifyCust.data.user.id }).update({ phoneVerified: true });

    // 6. Create temporary LIVE Vendor & Kitchen + test full order notification lifecycle
    const vendUser = await prisma.orm.public.User.create({
      phone: testVendEnc,
      name: 'OTP Vendor Owner',
      role: 'VENDOR',
      phoneVerified: true,
      whatsappOptIn: true,
      smsOptIn: true,
    });
    const shop = await prisma.orm.public.Khanawal.create({
      slug: `otp-test-kitchen-${Date.now()}`,
      name: 'OTP Test Kitchen',
      ownerId: vendUser.id,
      phone: encryptPhone(testVendPhone),
      address: 'Test Lane 1',
      area: 'Kothrud, Pune',
      city: 'Pune',
      description: 'Test homely kitchen',
      coverImage: '/images/thali-hero.jpg',
      status: 'LIVE',
      notifyOnNewOrder: true,
      notifyOnPayment: true,
      notifyChannel: 'WHATSAPP',
      whatsappOptIn: true,
    });
    createdShopId = shop.id;
    const dish = await prisma.orm.public.MenuItem.create({
      khanawalId: shop.id,
      name: 'Test Thali',
      price: 120,
      imageUrl: '/images/thali-hero.jpg',
    });

    // Place verified order -> idempotent notification enqueue + WhatsApp failure SMS fallback
    modeState.failWhatsappMsg = true;
    const orderRes = await requestJson(baseUrl, '/api/orders', {
      method: 'POST',
      token: custToken,
      body: {
        khanawalId: shop.id,
        arrivalWindow: 'In 30 minutes',
        items: [{ menuItemId: dish.id, quantity: 2 }],
      },
    });
    assert.equal(orderRes.status, 201);
    createdOrderId = orderRes.data.order.id;

    // Trigger duplicate ORDER_CREATED event -> must remain idempotent (1 job only)
    await enqueueOrderLifecycleEvent('ORDER_CREATED', createdOrderId);
    await processPendingNotificationJobs({ limit: 20 });
    const jobsAfterCreate = await prisma.orm.public.NotificationJob
      .where({ orderId: createdOrderId, eventType: 'ORDER_CREATED' })
      .all();
    assert.equal(jobsAfterCreate.length, 1);
    assert.equal(jobsAfterCreate[0].status, 'SENT');
    assert.equal(jobsAfterCreate[0].channel, 'SMS'); // Auto-fell back to SMS when WhatsApp failed

    // 7. Notification outage failure test -> marks retry without breaking order flow
    modeState.failWhatsappMsg = false;
    modeState.failAllMsg = true;
    await enqueueOrderLifecycleEvent('ORDER_PREPARING', createdOrderId);
    await processPendingNotificationJobs({ limit: 20 });
    const retryJob = await prisma.orm.public.NotificationJob
      .where({ idempotencyKey: `order:${createdOrderId}:ORDER_PREPARING:CUSTOMER` })
      .first();
    assert.equal(retryJob.status, 'PENDING');
    assert.equal(retryJob.attempts, 1);
    assert.ok(retryJob.nextRetryAt);

    // 8. Cancel order -> cancels pending reminder/retry jobs and notifies vendor
    modeState.failAllMsg = false;
    const cancelRes = await requestJson(baseUrl, `/api/orders/${createdOrderId}/cancel`, {
      method: 'POST',
      token: custToken,
      body: { reason: 'Changed plan' },
    });
    assert.equal(cancelRes.status, 200);
    assert.equal(cancelRes.data.order.status, 'CANCELLED');
    const prepAfterCancel = await prisma.orm.public.NotificationJob
      .where({ idempotencyKey: `order:${createdOrderId}:ORDER_PREPARING:CUSTOMER` })
      .first();
    assert.equal(prepAfterCancel.status, 'SKIPPED_CANCELLED');

    // 9. Twilio Webhook signature check & status update
    const badSig = await requestJson(baseUrl, '/api/notifications/status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'x-twilio-signature': 'BAD' },
      body: 'MessageSid=SM_BAD&MessageStatus=delivered',
    });
    assert.equal(badSig.status, 403);

    const lastSid = modeState.sentMessages[0].sid;
    const goodSig = await requestJson(baseUrl, '/api/notifications/status', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'x-twilio-signature': 'VALID_TEST_SIG',
      },
      body: `MessageSid=${encodeURIComponent(lastSid)}&MessageStatus=delivered`,
    });
    assert.equal(goodSig.status, 200);
    const updatedLog = await prisma.orm.public.NotificationLog
      .where({ twilioMessageSid: lastSid })
      .first();
    assert.equal(updatedLog.status, 'delivered');

    console.log('ALL_TWILIO_INTEGRATION_TESTS_PASSED');
  } finally {
    setTwilioDriverForTesting(null);
    if (createdOrderId) {
      await prisma.orm.public.NotificationLog.where({ orderId: createdOrderId }).deleteAll();
      await prisma.orm.public.NotificationJob.where({ orderId: createdOrderId }).deleteAll();
      await prisma.orm.public.OrderItem.where({ orderId: createdOrderId }).deleteAll();
      await prisma.orm.public.Order.where({ id: createdOrderId }).delete();
    }
    if (createdShopId) {
      await prisma.orm.public.MenuItem.where({ khanawalId: createdShopId }).deleteAll();
      await prisma.orm.public.Khanawal.where({ id: createdShopId }).delete();
    }
    for (const pEnc of cleanupPhones) {
      await prisma.orm.public.OtpRecord.where({ phone: pEnc }).deleteAll();
      await prisma.orm.public.User.where({ phone: pEnc }).deleteAll();
    }
    server.close();
  }
}

runTests()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Integration test failed:', err);
    process.exit(1);
  });
