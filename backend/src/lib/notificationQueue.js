const prisma = require('./prisma');
const { encryptField, decryptField } = require('./crypto');
const { maskPhone, tryNormalizeE164 } = require('./phone');
const {
  sendTransactionalMessage,
  isWhatsappUnavailableError,
} = require('./twilio');

const DEFAULT_TEMPLATES = [
  {
    eventType: 'ORDER_CREATED',
    enabled: true,
    allowWhatsapp: true,
    allowSmsFallback: true,
    smsBodyTemplate:
      'Khaanawal: New order {{orderCode}} from {{customerName}} for {{arrivalWindow}} ({{itemsSummary}}). Total Rs.{{amount}}. Open Vendor Dashboard to accept/reject.',
  },
  {
    eventType: 'ORDER_ACCEPTED',
    enabled: true,
    allowWhatsapp: true,
    allowSmsFallback: true,
    smsBodyTemplate:
      'Khaanawal: Great news! {{kitchenName}} accepted your order {{orderCode}} (Rs.{{amount}}) for {{arrivalWindow}}. Please complete payment in your Orders tab.',
  },
  {
    eventType: 'ORDER_REJECTED',
    enabled: true,
    allowWhatsapp: true,
    allowSmsFallback: true,
    smsBodyTemplate:
      'Khaanawal: {{kitchenName}} could not accept order {{orderCode}}. Reason: {{reason}}. You have not been charged.',
  },
  {
    eventType: 'ORDER_PAID',
    enabled: true,
    allowWhatsapp: true,
    allowSmsFallback: true,
    smsBodyTemplate:
      'Khaanawal: Payment of Rs.{{amount}} confirmed for order {{orderCode}} at {{kitchenName}} (Ref: {{paymentRef}}). Arrival: {{arrivalWindow}}.',
  },
  {
    eventType: 'ORDER_PREPARING',
    enabled: true,
    allowWhatsapp: true,
    allowSmsFallback: true,
    smsBodyTemplate:
      'Khaanawal: {{kitchenName}} is now freshly preparing your order {{orderCode}} for {{arrivalWindow}}.',
  },
  {
    eventType: 'ORDER_READY',
    enabled: true,
    allowWhatsapp: true,
    allowSmsFallback: true,
    smsBodyTemplate:
      'Khaanawal: Your meal {{orderCode}} at {{kitchenName}} is ready and waiting! Enjoy your homely meal.',
  },
  {
    eventType: 'ARRIVAL_REMINDER',
    enabled: true,
    allowWhatsapp: true,
    allowSmsFallback: true,
    smsBodyTemplate:
      'Khaanawal Reminder: Your dine-in order {{orderCode}} at {{kitchenName}} is scheduled soon ({{arrivalWindow}}).',
  },
  {
    eventType: 'ORDER_CANCELLED',
    enabled: true,
    allowWhatsapp: true,
    allowSmsFallback: true,
    smsBodyTemplate:
      'Khaanawal: Order {{orderCode}} at {{kitchenName}} has been cancelled. Reason: {{reason}}.',
  },
  {
    eventType: 'ORDER_COMPLETED',
    enabled: true,
    allowWhatsapp: true,
    allowSmsFallback: true,
    smsBodyTemplate:
      'Khaanawal: Order {{orderCode}} completed at {{kitchenName}}. Thank you for dining with us! Share an honest review in the app.',
  },
];

const RETRY_DELAYS_MS = [30 * 1000, 2 * 60 * 1000, 10 * 60 * 1000];
const TERMINAL_ORDER_STATUSES = new Set(['CANCELLED', 'REJECTED', 'EXPIRED']);

let workerTimer = null;
let activeWorkerPromise = null;
let workerRerunRequested = false;
let defaultsSeeded = false;

async function ensureDefaultNotificationConfigs() {
  if (defaultsSeeded) return;
  for (const cfg of DEFAULT_TEMPLATES) {
    const existing = await prisma.orm.public.NotificationConfig
      .where({ eventType: cfg.eventType })
      .first();
    if (!existing) {
      try {
        await prisma.orm.public.NotificationConfig.create(cfg);
      } catch {
        // Concurrent request already inserted default config
      }
    }
  }
  defaultsSeeded = true;
}

function renderTemplate(template, vars = {}) {
  return String(template || '').replace(/\{\{(\w+)\}\}/g, (_match, key) => {
    const val = vars[key];
    return val === undefined || val === null ? '' : String(val);
  });
}

