const express = require('express');
const prisma = require('../lib/prisma');
const { requireRole, logAudit } = require('../middleware/auth');
const { decryptField, decryptKhanawalFields } = require('../lib/crypto');
const { CITY_CENTERS, resolveLocalityCoords } = require('../lib/geo');
const { buildSlideTranslations } = require('../lib/translate');

const {
  SIX_MONTH_DAYS,
  TIER_FEE,
  resolveVendorPlan,
} = require('../lib/razorpay');

const router = express.Router();
router.use(requireRole('ADMIN'));

// GET /api/admin/overview -> Pilot measures, applications, live kitchens, reviews, audit logs, cities
router.get('/overview', async (_req, res) => {
  try {
    const [khanawalsRaw, orders, reviews, auditLogs, ads, cities] = await Promise.all([
      prisma.orm.public.Khanawal
        .include('menuItems')
        .include('orders', (o) => o.count())
        .include('reviews', (r) => r.count())
        .orderBy((k) => k.createdAt.desc())
        .all(),
      prisma.orm.public.Order
        .include('khanawal', (k) => k.select('name', 'city'))
        .include('customer', (c) => c.select('phone', 'name'))
        .orderBy((o) => o.createdAt.desc())
        .limit(30)
        .all(),
      prisma.orm.public.Review
        .include('khanawal', (k) => k.select('id', 'name', 'area', 'status'))
        .orderBy((r) => r.createdAt.desc())
        .all(),
      prisma.orm.public.AuditLog
        .orderBy((a) => a.createdAt.desc())
        .limit(40)
        .all(),
      prisma.orm.public.AdCampaign
        .include('khanawal', (k) => k.select('id', 'slug', 'name', 'city', 'coverImage', 'typeLabel'))
        .orderBy((a) => a.sortOrder.asc())
        .all(),
      prisma.orm.public.City
        .orderBy((c) => c.sortOrder.asc())
        .all(),
    ]);

    ads.sort(
      (a, b) =>
        (a.sortOrder ?? 0) - (b.sortOrder ?? 0) ||
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
    cities.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.name.localeCompare(b.name));

    // Keep the response shape the API always had: relation counts under `_count`, with PII decrypted and KYC IDs masked.
    const khanawals = khanawalsRaw.map(({ orders: orderCount, reviews: reviewCount, ...khanawal }) => ({
      ...decryptKhanawalFields(khanawal, { includeKyc: true, maskSensitiveIds: true }),
      _count: { orders: orderCount, reviews: reviewCount },
    }));
    const decryptedOrders = orders.map((o) => ({
      ...o,
      ...(o.customer ? { customer: { ...o.customer, phone: decryptField(o.customer.phone) } } : {}),
    }));

    const liveVendors = khanawals.filter((k) => k.status === 'LIVE').length;
    const pendingApps = khanawals.filter((k) => k.status === 'PENDING_REVIEW').length;
    const paidOrders = orders.filter((o) => o.paymentStatus === 'PAID').length;
    const servedOrders = orders.filter((o) => o.status === 'SERVED').length;
    const avgRating =
      khanawals.length > 0
        ? Math.round((khanawals.reduce((s, k) => s + k.rating, 0) / khanawals.length) * 10) / 10
        : 4.8;
    const totalVendorFeesReceived = khanawals
      .filter((k) => k.feeStatus === 'PAID_CONFIRMED')
      .reduce((sum, k) => sum + (Number(k.feeAmount) || 0), 0);
    const totalVendorFeesPending = khanawals
      .filter((k) => (k.feeStatus === 'UNPAID' || k.status === 'APPROVED_FEE_PENDING') && k.status !== 'NOT_APPROVED')
      .reduce((sum, k) => sum + (Number(k.feeAmount) || 0), 0);

    res.json({
      pilotMeasures: {
        applicationsReviewed: khanawals.length,
        pendingApplications: pendingApps,
        vendorsLive: liveVendors,
        totalOrders: orders.length,
        paidOrders,
        servedOrders,
        avgRating,
        totalVendorFeesReceived,
        totalVendorFeesPending,
      },
      khanawals,
      orders: decryptedOrders,
      reviews,
      auditLogs,
      ads,
      cities,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/admin/applications/:id/review -> Approve or Reject with reason & recommendations
router.post('/applications/:id/review', async (req, res) => {
  try {
    const {
      decision,
      rejectionReason = '',
      recommendations = '',
      confirmFeeAndGoLive = false,
      planBillingCycle = 'FIRST_6M',
    } = req.body; // APPROVE | REJECT
    if (!['APPROVE', 'REJECT'].includes(decision)) {
      return res.status(400).json({ error: 'Decision must be APPROVE or REJECT.' });
    }

    const existing = await prisma.orm.public.Khanawal.where({ id: req.params.id }).first();
    if (!existing) {
      return res.status(404).json({ error: 'Application not found.' });
    }

    const normalizedCycle =
      planBillingCycle === 'SECOND_6M'
        ? 'SECOND_6M'
        : existing.planBillingCycle === 'SECOND_6M'
        ? 'SECOND_6M'
        : 'FIRST_6M';
    const markPaid = Boolean(confirmFeeAndGoLive) || existing.feeStatus === 'PAID_CONFIRMED';
    const nextStatus =
      decision === 'APPROVE'
        ? markPaid
          ? 'LIVE'
          : 'APPROVED_FEE_PENDING'
        : 'NOT_APPROVED';

    const updateData = {
      status: nextStatus,
      rejectionReason: decision === 'REJECT' ? rejectionReason : null,
      recommendations: recommendations || existing.recommendations || null,
      ...(decision === 'APPROVE' && confirmFeeAndGoLive
        ? {
            feeStatus: 'PAID_CONFIRMED',
            onboardingTier: normalizedCycle,
            planBillingCycle: normalizedCycle,
            feeAmount: TIER_FEE[normalizedCycle],
          }
        : {}),
    };
    if (decision === 'APPROVE' && markPaid && !existing.renewalDate) {
      updateData.planBillingCycle = existing.planBillingCycle || normalizedCycle;
      updateData.renewalDate = new Date(Date.now() + SIX_MONTH_DAYS * 24 * 60 * 60 * 1000);
    }

    const updated = await prisma.orm.public.Khanawal
      .where({ id: req.params.id })
      .update(updateData);

    await logAudit({
      actorRole: 'ADMIN',
      action: `APPLICATION_${decision}`,
      entityType: 'KHANAWAL',
      entityId: updated.id,
      details: { name: updated.name, rejectionReason, recommendations },
    });

    res.json({ khanawal: decryptKhanawalFields(updated, { includeKyc: true, maskSensitiveIds: true }) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/admin/khanawals/:id/confirm-fee -> Confirm 6-month plan fee & set 6-month renewal -> LIVE
router.post('/khanawals/:id/confirm-fee', async (req, res) => {
  try {
    const existing = await prisma.orm.public.Khanawal.where({ id: req.params.id }).first();
    if (!existing) {
      return res.status(404).json({ error: 'Khanaval not found.' });
    }
    const { planBillingCycle } = req.body || {};
    const { plan, amountInr, days } = resolveVendorPlan({
      requestedPlan: planBillingCycle,
      existingShop: existing,
    });
    const finalPlan =
      planBillingCycle === 'FIRST_6M'
        ? 'FIRST_6M'
        : planBillingCycle === 'SECOND_6M'
        ? 'SECOND_6M'
        : plan;
    const finalFee = TIER_FEE[finalPlan] ?? amountInr;
    const baseMs =
      existing.renewalDate && new Date(existing.renewalDate).getTime() > Date.now()
        ? new Date(existing.renewalDate).getTime()
        : Date.now();
    const renewalDate = new Date(baseMs + days * 24 * 60 * 60 * 1000);

    const updated = await prisma.orm.public.Khanawal
      .where({ id: req.params.id })
      .update({
        feeStatus: 'PAID_CONFIRMED',
        status: 'LIVE',
        onboardingTier: finalPlan,
        planBillingCycle: finalPlan,
        feeAmount: finalFee,
        renewalDate,
      });

    await logAudit({
      actorRole: 'ADMIN',
      action: 'FEE_CONFIRMED_LISTING_LIVE',
      entityType: 'KHANAWAL',
      entityId: updated.id,
      details: { planBillingCycle: finalPlan, feeAmount: finalFee, renewalDate },
    });

    res.json({ khanawal: decryptKhanawalFields(updated, { includeKyc: true, maskSensitiveIds: true }) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/admin/khanawals/:id/status -> Close/suspend or reactivate based on review & tag recommendations
router.post('/khanawals/:id/status', async (req, res) => {
  try {
    const { status, reason = '', tags = [] } = req.body; // LIVE | SUSPENDED
    const updated = await prisma.orm.public.Khanawal
      .where({ id: req.params.id })
      .update({
        status,
        ...(reason ? { recommendations: reason } : {}),
        ...(Array.isArray(tags) && tags.length > 0 ? { adminTagsJson: JSON.stringify(tags) } : {}),
      });

    await logAudit({
      actorRole: 'ADMIN',
      action: `KHANAWAL_STATUS_${status}`,
      entityType: 'KHANAWAL',
      entityId: updated.id,
      details: { reason, tags },
    });

    res.json({ khanawal: decryptKhanawalFields(updated, { includeKyc: true, maskSensitiveIds: true }) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

async function recalculateKhanawalRating(khanawalId) {
  const approvedReviews = await prisma.orm.public.Review
    .select('rating')
    .where({ khanawalId, moderationStatus: 'APPROVED' })
    .all();
  const reviewCount = approvedReviews.length;
  const rating =
    reviewCount > 0
      ? Math.round((approvedReviews.reduce((sum, r) => sum + r.rating, 0) / reviewCount) * 10) / 10
      : 4.8;
  await prisma.orm.public.Khanawal.where({ id: khanawalId }).update({ rating, reviewCount });
  return { rating, reviewCount };
}

// PATCH /api/admin/reviews/:id -> Moderate review (APPROVED | FLAGGED | HIDDEN)
router.patch('/reviews/:id', async (req, res) => {
  try {
    const { moderationStatus } = req.body;
    const review = await prisma.orm.public.Review
      .where({ id: req.params.id })
      .update({ moderationStatus });

    await recalculateKhanawalRating(review.khanawalId);

    await logAudit({
      actorRole: 'ADMIN',
      action: `REVIEW_${moderationStatus}`,
      entityType: 'REVIEW',
      entityId: review.id,
      details: { khanawalId: review.khanawalId },
    });

    res.json({ review });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/admin/reviews/:id -> Permanently delete customer review and recalculate rating
router.delete('/reviews/:id', async (req, res) => {
  try {
    const existing = await prisma.orm.public.Review.first({ id: req.params.id });
    if (!existing) return res.status(404).json({ error: 'Review not found.' });

    await prisma.orm.public.Review.where({ id: existing.id }).delete();
    const summary = await recalculateKhanawalRating(existing.khanawalId);

    await logAudit({
      actorRole: 'ADMIN',
      action: 'REVIEW_DELETED',
      entityType: 'REVIEW',
      entityId: existing.id,
      details: { khanawalId: existing.khanawalId, authorName: existing.authorName },
    });

    res.json({ success: true, ...summary });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/admin/cities -> Add a new Popular City
router.post('/cities', async (req, res) => {
  try {
    const name = String(req.body?.name || '').trim();
    if (!name) {
      return res.status(400).json({ error: 'City name is required.' });
    }

    const existing = await prisma.orm.public.City.all();
    const dup = existing.find((c) => c.name.toLowerCase() === name.toLowerCase());
    if (dup) {
      return res.status(409).json({ error: `City "${dup.name}" already exists.` });
    }

    const defaultArea = String(req.body?.defaultArea || '').trim() || `Central ${name}`;
    let lat = req.body?.lat !== undefined && req.body?.lat !== '' ? Number(req.body.lat) : NaN;
    let lng = req.body?.lng !== undefined && req.body?.lng !== '' ? Number(req.body.lng) : NaN;

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      const geo = await resolveLocalityCoords(name, name);
      if (geo) {
        lat = geo.lat;
        lng = geo.lng;
      } else if (CITY_CENTERS[name]) {
        lat = CITY_CENTERS[name].lat;
        lng = CITY_CENTERS[name].lng;
      } else {
        lat = 18.5074;
        lng = 73.8077;
      }
    }

    const nextOrder =
      req.body?.sortOrder !== undefined && req.body?.sortOrder !== ''
        ? Number(req.body.sortOrder)
        : existing.reduce((max, c) => Math.max(max, c.sortOrder || 0), 0) + 1;

    const city = await prisma.orm.public.City.create({
      name,
      defaultArea,
      lat,
      lng,
      sortOrder: Number.isFinite(nextOrder) ? nextOrder : existing.length + 1,
      isActive: req.body?.isActive !== undefined ? Boolean(req.body.isActive) : true,
    });

    await logAudit({
      actorRole: 'ADMIN',
      action: 'CITY_ADDED',
      entityType: 'CITY',
      entityId: city.id,
      details: { name: city.name, defaultArea: city.defaultArea, lat: city.lat, lng: city.lng },
    });

    res.status(201).json({ city });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/admin/cities/:id -> Edit city name, default area, coordinates, sort order or visibility
router.patch('/cities/:id', async (req, res) => {
  try {
    const existing = await prisma.orm.public.City.where({ id: req.params.id }).first();
    if (!existing) {
      return res.status(404).json({ error: 'City not found.' });
    }

    const patch = {};
    if (req.body?.name !== undefined) {
      const trimmed = String(req.body.name).trim();
      if (!trimmed) {
        return res.status(400).json({ error: 'City name cannot be empty.' });
      }
      const allCities = await prisma.orm.public.City.all();
      const dup = allCities.find(
        (c) => c.id !== existing.id && c.name.toLowerCase() === trimmed.toLowerCase()
      );
      if (dup) {
        return res.status(409).json({ error: `City "${dup.name}" already exists.` });
      }
      patch.name = trimmed;
    }
    if (req.body?.defaultArea !== undefined) {
      patch.defaultArea = String(req.body.defaultArea).trim();
    }
    if (req.body?.lat !== undefined && req.body?.lat !== '' && Number.isFinite(Number(req.body.lat))) {
      patch.lat = Number(req.body.lat);
    }
    if (req.body?.lng !== undefined && req.body?.lng !== '' && Number.isFinite(Number(req.body.lng))) {
      patch.lng = Number(req.body.lng);
    }
    if (
      req.body?.sortOrder !== undefined &&
      req.body?.sortOrder !== '' &&
      Number.isFinite(Number(req.body.sortOrder))
    ) {
      patch.sortOrder = Number(req.body.sortOrder);
    }
    if (req.body?.isActive !== undefined) {
      patch.isActive = Boolean(req.body.isActive);
    }

    // Re-geocode automatically if Admin renamed city without supplying manual coordinates
    if (
      patch.name &&
      patch.name !== existing.name &&
      patch.lat === undefined &&
      patch.lng === undefined
    ) {
      const geo = await resolveLocalityCoords(patch.name, patch.name);
      if (geo) {
        patch.lat = geo.lat;
        patch.lng = geo.lng;
      }
    }

    const updated = await prisma.orm.public.City.where({ id: existing.id }).update(patch);

    if (patch.name && patch.name !== existing.name) {
      await prisma.orm.public.Khanawal.where({ city: existing.name }).updateAll({ city: patch.name });
      await prisma.orm.public.AdCampaign.where({ city: existing.name }).updateAll({ city: patch.name });
    }

    await logAudit({
      actorRole: 'ADMIN',
      action: 'CITY_UPDATED',
      entityType: 'CITY',
      entityId: updated.id,
      details: { previousName: existing.name, ...patch },
    });

    res.json({ city: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/admin/cities/:id -> Remove a city from Popular Cities
router.delete('/cities/:id', async (req, res) => {
  try {
    const existing = await prisma.orm.public.City.where({ id: req.params.id }).first();
    if (!existing) {
      return res.status(404).json({ error: 'City not found.' });
    }

    await prisma.orm.public.City.where({ id: existing.id }).deleteAll();

    await logAudit({
      actorRole: 'ADMIN',
      action: 'CITY_DELETED',
      entityType: 'CITY',
      entityId: existing.id,
      details: { name: existing.name },
    });

    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/admin/ads -> Create a new carousel slide
router.post('/ads', async (req, res) => {
  try {
    const headline = String(req.body?.headline || '').trim();
    if (!headline) {
      return res.status(400).json({ error: 'Slide Headline (Line 1) is required.' });
    }

    const existing = await prisma.orm.public.AdCampaign.all();
    const nextOrder =
      req.body?.sortOrder !== undefined && req.body?.sortOrder !== '' && Number.isFinite(Number(req.body.sortOrder))
        ? Number(req.body.sortOrder)
        : existing.reduce((max, a) => Math.max(max, a.sortOrder || 0), 0) + 1;

    const rawKhanawalId = req.body?.khanawalId ? String(req.body.khanawalId).trim() : '';
    const ctaType = req.body?.ctaType === 'ENROLL' || !rawKhanawalId ? (req.body?.ctaType || 'ENROLL') : 'KHANAWAL';
    const badge = String(req.body?.badge || 'Featured Kitchen').trim();
    const line2 = String(req.body?.line2 || '').trim();
    const subtext = String(req.body?.subtext || '').trim();
    const ctaLabel = String(req.body?.ctaLabel || (ctaType === 'ENROLL' ? 'List your Khanaval' : 'Visit Khanaval')).trim();

    const translationsJson = await buildSlideTranslations(
      { badge, headline, line2, subtext, ctaLabel },
      req.body?.translations || {}
    );

    const ad = await prisma.orm.public.AdCampaign.create({
      khanawalId: rawKhanawalId || null,
      planType: String(req.body?.planType || 'FEATURED_DISH').trim(),
      badge,
      headline,
      line2,
      subtext,
      imageUrl: String(req.body?.imageUrl || '/images/carousel-veg-thali.jpg').trim() || '/images/carousel-veg-thali.jpg',
      isCutout: Boolean(req.body?.isCutout),
      ctaLabel,
      ctaType,
      mealType: ['all', 'veg', 'nonveg'].includes(req.body?.mealType) ? req.body.mealType : 'all',
      city: String(req.body?.city || 'All').trim() || 'All',
      sortOrder: nextOrder,
      isActive: req.body?.isActive !== undefined ? Boolean(req.body.isActive) : true,
      translationsJson,
    });

    await logAudit({
      actorRole: 'ADMIN',
      action: 'CAROUSEL_SLIDE_CREATED',
      entityType: 'AD_CAMPAIGN',
      entityId: ad.id,
      details: { headline: ad.headline, city: ad.city },
    });

    res.status(201).json({ ad });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/admin/ads/:id -> Update an existing carousel slide
router.patch('/ads/:id', async (req, res) => {
  try {
    const existing = await prisma.orm.public.AdCampaign.where({ id: req.params.id }).first();
    if (!existing) {
      return res.status(404).json({ error: 'Carousel slide not found.' });
    }

    const patch = {};
    if (req.body?.khanawalId !== undefined) {
      const kId = req.body.khanawalId ? String(req.body.khanawalId).trim() : '';
      patch.khanawalId = kId || null;
    }
    if (req.body?.planType !== undefined) patch.planType = String(req.body.planType).trim();
    if (req.body?.badge !== undefined) patch.badge = String(req.body.badge).trim();
    if (req.body?.headline !== undefined) {
      const h = String(req.body.headline).trim();
      if (!h) return res.status(400).json({ error: 'Slide Headline (Line 1) cannot be empty.' });
      patch.headline = h;
    }
    if (req.body?.line2 !== undefined) patch.line2 = String(req.body.line2).trim();
    if (req.body?.subtext !== undefined) patch.subtext = String(req.body.subtext).trim();
    if (req.body?.imageUrl !== undefined) {
      patch.imageUrl = String(req.body.imageUrl).trim() || '/images/carousel-veg-thali.jpg';
    }
    if (req.body?.isCutout !== undefined) patch.isCutout = Boolean(req.body.isCutout);
    if (req.body?.ctaLabel !== undefined) patch.ctaLabel = String(req.body.ctaLabel).trim();
    if (req.body?.ctaType !== undefined) patch.ctaType = String(req.body.ctaType).trim();
    if (req.body?.mealType !== undefined && ['all', 'veg', 'nonveg'].includes(req.body.mealType)) {
      patch.mealType = req.body.mealType;
    }
    if (req.body?.city !== undefined) patch.city = String(req.body.city).trim() || 'All';
    if (
      req.body?.sortOrder !== undefined &&
      req.body?.sortOrder !== '' &&
      Number.isFinite(Number(req.body.sortOrder))
    ) {
      patch.sortOrder = Number(req.body.sortOrder);
    }
    if (req.body?.isActive !== undefined) patch.isActive = Boolean(req.body.isActive);

    const textKeys = ['badge', 'headline', 'line2', 'subtext', 'ctaLabel'];
    const textChanged = textKeys.some((k) => patch[k] !== undefined && patch[k] !== existing[k]);
    if (textChanged || req.body?.translations !== undefined) {
      let existingTr = {};
      try {
        existingTr = JSON.parse(existing.translationsJson || '{}');
      } catch {
        existingTr = {};
      }
      const incomingTr = req.body?.translations || {};
      const manual = { mr: {}, hi: {} };
      for (const lc of ['mr', 'hi']) {
        for (const k of textKeys) {
          if (incomingTr[lc]?.[k] !== undefined) {
            manual[lc][k] = incomingTr[lc][k];
          } else if (patch[k] !== undefined && patch[k] !== existing[k]) {
            // Force fresh auto-translation for modified English text when custom translation not supplied
            manual[lc][k] = '';
          } else if (existingTr[lc]?.[k]) {
            manual[lc][k] = existingTr[lc][k];
          }
        }
      }
      const nextSource = {
        badge: patch.badge ?? existing.badge,
        headline: patch.headline ?? existing.headline,
        line2: patch.line2 ?? existing.line2,
        subtext: patch.subtext ?? existing.subtext,
        ctaLabel: patch.ctaLabel ?? existing.ctaLabel,
      };
      patch.translationsJson = await buildSlideTranslations(nextSource, manual);
    }

    const updated = await prisma.orm.public.AdCampaign.where({ id: existing.id }).update(patch);

    await logAudit({
      actorRole: 'ADMIN',
      action: 'CAROUSEL_SLIDE_UPDATED',
      entityType: 'AD_CAMPAIGN',
      entityId: updated.id,
      details: patch,
    });

    res.json({ ad: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/admin/ads/:id -> Delete a carousel slide
router.delete('/ads/:id', async (req, res) => {
  try {
    const existing = await prisma.orm.public.AdCampaign.where({ id: req.params.id }).first();
    if (!existing) {
      return res.status(404).json({ error: 'Carousel slide not found.' });
    }

    await prisma.orm.public.AdCampaign.where({ id: existing.id }).deleteAll();

    await logAudit({
      actorRole: 'ADMIN',
      action: 'CAROUSEL_SLIDE_DELETED',
      entityType: 'AD_CAMPAIGN',
      entityId: existing.id,
      details: { headline: existing.headline },
    });

    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
