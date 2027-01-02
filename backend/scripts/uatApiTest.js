/**
 * Khaanawal End-to-End UAT API Test Suite
 *
 * Tests all core website API workflows (Public Discovery, Maps, Auth, RBAC,
 * Admin Governance, Promo Validation, Vendor Onboarding/Menu, Orders Lifecycle,
 * Reviews, Notifications, and Translate) with automatic teardown of test data.
 *
 * Usage:
 *   npm run test:uat --workspace backend
 *   UAT_BASE_URL=http://localhost:3000 npm run test:uat --workspace backend
 */

const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');
const { loadLocalEnv } = require('../src/lib/localEnv');

loadLocalEnv();

const prisma = require('../src/lib/prisma');
const { signToken } = require('../src/middleware/auth');

const EXTERNAL_BASE_URL = process.env.UAT_BASE_URL ? process.env.UAT_BASE_URL.replace(/\/+$/, '') : '';
const LOCAL_PORT = Number(process.env.UAT_PORT || 4199);
const BASE_URL = EXTERNAL_BASE_URL || `http://127.0.0.1:${LOCAL_PORT}`;
const BACKEND_ROOT = path.resolve(__dirname, '..');

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function waitForHealth(baseUrl, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${baseUrl}/api/health`);
      if (res.ok) return true;
    } catch {
      // retry
    }
    await sleep(250);
  }
  throw new Error(`UAT target ${baseUrl}/api/health did not respond within ${timeoutMs}ms`);
}

async function apiCall(method, urlPath, { token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const t0 = performance.now();
  const res = await fetch(`${BASE_URL}${urlPath}`, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(15000),
  });
  const ms = Math.round(performance.now() - t0);
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  return { status: res.status, ok: res.ok, ms, json };
}

async function main() {
  const results = [];
  const runId = Date.now().toString().slice(-6);
  const createdIds = {
    customerId: null,
    vendorUserId: null,
    khanawalId: null,
    promoId: null,
    cityId: null,
    adId: null,
    orderIds: [],
    reviewIds: [],
  };

  let serverChild = null;
  if (!EXTERNAL_BASE_URL) {
    console.log(`[UAT] Starting isolated backend server on ${BASE_URL}...`);
    serverChild = spawn(process.execPath, ['src/server.js'], {
      cwd: BACKEND_ROOT,
      env: { ...process.env, PORT: String(LOCAL_PORT) },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    await waitForHealth(BASE_URL, 25000);
  } else {
    console.log(`[UAT] Targeting external website URL: ${BASE_URL}`);
    await waitForHealth(BASE_URL, 15000);
  }

  async function runCase(name, fn) {
    const t0 = performance.now();
    try {
      const detail = await fn();
      const ms = Math.round(performance.now() - t0);
      results.push({ name, status: 'PASS', ms, detail: detail || '' });
      console.log(`PASS  [${ms}ms] ${name}${detail ? ` — ${detail}` : ''}`);
    } catch (err) {
      const ms = Math.round(performance.now() - t0);
      results.push({ name, status: 'FAIL', ms, detail: err?.message || String(err) });
      console.error(`FAIL  [${ms}ms] ${name} — ${err?.message || err}`);
    }
  }

  // Obtain Admin token (either via UAT_ADMIN_IDENTIFIER/PASSWORD, UAT_ADMIN_TOKEN, or local DB lookup)
  let adminToken = process.env.UAT_ADMIN_TOKEN || '';
  if (!adminToken && process.env.UAT_ADMIN_IDENTIFIER && process.env.UAT_ADMIN_PASSWORD) {
    const loginRes = await apiCall('POST', '/api/auth/login', {
      body: {
        identifier: process.env.UAT_ADMIN_IDENTIFIER,
        password: process.env.UAT_ADMIN_PASSWORD,
        expectedRole: 'ADMIN',
      },
    });
    if (loginRes.ok && loginRes.json?.token) adminToken = loginRes.json.token;
  }
  if (!adminToken && !EXTERNAL_BASE_URL) {
    const adminUser = await prisma.orm.public.User.where({ role: 'ADMIN' }).first();
    if (adminUser) {
      adminToken = signToken(adminUser);
    }
  }

  let sampleSlug = '';
  let customerToken = '';
  let vendorToken = '';
  let uatPromoCode = `UAT6M${runId}`;
  let menuItemId1 = '';
  let menuItemId2 = '';
  let orderCancelId = '';
  let orderPaidId = '';
  let reviewId = '';

  const custPhone = `+919899${runId}`;
  const custEmail = `uat.cust.${runId}@khaanawal.test`;
  const custPass = `UatPass${runId}!`;

  const vendPhone = `+919799${runId}`;
  const vendEmail = `uat.vend.${runId}@khaanawal.test`;
  const vendPass = `UatVend${runId}!`;

  try {
    // 1. Health & Payment Status
    await runCase('GET /api/health', async () => {
      const r = await apiCall('GET', '/api/health');
      assert.equal(r.status, 200);
      assert.equal(r.json?.ok, true);
      return `service=${r.json.service}`;
    });

    await runCase('GET /api/payments/razorpay/status', async () => {
      const r = await apiCall('GET', '/api/payments/razorpay/status');
      assert.equal(r.status, 200);
      assert.equal(typeof r.json?.configured, 'boolean');
      return `configured=${r.json.configured}`;
    });

    // 2. Public Discovery, Maps & Translate
    await runCase('GET /api/khanawals/cities', async () => {
      const r = await apiCall('GET', '/api/khanawals/cities');
      assert.equal(r.status, 200);
      assert.ok(Array.isArray(r.json?.cities));
      return `${r.json.cities.length} cities`;
    });

    await runCase('GET /api/khanawals (Pune 8km)', async () => {
      const r = await apiCall('GET', '/api/khanawals?city=Pune&maxDistance=8&browseCity=1');
      assert.equal(r.status, 200);
      assert.ok(Array.isArray(r.json?.khanawals));
      if (r.json.khanawals.length > 0) sampleSlug = r.json.khanawals[0].slug;
      return `${r.json.khanawals.length} live shops`;
    });

    await runCase('GET /api/khanawals/:idOrSlug & 404 check', async () => {
      if (sampleSlug) {
        const r = await apiCall('GET', `/api/khanawals/${sampleSlug}`);
        assert.equal(r.status, 200);
        assert.equal(r.json?.khanawal?.slug, sampleSlug);
      }
      const r404 = await apiCall('GET', `/api/khanawals/nonexistent-shop-${runId}`);
      assert.equal(r404.status, 404);
      return sampleSlug ? `verified ${sampleSlug} + 404` : 'verified 404';
    });

    await runCase('GET /api/khanawals/reverse-geocode', async () => {
      const r = await apiCall('GET', '/api/khanawals/reverse-geocode?lat=18.5074&lng=73.8077');
      assert.equal(r.status, 200);
      assert.ok(r.json?.label);
      return r.json.label;
    });

    await runCase('POST /api/khanawals/route', async () => {
      const r = await apiCall('POST', '/api/khanawals/route', {
        body: { originLat: 18.5204, originLng: 73.8567, destLat: 18.5074, destLng: 73.8077, mode: 'driving' },
      });
      assert.equal(r.status, 200);
      assert.ok(typeof r.json?.distanceKm === 'number' || r.json?.fallback === true);
      return r.json?.fallback ? 'fallback=true' : `${r.json.distanceKm} km (${r.json.provider || 'route'})`;
    });

    await runCase('POST /api/translate/batch (mr)', async () => {
      const r = await apiCall('POST', '/api/translate/batch', {
        body: { targetLang: 'mr', texts: ['Pure Veg', 'Open Now'] },
      });
      assert.equal(r.status, 200);
      assert.ok(r.json?.translations && typeof r.json.translations === 'object');
      return Object.keys(r.json.translations).join(', ');
    });

    // 3. Auth & RBAC Guards
    await runCase('Auth & RBAC Unauthenticated Rejections (401/403)', async () => {
      const me = await apiCall('GET', '/api/auth/me');
      const mine = await apiCall('GET', '/api/orders/mine');
      const vend = await apiCall('GET', '/api/vendor/dashboard');
      const adm = await apiCall('GET', '/api/admin/overview');
      const admReg = await apiCall('POST', '/api/auth/register', {
        body: { role: 'ADMIN', name: 'Bad', phone: '9000000000', password: 'Password123' },
      });
      assert.equal(me.status, 401);
      assert.equal(mine.status, 401);
      assert.equal(vend.status, 401);
      assert.equal(adm.status, 401);
      assert.equal(admReg.status, 403);
      return 'all 5 guards rejected cleanly';
    });

    // 4. Customer Signup, Login, Profile & Preferences
    await runCase('POST /api/auth/register (CUSTOMER)', async () => {
      const r = await apiCall('POST', '/api/auth/register', {
        body: {
          role: 'CUSTOMER',
          name: `UAT Customer ${runId}`,
          phone: custPhone,
          email: custEmail,
          password: custPass,
          city: 'Pune',
          preferredLang: 'en',
        },
      });
      assert.equal(r.status, 201, r.json?.error || 'Expected 201');
      assert.ok(r.json?.token && r.json?.user?.id);
      customerToken = r.json.token;
      createdIds.customerId = r.json.user.id;
      if (!EXTERNAL_BASE_URL) {
        await prisma.orm.public.User.where({ id: createdIds.customerId }).update({
          phoneVerified: true,
          phoneVerifiedAt: new Date(),
        });
      }
      return `id=${createdIds.customerId}`;
    });

    await runCase('POST /api/auth/login + GET /api/auth/me + RBAC (CUSTOMER)', async () => {
      const login = await apiCall('POST', '/api/auth/login', {
        body: { identifier: custPhone, password: custPass, expectedRole: 'CUSTOMER' },
      });
      assert.equal(login.status, 200);
      assert.ok(login.json?.token);
      customerToken = login.json.token;

      const me = await apiCall('GET', '/api/auth/me', { token: customerToken });
      assert.equal(me.status, 200);
      assert.equal(me.json?.user?.id, createdIds.customerId);

      const admTry = await apiCall('GET', '/api/admin/overview', { token: customerToken });
      const vendTry = await apiCall('GET', '/api/vendor/dashboard', { token: customerToken });
      assert.equal(admTry.status, 403);
      assert.equal(vendTry.status, 403);
      return 'login + /me + 403 RBAC verified';
    });

    await runCase('PATCH /api/auth/notification-preferences', async () => {
      const r = await apiCall('PATCH', '/api/auth/notification-preferences', {
        token: customerToken,
        body: { whatsappOptIn: true, smsOptIn: false, preferredNotifyChannel: 'WHATSAPP' },
      });
      assert.equal(r.status, 200);
      assert.equal(r.json?.success, true);
      return 'updated prefs';
    });

    // 5. Admin Governance, Promo Creation & City/Ad CRUD
    if (!adminToken) {
      throw new Error('No Admin token available for Admin/Vendor UAT stages.');
    }

    await runCase('GET /api/admin/overview', async () => {
      const r = await apiCall('GET', '/api/admin/overview', { token: adminToken });
      assert.equal(r.status, 200);
      assert.ok(r.json?.pilotMeasures && Array.isArray(r.json?.khanawals));
      return `${r.json.khanawals.length} total kitchens`;
    });

    await runCase('Admin Cities CRUD (POST -> PATCH -> DELETE)', async () => {
      const cPost = await apiCall('POST', '/api/admin/cities', {
        token: adminToken,
        body: { name: `UatCity${runId}`, defaultArea: 'Central Area', lat: 18.52, lng: 73.85, isActive: false },
      });
      assert.equal(cPost.status, 201, cPost.json?.error || 'City create failed');
      createdIds.cityId = cPost.json.city.id;

      const cPatch = await apiCall('PATCH', `/api/admin/cities/${createdIds.cityId}`, {
        token: adminToken,
        body: { defaultArea: 'Updated UAT Area' },
      });
      assert.equal(cPatch.status, 200);

      const cDel = await apiCall('DELETE', `/api/admin/cities/${createdIds.cityId}`, { token: adminToken });
      assert.equal(cDel.status, 200);
      createdIds.cityId = null;
      return 'City CRUD verified';
    });

    await runCase('Admin Promo Code Create & Validate + Vendor Order', async () => {
      const pCreate = await apiCall('POST', '/api/admin/promos', {
        token: adminToken,
        body: { code: uatPromoCode, assignedToLabel: `UAT Shop ${runId}`, maxUses: 1, expiresInDays: 1 },
      });
      assert.equal(pCreate.status, 201, pCreate.json?.error || 'Promo create failed');
      const createdPromo = pCreate.json.promoCode || pCreate.json.promo;
      assert.ok(createdPromo?.id, 'Created promo ID missing');
      createdIds.promoId = createdPromo.id;

      const pList = await apiCall('GET', '/api/admin/promos', { token: adminToken });
      assert.equal(pList.status, 200);
      assert.ok((pList.json?.promoCodes || []).some((p) => p.id === createdIds.promoId));

      const pVal = await apiCall('POST', '/api/payments/promo/validate', {
        body: { promoCode: uatPromoCode, onboardingTier: 'REGISTRATION' },
      });
      assert.equal(pVal.status, 200);
      assert.equal(pVal.json?.valid, true);
      assert.equal(pVal.json?.finalAmountInr, 0);

      const vOrder = await apiCall('POST', '/api/payments/razorpay/vendor-order', {
        body: {
          flow: 'SIGNUP',
          name: `UAT Owner ${runId}`,
          phone: vendPhone,
          email: vendEmail,
          password: vendPass,
          businessName: `UAT Khaanawal ${runId}`,
          area: 'Kothrud',
          isNotHotelConfirmed: true,
          termsAccepted: true,
          promoCode: uatPromoCode,
        },
      });
      assert.equal(vOrder.status, 200);
      assert.equal(vOrder.json?.freeViaPromo, true);
      return `promo=${uatPromoCode}`;
    });

    // 6. Vendor Registration, Approval, Listing & Menu CRUD
    await runCase('POST /api/auth/register (VENDOR with promoCode)', async () => {
      const r = await apiCall('POST', '/api/auth/register', {
        body: {
          role: 'VENDOR',
          name: `UAT Owner ${runId}`,
          phone: vendPhone,
          email: vendEmail,
          password: vendPass,
          city: 'Pune',
          businessName: `UAT Khaanawal ${runId}`,
          area: 'Kothrud',
          address: 'Kothrud UAT Test Lane, Pune',
          kind: 'veg',
          isNotHotelConfirmed: true,
          termsAccepted: true,
          promoCode: uatPromoCode,
        },
      });
      assert.equal(r.status, 201, r.json?.error || 'Vendor register failed');
      assert.ok(r.json?.user?.id && r.json?.khanawal?.id);
      createdIds.vendorUserId = r.json.user.id;
      createdIds.khanawalId = r.json.khanawal.id;
      return `shopId=${createdIds.khanawalId}`;
    });

    await runCase('Admin Approve Shop -> LIVE + Vendor Login + Dashboard', async () => {
      const rev = await apiCall('POST', `/api/admin/applications/${createdIds.khanawalId}/review`, {
        token: adminToken,
        body: { decision: 'APPROVE', confirmFeeAndGoLive: true, planBillingCycle: 'PLAN_6M' },
      });
      assert.equal(rev.status, 200);
      assert.equal(rev.json?.khanawal?.status, 'LIVE');

      const login = await apiCall('POST', '/api/auth/login', {
        body: { identifier: vendPhone, password: vendPass, expectedRole: 'VENDOR' },
      });
      assert.equal(login.status, 200);
      vendorToken = login.json.token;

      const dash = await apiCall('GET', `/api/vendor/dashboard?khanawalId=${createdIds.khanawalId}`, {
        token: vendorToken,
      });
      assert.equal(dash.status, 200);
      assert.equal(dash.json?.activeKhanawal?.id, createdIds.khanawalId);
      menuItemId1 = dash.json.activeKhanawal.menuItems?.[0]?.id || '';
      assert.ok(menuItemId1, 'Default menu item missing');
      return `LIVE verified, defaultMenu=${menuItemId1}`;
    });

    await runCase('Vendor Listing, Menu CRUD, Ads CRUD & Notification Prefs', async () => {
      const patchShop = await apiCall('PATCH', `/api/vendor/listing/${createdIds.khanawalId}`, {
        token: vendorToken,
        body: { todaysSpecial: 'UAT Special Thali', description: 'Verified UAT Kitchen' },
      });
      assert.equal(patchShop.status, 200);

      const addMenu = await apiCall('POST', `/api/vendor/menu/${createdIds.khanawalId}`, {
        token: vendorToken,
        body: { name: 'UAT Pithla Bhakri', price: 110, category: 'Thali', isSpecial: false },
      });
      assert.equal(addMenu.status, 201);
      menuItemId2 = addMenu.json.menuItem.id;

      const editMenu = await apiCall('PATCH', `/api/vendor/menu/${menuItemId2}`, {
        token: vendorToken,
        body: { price: 125, isAvailable: true },
      });
      assert.equal(editMenu.status, 200);
      assert.equal(editMenu.json.menuItem.price, 125);

      const delMenu = await apiCall('DELETE', `/api/vendor/menu/${menuItemId2}`, { token: vendorToken });
      assert.equal(delMenu.status, 200);

      const pref = await apiCall('PATCH', `/api/vendor/notification-preferences/${createdIds.khanawalId}`, {
        token: vendorToken,
        body: { notifyOnNewOrder: true, notifyOnPayment: true, notifyChannel: 'WHATSAPP' },
      });
      assert.equal(pref.status, 200);

      const adAdd = await apiCall('POST', `/api/vendor/ads/${createdIds.khanawalId}`, {
        token: vendorToken,
        body: { headline: `UAT Ad ${runId}`, subtext: 'Temporary UAT banner' },
      });
      assert.equal(adAdd.status, 201);
      createdIds.adId = adAdd.json.ad.id;

      const adPatch = await apiCall('PATCH', `/api/vendor/ads/${createdIds.adId}`, {
        token: vendorToken,
        body: { isActive: false },
      });
      assert.equal(adPatch.status, 200);

      const adDel = await apiCall('DELETE', `/api/vendor/ads/${createdIds.adId}`, { token: vendorToken });
      assert.equal(adDel.status, 200);
      createdIds.adId = null;

      return 'listing + menu + prefs + ad CRUD verified';
    });

    // 7. Customer Order Cancel & Full Order-to-Served + Review Lifecycle
    await runCase('Order Cancel Flow (POST -> GET /mine -> GET /:id -> POST /cancel)', async () => {
      const createOrd = await apiCall('POST', '/api/orders', {
        token: customerToken,
        body: {
          khanawalId: createdIds.khanawalId,
          arrivalWindow: '1:00 PM – 1:30 PM',
          customizationNote: 'UAT Cancel Test',
          items: [{ menuItemId: menuItemId1, quantity: 1 }],
        },
      });
      assert.equal(createOrd.status, 201, createOrd.json?.error || 'Order create failed');
      orderCancelId = createOrd.json.order.id;
      createdIds.orderIds.push(orderCancelId);

      const mine = await apiCall('GET', '/api/orders/mine', { token: customerToken });
      assert.equal(mine.status, 200);
      assert.ok(mine.json.orders.some((o) => o.id === orderCancelId));

      const detail = await apiCall('GET', `/api/orders/${orderCancelId}`, { token: customerToken });
      assert.equal(detail.status, 200);

      const cancel = await apiCall('POST', `/api/orders/${orderCancelId}/cancel`, {
        token: customerToken,
        body: { reason: 'UAT automated cancellation check' },
      });
      assert.equal(cancel.status, 200);
      assert.equal(cancel.json.order.status, 'CANCELLED');
      return `orderCode=${createOrd.json.order.orderCode}`;
    });

    await runCase('Full Order Lifecycle (CREATE -> ACCEPT -> PAY -> PREPARING -> READY -> SERVED)', async () => {
      const createOrd = await apiCall('POST', '/api/orders', {
        token: customerToken,
        body: {
          khanawalId: createdIds.khanawalId,
          arrivalWindow: '1:30 PM – 2:00 PM',
          customizationNote: 'UAT Full Lifecycle',
          items: [{ menuItemId: menuItemId1, quantity: 2 }],
        },
      });
      assert.equal(createOrd.status, 201, createOrd.json?.error || 'Order create failed');
      orderPaidId = createOrd.json.order.id;
      createdIds.orderIds.push(orderPaidId);

      const accept = await apiCall('POST', `/api/vendor/orders/${orderPaidId}/decision`, {
        token: vendorToken,
        body: { decision: 'ACCEPT' },
      });
      assert.equal(accept.status, 200);
      assert.equal(accept.json.order.status, 'ACCEPTED');

      const pay = await apiCall('POST', `/api/orders/${orderPaidId}/pay`, {
        token: customerToken,
        body: {},
      });
      assert.equal(pay.status, 200);
      assert.equal(pay.json.order.status, 'PAID');
      assert.equal(pay.json.order.paymentStatus, 'PAID');

      for (const stage of ['PREPARING', 'READY', 'SERVED']) {
        const stRes = await apiCall('POST', `/api/vendor/orders/${orderPaidId}/stage`, {
          token: vendorToken,
          body: { stage },
        });
        assert.equal(stRes.status, 200);
        assert.equal(stRes.json.order.status, stage);
      }
      return `orderCode=${createOrd.json.order.orderCode} served`;
    });

    await runCase('Reviews Lifecycle (POST /reviews -> Admin PATCH -> Vendor DELETE)', async () => {
      const revPost = await apiCall('POST', '/api/reviews', {
        token: customerToken,
        body: {
          khanawalId: createdIds.khanawalId,
          orderId: orderPaidId,
          emojiSentiment: 'VERY_GOOD',
          rating: 5,
          comment: `UAT verified meal review ${runId}`,
          tags: ['Homely Taste'],
        },
      });
      assert.equal(revPost.status, 201);
      reviewId = revPost.json.review.id;
      createdIds.reviewIds.push(reviewId);

      const mod = await apiCall('PATCH', `/api/admin/reviews/${reviewId}`, {
        token: adminToken,
        body: { moderationStatus: 'APPROVED' },
      });
      assert.equal(mod.status, 200);

      const del = await apiCall('DELETE', `/api/vendor/reviews/${reviewId}`, { token: vendorToken });
      assert.equal(del.status, 200);
      createdIds.reviewIds = [];
      return `reviewId=${reviewId}`;
    });

    await runCase('GET /api/notifications/admin', async () => {
      const r = await apiCall('GET', '/api/notifications/admin', { token: adminToken });
      assert.equal(r.status, 200);
      assert.ok(r.json?.metrics && Array.isArray(r.json?.configs));
      return `ordersTotal=${r.json.metrics.ordersTotal}`;
    });
  } finally {
    console.log('\n[UAT] Cleaning up temporary UAT test records...');
    try {
      if (adminToken && createdIds.cityId) {
        await apiCall('DELETE', `/api/admin/cities/${createdIds.cityId}`, { token: adminToken });
      }
      if (adminToken && createdIds.adId) {
        await apiCall('DELETE', `/api/admin/ads/${createdIds.adId}`, { token: adminToken });
      }
      if (adminToken && createdIds.khanawalId) {
        await apiCall('DELETE', `/api/admin/khanawals/${createdIds.khanawalId}?deleteOwner=true`, {
          token: adminToken,
        });
      }
      if (adminToken && createdIds.promoId) {
        await apiCall('DELETE', `/api/admin/promos/${createdIds.promoId}`, { token: adminToken });
      }
      if (!EXTERNAL_BASE_URL && createdIds.customerId) {
        const safeExec = async (fn) => {
          try {
            await fn();
          } catch {}
        };
        for (const oid of createdIds.orderIds) {
          await safeExec(() => prisma.orm.public.NotificationJob.where({ orderId: oid }).deleteAll());
          await safeExec(() => prisma.orm.public.Review.where({ orderId: oid }).deleteAll());
          await safeExec(() => prisma.orm.public.OrderItem.where({ orderId: oid }).deleteAll());
          await safeExec(() => prisma.orm.public.Order.where({ id: oid }).deleteAll());
        }
        await safeExec(() => prisma.orm.public.Review.where({ customerId: createdIds.customerId }).deleteAll());
        await safeExec(() => prisma.orm.public.User.where({ id: createdIds.customerId }).deleteAll());
        await safeExec(() => prisma.orm.public.AuditLog.where({ actorId: createdIds.customerId }).deleteAll());
        if (createdIds.vendorUserId) {
          await safeExec(() => prisma.orm.public.AuditLog.where({ actorId: createdIds.vendorUserId }).deleteAll());
        }
      }
    } catch (cleanupErr) {
      console.warn('[UAT] Cleanup warning:', cleanupErr?.message || cleanupErr);
    }

    if (serverChild?.pid) {
      if (process.platform === 'win32') {
        spawn('taskkill', ['/PID', String(serverChild.pid), '/T', '/F'], { stdio: 'ignore' });
      } else {
        serverChild.kill('SIGKILL');
      }
    }
  }

  const passed = results.filter((r) => r.status === 'PASS').length;
  const failed = results.filter((r) => r.status === 'FAIL').length;
  console.log(`\n[UAT SUMMARY] ${passed}/${results.length} PASSED, ${failed} FAILED`);
  if (failed > 0) {
    process.exitCode = 1;
  }
}

main()
  .then(() => process.exit(process.exitCode || 0))
  .catch((err) => {
    console.error('[UAT FATAL]', err);
    process.exit(1);
  });