function computeArrivalSchedule(arrivalWindow, fromDate = new Date()) {
  const baseMs = fromDate.getTime();
  const label = String(arrivalWindow || '').toLowerCase();
  let targetOffsetMin = 45;
  let leadMin = 15;

  if (label.includes('30')) {
    targetOffsetMin = 30;
    leadMin = 10;
  } else if (label.includes('45')) {
    targetOffsetMin = 45;
    leadMin = 15;
  } else if (label.includes('1 hour') || label.includes('60')) {
    targetOffsetMin = 60;
    leadMin = 15;
  }

  const arrivalTargetAt = new Date(baseMs + targetOffsetMin * 60 * 1000);
  const reminderMs = Math.max(baseMs + 2 * 60 * 1000, arrivalTargetAt.getTime() - leadMin * 60 * 1000);
  return {
    arrivalTargetAt,
    reminderAt: new Date(reminderMs),
  };
}

async function cancelPendingRemindersForOrder(orderId) {
  if (!orderId) return;
  const jobs = await prisma.orm.public.NotificationJob
    .where({ orderId })
    .all();
  for (const job of jobs) {
    if (['PENDING', 'PROCESSING'].includes(job.status)) {
      await prisma.orm.public.NotificationJob.where({ id: job.id }).update({
        status: 'SKIPPED_CANCELLED',
        lastError: 'Skipped because order is cancelled or terminated.',
      });
    }
  }
}

async function enqueueNotificationJob({
  idempotencyKey,
  orderId = null,
  userId = null,
  khanawalId = null,
  eventType,
  channel = 'WHATSAPP',
  recipientPhoneE164,
  payload = {},
  scheduledFor = new Date(),
}) {
  const cleanPhone = tryNormalizeE164(recipientPhoneE164);
  if (!cleanPhone) return null;

  const existing = await prisma.orm.public.NotificationJob
    .where({ idempotencyKey })
    .first();
  if (existing) {
    return existing;
  }

  try {
    return await prisma.orm.public.NotificationJob.create({
      idempotencyKey,
      orderId,
      userId,
      khanawalId,
      eventType,
      channel,
      recipientPhone: encryptField(cleanPhone),
      payloadJson: JSON.stringify(payload),
      status: 'PENDING',
      attempts: 0,
      maxAttempts: 3,
      scheduledFor,
      nextRetryAt: scheduledFor,
    });
  } catch (err) {
    if (err?.sqlState === '23505') {
      return prisma.orm.public.NotificationJob.where({ idempotencyKey }).first();
    }
    throw err;
  }
}

function chooseInitialChannel({ preferredChannel, whatsappOptIn, smsOptIn, config }) {
  if (!config?.enabled) return null;
  const allowWa = Boolean(config.allowWhatsapp && whatsappOptIn);
  const allowSms = Boolean(config.allowSmsFallback && smsOptIn);
  if (preferredChannel === 'SMS' && allowSms) return 'SMS';
  if (allowWa) return 'WHATSAPP';
  if (allowSms) return 'SMS';
  return null;
}

/**
 * Enqueue idempotent order notifications without throwing into caller routes.
 */
