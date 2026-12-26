const express = require('express');
const prisma = require('../lib/prisma');
const { requireRole, findUserByIdentifier, logAudit } = require('../middleware/auth');
const { getTwilioConfig, validateTwilioWebhookSignature, isTwilioVerifyConfigured, isTwilioWhatsappMessagingConfigured, isTwilioSmsMessagingConfigured } = require('../lib/twilio');
const { maskPhone, tryNormalizeE164 } = require('../lib/phone');
const {
  ensureDefaultNotificationConfigs,
  enqueueNotificationJob,
  processPendingNotificationJobs,
} = require('../lib/notificationQueue');

const router = express.Router();

function resolveWebhookUrls(req) {
  const cfg = getTwilioConfig();
  const candidates = [];
  if (cfg.webhookBaseUrl) {
    candidates.push(`${cfg.webhookBaseUrl}${req.originalUrl}`);
  }
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim();
  const host = String(req.headers['x-forwarded-host'] || req.get('host') || '').split(',')[0].trim();
  if (host) {
    candidates.push(`${proto}://${host}${req.originalUrl}`);
  }
  return candidates;
}

// POST /api/notifications/status -> Twilio Delivery Status & Opt-Out Webhook (signature verified)
router.post('/status', async (req, res) => {
  try {
    const signature = String(req.headers['x-twilio-signature'] || '').trim();
    const params = req.body && typeof req.body === 'object' ? req.body : {};
    const urls = resolveWebhookUrls(req);

    const isValid = urls.some((url) =>
      validateTwilioWebhookSignature({ signature, url, params })
    );
    if (!isValid) {
      return res.status(403).json({ error: 'Invalid Twilio webhook signature.' });
    }

    const messageSid = String(params.MessageSid || params.SmsSid || '').trim();
    const rawStatus = String(params.MessageStatus || params.SmsStatus || '').trim().toLowerCase();
    const errorCode = params.ErrorCode ? String(params.ErrorCode).trim() : null;
    const errorMessage = params.ErrorMessage ? String(params.ErrorMessage).trim() : null;
    const fromRaw = String(params.From || '').replace(/^whatsapp:/i, '');
    const optOutType = String(params.OptOutType || '').trim().toUpperCase();
    const incomingBody = String(params.Body || '').trim().toUpperCase();

    // Respect customer STOP / opt-out replies
    if (optOutType === 'STOP' || ['STOP', 'UNSUBSCRIBE', 'CANCEL', 'END'].includes(incomingBody)) {
      const e164 = tryNormalizeE164(fromRaw);
      if (e164) {
        const user = await findUserByIdentifier(e164);
        if (user) {
          await prisma.orm.public.User.where({ id: user.id }).update({
            whatsappOptIn: false,
            smsOptIn: false,
            marketingOptOutAt: new Date(),
          });
        }
      }
    }

    if (messageSid && rawStatus) {
      const existing = await prisma.orm.public.NotificationLog
        .where({ twilioMessageSid: messageSid })
        .first();

      if (existing) {
        await prisma.orm.public.NotificationLog.where({ id: existing.id }).update({
          status: rawStatus,
          ...(errorCode ? { errorCode } : {}),
          ...(errorMessage ? { errorMessage } : {}),
          rawStatusPayloadJson: JSON.stringify({
            MessageStatus: rawStatus,
            ErrorCode: errorCode,
            ChannelPrefix: params.ChannelPrefix || null,
          }),
        });

        // Automatic SMS fallback when async Twilio webhook reports WhatsApp undelivered/failed
        if (
          existing.channel === 'WHATSAPP' &&
          ['failed', 'undelivered'].includes(rawStatus) &&
          existing.jobId
        ) {
          const origJob = await prisma.orm.public.NotificationJob.where({ id: existing.jobId }).first();
          const cfg = await prisma.orm.public.NotificationConfig
            .where({ eventType: existing.eventType })
            .first();
          if (origJob && cfg?.allowSmsFallback) {
            let parsed = {};
            try {
              parsed = JSON.parse(origJob.payloadJson || '{}');
            } catch {
              parsed = {};
            }
            const { decryptField } = require('../lib/crypto');
            await enqueueNotificationJob({
              idempotencyKey: `${origJob.idempotencyKey}:WEBHOOK_SMS_FALLBACK`,
              orderId: origJob.orderId,
              userId: origJob.userId,
              khanawalId: origJob.khanawalId,
              eventType: origJob.eventType,
              channel: 'SMS',
              recipientPhoneE164: decryptField(origJob.recipientPhone),
              payload: parsed,
            });
          }
        }
      } else {
        const toRaw = String(params.To || '').replace(/^whatsapp:/i, '');
        const channel = String(params.To || '').startsWith('whatsapp:') ? 'WHATSAPP' : 'SMS';
        await prisma.orm.public.NotificationLog.create({
          twilioMessageSid: messageSid,
          eventType: 'WEBHOOK_EVENT',
          channel,
          recipientMasked: maskPhone(tryNormalizeE164(toRaw) || toRaw),
          status: rawStatus,
          errorCode,
          errorMessage,
          rawStatusPayloadJson: JSON.stringify({ MessageStatus: rawStatus, ErrorCode: errorCode }),
        });
      }
    }

    res.status(200).json({ received: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/notifications/admin -> Admin delivery logs, failed jobs, OTP & order metrics (no OTP exposure)
router.get('/admin', requireRole('ADMIN'), async (_req, res) => {
  try {
    await ensureDefaultNotificationConfigs();

    const [configs, logs, jobs, otps, orders] = await Promise.all([
      prisma.orm.public.NotificationConfig.orderBy((c) => c.eventType.asc()).all(),
      prisma.orm.public.NotificationLog.orderBy((l) => l.createdAt.desc()).limit(100).all(),
      prisma.orm.public.NotificationJob.orderBy((j) => j.createdAt.desc()).limit(100).all(),
      prisma.orm.public.OtpRecord.all(),
      prisma.orm.public.Order.select('id', 'status', 'paymentStatus').all(),
    ]);

    const safeJobs = jobs.map(({ recipientPhone: _stripped, ...rest }) => ({
      ...rest,
    }));

    const metrics = {
      verifyConfigured: isTwilioVerifyConfigured(),
      whatsappConfigured: isTwilioWhatsappMessagingConfigured(),
      smsConfigured: isTwilioSmsMessagingConfigured(),
      totalOtpSends: otps.reduce((sum, r) => sum + (Number(r.sendCount) || 1), 0),
      totalOtpVerified: otps.filter((r) => r.verified).length,
      totalOtpAttemptsFailed: otps.reduce((sum, r) => sum + (Number(r.attempts) || 0), 0),
      lockedOtpCount: otps.filter(
        (r) => r.lockedUntil && new Date(r.lockedUntil).getTime() > Date.now()
      ).length,
      ordersTotal: orders.length,
      ordersCancelled: orders.filter((o) => o.status === 'CANCELLED').length,
      jobsSent: jobs.filter((j) => j.status === 'SENT').length,
      jobsPending: jobs.filter((j) => j.status === 'PENDING').length,
      jobsFailed: jobs.filter((j) => j.status === 'FAILED').length,
      logsDelivered: logs.filter((l) => ['delivered', 'read', 'sent'].includes(l.status)).length,
      logsFailed: logs.filter((l) => ['failed', 'undelivered'].includes(l.status)).length,
    };

    res.json({ metrics, configs, logs, jobs: safeJobs });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/notifications/admin/config/:eventType -> Admin template & channel configuration
router.patch('/admin/config/:eventType', requireRole('ADMIN'), async (req, res) => {
  try {
    await ensureDefaultNotificationConfigs();
    const { eventType } = req.params;
    const existing = await prisma.orm.public.NotificationConfig
      .where({ eventType })
      .first();
    if (!existing) {
      return res.status(404).json({ error: 'Notification event configuration not found.' });
    }

    const {
      enabled,
      allowWhatsapp,
      allowSmsFallback,
      whatsappContentSid,
      dltTemplateId,
      smsBodyTemplate,
    } = req.body || {};

    const updated = await prisma.orm.public.NotificationConfig
      .where({ eventType })
      .update({
        ...(typeof enabled === 'boolean' ? { enabled } : {}),
        ...(typeof allowWhatsapp === 'boolean' ? { allowWhatsapp } : {}),
        ...(typeof allowSmsFallback === 'boolean' ? { allowSmsFallback } : {}),
        ...(whatsappContentSid !== undefined
          ? { whatsappContentSid: String(whatsappContentSid || '').trim() || null }
          : {}),
        ...(dltTemplateId !== undefined
          ? { dltTemplateId: String(dltTemplateId || '').trim() || null }
          : {}),
        ...(smsBodyTemplate !== undefined && String(smsBodyTemplate).trim()
          ? { smsBodyTemplate: String(smsBodyTemplate).trim() }
          : {}),
      });

    await logAudit({
      actorId: req.user.id,
      actorRole: 'ADMIN',
      action: 'NOTIFICATION_CONFIG_UPDATED',
      entityType: 'NOTIFICATION_CONFIG',
      entityId: eventType,
      details: { enabled: updated.enabled, allowWhatsapp: updated.allowWhatsapp, allowSmsFallback: updated.allowSmsFallback },
    });

    res.json({ config: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/notifications/admin/process-queue -> Trigger pending queue dispatch manually
router.post('/admin/process-queue', requireRole('ADMIN'), async (_req, res) => {
  try {
    const processed = await processPendingNotificationJobs({ limit: 50 });
    res.json({ success: true, processed });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
