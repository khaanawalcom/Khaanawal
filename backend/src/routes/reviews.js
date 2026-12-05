const express = require('express');
const prisma = require('../lib/prisma');
const { optionalAuth, logAudit } = require('../middleware/auth');

const router = express.Router();

// POST /api/reviews -> Submit 1-to-5 star honest review + emoji sentiment, tags, optional review video URL
router.post('/', optionalAuth, async (req, res) => {
  try {
    const {
      khanawalId,
      orderId = null,
      authorName = '',
      emojiSentiment,
      rating,
      comment,
      tags = [],
      videoUrl = '',
    } = req.body;

    if (!khanawalId || !String(comment || '').trim()) {
      return res.status(400).json({ error: 'Khanaval ID and honest review comment are required.' });
    }

    const sentimentMap = { BAD: 2, GOOD: 4, VERY_GOOD: 5 };
    const parsedRating = Number(rating);
    const finalRating =
      Number.isFinite(parsedRating) && parsedRating >= 1 && parsedRating <= 5
        ? Math.round(parsedRating)
        : sentimentMap[emojiSentiment] || 5;

    const validSentiments = ['BAD', 'GOOD', 'VERY_GOOD'];
    const finalSentiment = validSentiments.includes(emojiSentiment)
      ? emojiSentiment
      : finalRating >= 5
      ? 'VERY_GOOD'
      : finalRating >= 3
      ? 'GOOD'
      : 'BAD';

    const cleanAuthor =
      req.user?.name?.trim() || String(authorName || '').trim() || 'Guest Diner';

    const review = await prisma.orm.public.Review.create({
      khanawalId,
      customerId: req.user?.id || null,
      orderId: orderId || null,
      authorName: cleanAuthor,
      emojiSentiment: finalSentiment,
      rating: finalRating,
      comment: String(comment).trim(),
      tagsJson: JSON.stringify(Array.isArray(tags) ? tags : []),
      videoUrl: videoUrl ? String(videoUrl).trim() : null,
      isVerifiedDineIn: Boolean(orderId || req.user),
      moderationStatus: 'APPROVED',
    });

    // Recalculate accurate Khanaval average rating & reviewCount from approved reviews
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
      details: { khanawalId, rating: finalRating, emojiSentiment: finalSentiment, hasVideo: Boolean(videoUrl) },
    });

    res.status(201).json({ review });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