async function enqueueOrderLifecycleEvent(eventType, orderId, extraVars = {}) {
  try {
    await ensureDefaultNotificationConfigs();

    const order = await prisma.orm.public.Order
      .include('items')
      .include('customer')
      .include('khanawal')
      .first({ id: orderId });
    if (!order || !order.khanawal || !order.customer) return [];

    // Do not enqueue normal progression/reminder notices if order is already cancelled
    if (
      ['ORDER_ACCEPTED', 'ORDER_PAID', 'ORDER_PREPARING', 'ORDER_READY', 'ARRIVAL_REMINDER', 'ORDER_COMPLETED'].includes(eventType) &&
      TERMINAL_ORDER_STATUSES.has(order.status)
    ) {
      return [];
    }

    if (['ORDER_CANCELLED', 'ORDER_REJECTED', 'ORDER_COMPLETED'].includes(eventType)) {
      await cancelPendingRemindersForOrder(order.id);
    }

    const config = await prisma.orm.public.NotificationConfig
      .where({ eventType })
      .first();
    if (!config || !config.enabled) return [];

    const itemsSummary = (order.items || [])
      .map((it) => `${it.quantity}x ${it.name}`)
      .join(', ');

    const vars = {
      orderCode: order.orderCode,
      kitchenName: order.khanawal.name,
      customerName: order.customer.name || 'Guest',
      amount: order.totalAmount,
      arrivalWindow: order.arrivalWindow,
      paymentRef: order.paymentRef || 'Confirmed',
      reason:
        extraVars.reason ||
        order.rejectionReason ||
        order.cancelReason ||
        'Unavailable at requested slot',
      itemsSummary,
    };

    const customerPhone = decryptField(order.customer.phone);
    const vendorPhone = decryptField(order.khanawal.phone);

    const createdJobs = [];

    // Notify Vendor on New Order, Payment Confirmation, or Customer Cancellation
    if (['ORDER_CREATED', 'ORDER_PAID', 'ORDER_CANCELLED'].includes(eventType)) {
      const vendorWants =
        eventType === 'ORDER_CREATED'
          ? order.khanawal.notifyOnNewOrder
          : eventType === 'ORDER_PAID'
          ? order.khanawal.notifyOnPayment
          : true;

      if (vendorWants && vendorPhone) {
        const ch = chooseInitialChannel({
          preferredChannel: order.khanawal.notifyChannel || 'WHATSAPP',
          whatsappOptIn: order.khanawal.whatsappOptIn,
          smsOptIn: true,
          config,
        });
        if (ch) {
          const job = await enqueueNotificationJob({
            idempotencyKey: `order:${order.id}:${eventType}:VENDOR`,
            orderId: order.id,
            userId: order.khanawal.ownerId || null,
            khanawalId: order.khanawal.id,
            eventType,
            channel: ch,
            recipientPhoneE164: vendorPhone,
            payload: { recipientRole: 'VENDOR', vars },
          });
          if (job) createdJobs.push(job);
        }
      }
    }

    // Notify Customer on status updates, payment, arrival reminder, cancel, completion
    if (
      [
        'ORDER_ACCEPTED',
        'ORDER_REJECTED',
        'ORDER_PAID',
        'ORDER_PREPARING',
        'ORDER_READY',
        'ARRIVAL_REMINDER',
        'ORDER_CANCELLED',
        'ORDER_COMPLETED',
      ].includes(eventType)
    ) {
      if (customerPhone) {
        const ch = chooseInitialChannel({
          preferredChannel: order.customer.preferredNotifyChannel || 'WHATSAPP',
          whatsappOptIn: order.customer.whatsappOptIn && !order.customer.marketingOptOutAt,
          smsOptIn: order.customer.smsOptIn,
          config,
        });
        if (ch) {
          const scheduledFor =
            eventType === 'ARRIVAL_REMINDER' && extraVars.scheduledFor
              ? new Date(extraVars.scheduledFor)
              : new Date();
          const job = await enqueueNotificationJob({
            idempotencyKey: `order:${order.id}:${eventType}:CUSTOMER`,
            orderId: order.id,
            userId: order.customerId,
            khanawalId: order.khanawalId,
            eventType,
            channel: ch,
            recipientPhoneE164: customerPhone,
            payload: { recipientRole: 'CUSTOMER', vars },
            scheduledFor,
          });
          if (job) createdJobs.push(job);
        }
      }
    }

    // Schedule arrival reminder once when accepted or paid
    if (eventType === 'ORDER_ACCEPTED' || eventType === 'ORDER_PAID') {
      const targetBase = order.acceptedAt || order.createdAt || new Date();
      const { arrivalTargetAt, reminderAt } = computeArrivalSchedule(order.arrivalWindow, new Date(targetBase));
      if (!order.arrivalTargetAt) {
        await prisma.orm.public.Order.where({ id: order.id }).update({ arrivalTargetAt });
      }
      if (customerPhone) {
        const reminderCfg = await prisma.orm.public.NotificationConfig
          .where({ eventType: 'ARRIVAL_REMINDER' })
          .first();
        const ch = chooseInitialChannel({
          preferredChannel: order.customer.preferredNotifyChannel || 'WHATSAPP',
          whatsappOptIn: order.customer.whatsappOptIn,
          smsOptIn: order.customer.smsOptIn,
          config: reminderCfg,
        });
        if (ch) {
          const remJob = await enqueueNotificationJob({
            idempotencyKey: `order:${order.id}:ARRIVAL_REMINDER:CUSTOMER`,
            orderId: order.id,
            userId: order.customerId,
            khanawalId: order.khanawalId,
            eventType: 'ARRIVAL_REMINDER',
            channel: ch,
            recipientPhoneE164: customerPhone,
            payload: { recipientRole: 'CUSTOMER', vars },
            scheduledFor: reminderAt,
          });
          if (remJob) createdJobs.push(remJob);
        }
      }
    }

    // Process immediately due jobs asynchronously without blocking request latency
    const hasImmediate = createdJobs.some((j) => new Date(j.scheduledFor).getTime() <= Date.now() + 1000);
    if (hasImmediate) {
      setImmediate(() => {
        processPendingNotificationJobs().catch((e) =>
          console.error('[NotificationWorker] async run error:', e?.message || e)
        );
      });
    }

    return createdJobs;
  } catch (err) {
    console.error(`[NotificationQueue] failed enqueue (${eventType}):`, err?.message || err);
    return [];
  }
}

