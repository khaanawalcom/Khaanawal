const express = require('express');
const prisma = require('../lib/prisma');
const { optionalAuth, logAudit } = require('../middleware/auth');

const router = express.Router();

// POST /api/reviews -> Submit Emoji feedback (BAD | GOOD | VERY_GOOD), rating, tags, optional review video URL
router.post('/', optionalAuth, async (req, res) => {
  try {
    const {
      khanawalId,
      orderId = null,
      authorName = 'Verified Diner',
      emojiSentiment = 'VERY_GOOD',
      rating = 5,
      comment,
      tags = [],
      videoUrl = '',
    } = req.body;

    if (!khanawalId || !comment) {
      return res.status(400).json({ error: 'Khanaval ID and comment are required.' });
    }

    const sentimentMap = { BAD: 2, GOOD: 4, VERY_GOOD: 5 };
    const finalRating = parseInt(rating, 10) || sentimentMap[emojiSentiment] || 5;

    const review = await prisma.orm.public.Review.create({
      khanawalId,
      customerId: req.user?.id || null,
      orderId: orderId || null,
      authorName: req.user?.name || authorName,
      emojiSentiment,
      rating: Math.min(5, Math.max(1, finalRating)),
      comment: String(comment).trim(),
      tagsJson: JSON.stringify(Array.isArray(tags) ? tags : []),
      videoUrl: videoUrl ? String(videoUrl).trim() : null,
      isVerifiedDineIn: Boolean(orderId || req.user),
      moderationStatus: 'APPROVED',
    });

    // Recalculate Khanawal average rating
    const approvedReviews = await prisma.orm.public.Review
      .select('rating')
      .where({ khanawalId, moderationStatus: 'APPROVED' })
      .all();
    if (approvedReviews.length > 0) {
      const avg =
        approvedReviews.reduce((sum, r) => sum + r.rating, 0) / approvedReviews.length;
      await prisma.orm.public.Khanawal.where({ id: khanawalId }).update({
        rating: Math.round(avg * 10) / 10,
        reviewCount: approvedReviews.length,
      });
    }

    await logAudit({
      actorId: req.user?.id || null,
      actorRole: req.user?.role || 'CUSTOMER',
      action: 'REVIEW_SUBMITTED',
      entityType: 'REVIEW',
      entityId: review.id,
      details: { khanawalId, emojiSentiment, hasVideo: Boolean(videoUrl) },
    });

    res.status(201).json({ review });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