async function processSingleJob(job) {
  // Check order state guard right before sending
  if (job.orderId) {
    const order = await prisma.orm.public.Order.where({ id: job.orderId }).first();
    if (!order) {
      await prisma.orm.public.NotificationJob.where({ id: job.id }).update({
        status: 'SKIPPED_CANCELLED',
        lastError: 'Order record no longer exists.',
      });
      return;
    }
    if (
      order.status === 'CANCELLED' &&
      job.eventType !== 'ORDER_CANCELLED'
    ) {
      await prisma.orm.public.NotificationJob.where({ id: job.id }).update({
        status: 'SKIPPED_CANCELLED',
        lastError: 'Skipped because order was cancelled.',
      });
      return;
    }
    if (
      job.eventType === 'ARRIVAL_REMINDER' &&
      (TERMINAL_ORDER_STATUSES.has(order.status) || order.status === 'SERVED')
    ) {
      await prisma.orm.public.NotificationJob.where({ id: job.id }).update({
        status: 'SKIPPED_CANCELLED',
        lastError: `Skipped arrival reminder; order is ${order.status}.`,
      });
      return;
    }
  }

  // Re-check recipient opt-in right before dispatch
  if (job.userId) {
    const recipient = await prisma.orm.public.User.where({ id: job.userId }).first();
    if (recipient) {
      if (job.channel === 'WHATSAPP' && !recipient.whatsappOptIn) {
        if (recipient.smsOptIn) {
          job.channel = 'SMS';
        } else {
          await prisma.orm.public.NotificationJob.where({ id: job.id }).update({
            status: 'OPTED_OUT',
            lastError: 'User opted out of WhatsApp and SMS notifications.',
          });
          return;
        }
      }
      if (job.channel === 'SMS' && !recipient.smsOptIn) {
        await prisma.orm.public.NotificationJob.where({ id: job.id }).update({
          status: 'OPTED_OUT',
          lastError: 'User opted out of SMS notifications.',
        });
        return;
      }
    }
  }

  const config = await prisma.orm.public.NotificationConfig
    .where({ eventType: job.eventType })
    .first();
  if (!config || !config.enabled) {
    await prisma.orm.public.NotificationJob.where({ id: job.id }).update({
      status: 'SKIPPED_CANCELLED',
      lastError: 'Notification event disabled by Admin.',
    });
    return;
  }

  let parsedPayload = {};
  try {
    parsedPayload = JSON.parse(job.payloadJson || '{}');
  } catch {
    parsedPayload = {};
  }
  const vars = parsedPayload.vars || {};
  const toE164 = tryNormalizeE164(decryptField(job.recipientPhone));
  const masked = maskPhone(toE164);

  if (!toE164) {
    await prisma.orm.public.NotificationJob.where({ id: job.id }).update({
      status: 'FAILED',
      lastError: 'Invalid recipient phone number.',
    });
    return;
  }

  const body = renderTemplate(config.smsBodyTemplate, vars);
  const contentVariables = {
    '1': String(vars.orderCode || ''),
    '2': String(vars.kitchenName || ''),
    '3': String(vars.arrivalWindow || ''),
    '4': String(vars.amount || ''),
    '5': String(vars.reason || ''),
  };

  let activeChannel = job.channel;

  try {
    await prisma.orm.public.NotificationJob.where({ id: job.id }).update({
      status: 'PROCESSING',
    });

    let result;
    try {
      result = await sendTransactionalMessage({
        toE164,
        channel: activeChannel,
        body,
        contentSid: activeChannel === 'WHATSAPP' ? config.whatsappContentSid || null : null,
        contentVariables: activeChannel === 'WHATSAPP' && config.whatsappContentSid ? contentVariables : null,
      });
    } catch (waErr) {
      if (
        activeChannel === 'WHATSAPP' &&
        config.allowSmsFallback &&
        isWhatsappUnavailableError(waErr)
      ) {
        activeChannel = 'SMS';
        result = await sendTransactionalMessage({
          toE164,
          channel: 'SMS',
          body,
        });
      } else {
        throw waErr;
      }
    }

    await prisma.orm.public.NotificationJob.where({ id: job.id }).update({
      status: 'SENT',
      channel: result.channelUsed || activeChannel,
      attempts: job.attempts + 1,
      sentAt: new Date(),
      lastError: null,
    });

    await prisma.orm.public.NotificationLog.create({
      jobId: job.id,
      orderId: job.orderId,
      twilioMessageSid: result.sid || null,
      eventType: job.eventType,
      channel: result.channelUsed || activeChannel,
      recipientMasked: masked,
      templateKey: config.whatsappContentSid || config.dltTemplateId || job.eventType,
      status: result.status || 'queued',
      rawStatusPayloadJson: JSON.stringify({ fallbackFromWhatsapp: activeChannel !== job.channel }),
    });
  } catch (err) {
    const nextAttempt = job.attempts + 1;
    const isFinalFailure = nextAttempt >= (job.maxAttempts || 3);
    const delayMs = RETRY_DELAYS_MS[Math.min(nextAttempt - 1, RETRY_DELAYS_MS.length - 1)];

    await prisma.orm.public.NotificationJob.where({ id: job.id }).update({
      status: isFinalFailure ? 'FAILED' : 'PENDING',
      attempts: nextAttempt,
      nextRetryAt: isFinalFailure ? null : new Date(Date.now() + delayMs),
      lastError: String(err?.message || 'Dispatch failed').slice(0, 500),
    });

    await prisma.orm.public.NotificationLog.create({
      jobId: job.id,
      orderId: job.orderId,
      twilioMessageSid: null,
      eventType: job.eventType,
      channel: activeChannel,
      recipientMasked: masked,
      templateKey: config.whatsappContentSid || config.dltTemplateId || job.eventType,
      status: 'failed',
      errorCode: err?.code ? String(err.code) : null,
      errorMessage: String(err?.message || 'Dispatch failed').slice(0, 500),
    });
  }
}

async function processPendingNotificationJobs({ limit = 20 } = {}) {
  if (activeWorkerPromise) {
    workerRerunRequested = true;
    await activeWorkerPromise;
    return 0;
  }

  activeWorkerPromise = (async () => {
    let processed = 0;
    try {
      do {
        workerRerunRequested = false;
        await ensureDefaultNotificationConfigs();
        const now = new Date();
        const candidates = await prisma.orm.public.NotificationJob
          .where({ status: 'PENDING' })
          .orderBy((j) => j.scheduledFor.asc())
          .limit(limit)
          .all();

        for (const job of candidates) {
          const dueTime = Math.max(
            new Date(job.scheduledFor).getTime(),
            job.nextRetryAt ? new Date(job.nextRetryAt).getTime() : 0
          );
          if (dueTime > now.getTime()) continue;
          await processSingleJob(job);
          processed += 1;
        }
      } while (workerRerunRequested);
    } finally {
      activeWorkerPromise = null;
    }
    return processed;
  })();

  return activeWorkerPromise;
}

function startNotificationWorker(intervalMs = 20000) {
  if (workerTimer) return;
  workerTimer = setInterval(() => {
    processPendingNotificationJobs().catch((e) =>
      console.error('[NotificationWorker] tick error:', e?.message || e)
    );
  }, intervalMs);
  if (typeof workerTimer.unref === 'function') {
    workerTimer.unref();
  }
}

function stopNotificationWorker() {
  if (workerTimer) {
    clearInterval(workerTimer);
    workerTimer = null;
  }
}

module.exports = {
  DEFAULT_TEMPLATES,
  ensureDefaultNotificationConfigs,
  renderTemplate,
  computeArrivalSchedule,
  cancelPendingRemindersForOrder,
  enqueueNotificationJob,
  enqueueOrderLifecycleEvent,
  processPendingNotificationJobs,
  startNotificationWorker,
  stopNotificationWorker,
};
