const twilio = require('twilio');
const { isIndianNumber } = require('./phone');

let customDriverForTesting = null;

function setTwilioDriverForTesting(driver) {
  customDriverForTesting = driver || null;
}

function getTwilioConfig() {
  const accountSid = String(process.env.TWILIO_ACCOUNT_SID || '').trim();
  const authToken = String(process.env.TWILIO_AUTH_TOKEN || '').trim();
  const verifyServiceSid = String(process.env.TWILIO_VERIFY_SERVICE_SID || '').trim();
  const messagingServiceSid = String(process.env.TWILIO_MESSAGING_SERVICE_SID || '').trim();
  const whatsappFrom = String(process.env.TWILIO_WHATSAPP_FROM || '').trim();
  const smsFrom = String(process.env.TWILIO_SMS_FROM || '').trim();
  const appBaseUrl = String(process.env.APP_BASE_URL || '').trim().replace(/\/+$/, '');
  const webhookBaseUrl = String(process.env.TWILIO_WEBHOOK_BASE_URL || appBaseUrl)
    .trim()
    .replace(/\/+$/, '');

  return {
    accountSid,
    authToken,
    verifyServiceSid,
    messagingServiceSid,
    whatsappFrom,
    smsFrom,
    appBaseUrl,
    webhookBaseUrl,
  };
}

function isTwilioClientConfigured() {
  const cfg = getTwilioConfig();
  return Boolean(cfg.accountSid && cfg.authToken);
}

function isTwilioVerifyConfigured() {
  if (customDriverForTesting) return true;
  const cfg = getTwilioConfig();
  return Boolean(cfg.accountSid && cfg.authToken && cfg.verifyServiceSid);
}

function isTwilioWhatsappOtpSupported() {
  if (customDriverForTesting && typeof customDriverForTesting.isWhatsappOtpSupported === 'boolean') {
    return customDriverForTesting.isWhatsappOtpSupported;
  }
  const cfg = getTwilioConfig();
  // WhatsApp OTP requires Verify + a WhatsApp-enabled Verify/Sender configuration
  return Boolean(
    isTwilioVerifyConfigured() &&
      cfg.whatsappFrom &&
      String(process.env.TWILIO_VERIFY_WHATSAPP_ENABLED || '').toLowerCase() === 'true'
  );
}

function isTwilioWhatsappMessagingConfigured() {
  if (customDriverForTesting) return true;
  const cfg = getTwilioConfig();
  return Boolean(cfg.accountSid && cfg.authToken && (cfg.whatsappFrom || cfg.messagingServiceSid));
}

function isTwilioSmsMessagingConfigured() {
  if (customDriverForTesting) return true;
  const cfg = getTwilioConfig();
  return Boolean(cfg.accountSid && cfg.authToken && (cfg.messagingServiceSid || cfg.smsFrom));
}

function getClient() {
  const cfg = getTwilioConfig();
  if (!cfg.accountSid || !cfg.authToken) {
    const err = new Error(
      'Twilio credentials are not configured on the server. Set TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN.'
    );
    err.status = 503;
    throw err;
  }
  return twilio(cfg.accountSid, cfg.authToken);
}

function resolveStatusCallbackUrl() {
  const cfg = getTwilioConfig();
  if (!cfg.webhookBaseUrl) return undefined;
  // Twilio rejects localhost callbacks cleanly in live API calls unless overridden with a tunnel
  if (/localhost|127\.0\.0\.1/i.test(cfg.webhookBaseUrl) && !process.env.TWILIO_WEBHOOK_BASE_URL) {
    return undefined;
  }
  return `${cfg.webhookBaseUrl}/api/notifications/status`;
}

function isWhatsappUnavailableError(err) {
  const code = Number(err?.code || err?.status || 0);
  const msg = String(err?.message || '').toLowerCase();
  return (
    [60200, 60223, 60410, 21608, 63003, 63016, 63024, 63032].includes(code) ||
    msg.includes('whatsapp') ||
    msg.includes('channel')
  );
}

/**
 * Send OTP through Twilio Verify.
 * Uses SMS for Indian numbers by default; falls back to SMS if WhatsApp OTP is requested where unavailable.
 */
async function sendVerifyOtp({ toE164, requestedChannel = 'sms', locale = 'en' }) {
  if (!isTwilioVerifyConfigured()) {
    const err = new Error(
      'Twilio Verify is not configured yet. Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_VERIFY_SERVICE_SID in backend/.env.'
    );
    err.status = 503;
    throw err;
  }

  let channel = requestedChannel === 'whatsapp' ? 'whatsapp' : 'sms';
  let fallbackUsed = false;
  let fallbackReason = null;

  // Use SMS for Indian numbers when WhatsApp OTP is not explicitly supported/configured
  if (channel === 'whatsapp' && !isTwilioWhatsappOtpSupported()) {
    channel = 'sms';
    fallbackUsed = true;
    fallbackReason = isIndianNumber(toE164)
      ? 'WhatsApp OTP is not enabled for Indian numbers; delivered via SMS instead.'
      : 'WhatsApp OTP is not configured; delivered via SMS instead.';
  }

  if (customDriverForTesting?.sendVerifyOtp) {
    try {
      const res = await customDriverForTesting.sendVerifyOtp({ toE164, channel, locale });
      return {
        sid: res.sid || `VE_TEST_${Date.now()}`,
        status: res.status || 'pending',
        channelUsed: res.channelUsed || channel,
        fallbackUsed,
        fallbackReason,
      };
    } catch (err) {
      if (channel === 'whatsapp' && isWhatsappUnavailableError(err)) {
        const retry = await customDriverForTesting.sendVerifyOtp({ toE164, channel: 'sms', locale });
        return {
          sid: retry.sid || `VE_TEST_${Date.now()}`,
          status: retry.status || 'pending',
          channelUsed: 'sms',
          fallbackUsed: true,
          fallbackReason: 'WhatsApp OTP unavailable on this number; fell back to SMS.',
        };
      }
      throw err;
    }
  }

  const cfg = getTwilioConfig();
  const client = getClient();

  try {
    const verification = await client.verify.v2
      .services(cfg.verifyServiceSid)
      .verifications.create({
        to: toE164,
        channel,
        ...(locale ? { locale } : {}),
      });
    return {
      sid: verification.sid,
      status: verification.status,
      channelUsed: channel,
      fallbackUsed,
      fallbackReason,
    };
  } catch (err) {
    if (channel === 'whatsapp' && isWhatsappUnavailableError(err)) {
      const verification = await client.verify.v2
        .services(cfg.verifyServiceSid)
        .verifications.create({
          to: toE164,
          channel: 'sms',
          ...(locale ? { locale } : {}),
        });
      return {
        sid: verification.sid,
        status: verification.status,
        channelUsed: 'sms',
        fallbackUsed: true,
        fallbackReason: 'WhatsApp OTP unavailable on this number; fell back to SMS.',
      };
    }
    const mapped = new Error(err?.message || 'Could not send OTP via Twilio Verify.');
    mapped.status = err?.status && err.status >= 400 && err.status < 600 ? err.status : 502;
    mapped.code = err?.code;
    throw mapped;
  }
}

/**
 * Check a 6-digit OTP against Twilio Verify (never stored in local database).
 */
async function checkVerifyOtp({ toE164, code }) {
  if (!isTwilioVerifyConfigured()) {
    const err = new Error(
      'Twilio Verify is not configured yet. Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_VERIFY_SERVICE_SID in backend/.env.'
    );
    err.status = 503;
    throw err;
  }

  if (customDriverForTesting?.checkVerifyOtp) {
    return customDriverForTesting.checkVerifyOtp({ toE164, code });
  }

  const cfg = getTwilioConfig();
  const client = getClient();

  try {
    const check = await client.verify.v2
      .services(cfg.verifyServiceSid)
      .verificationChecks.create({
        to: toE164,
        code: String(code).trim(),
      });
    return {
      approved: check.status === 'approved',
      status: check.status === 'approved' ? 'approved' : 'invalid',
      sid: check.sid,
    };
  } catch (err) {
    if (Number(err?.code) === 20404 || Number(err?.status) === 404) {
      return { approved: false, status: 'expired', sid: null };
    }
    if (Number(err?.code) === 60202) {
      return { approved: false, status: 'max_attempts', sid: null };
    }
    const mapped = new Error(err?.message || 'Failed to verify OTP with Twilio.');
    mapped.status = err?.status && err.status >= 400 && err.status < 600 ? err.status : 502;
    mapped.code = err?.code;
    throw mapped;
  }
}

function formatWhatsappAddress(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  return s.startsWith('whatsapp:') ? s : `whatsapp:${s}`;
}

/**
 * Send transactional WhatsApp or SMS via Twilio Programmable Messaging (separate from Verify).
 */
async function sendTransactionalMessage({
  toE164,
  channel = 'SMS',
  body,
  contentSid = null,
  contentVariables = null,
}) {
  const cleanChannel = channel === 'WHATSAPP' ? 'WHATSAPP' : 'SMS';
  const statusCallback = resolveStatusCallbackUrl();

  if (customDriverForTesting?.sendTransactionalMessage) {
    return customDriverForTesting.sendTransactionalMessage({
      toE164,
      channel: cleanChannel,
      body,
      contentSid,
      contentVariables,
      statusCallback,
    });
  }

  const cfg = getTwilioConfig();
  const client = getClient();

  const payload = {
    to: cleanChannel === 'WHATSAPP' ? formatWhatsappAddress(toE164) : toE164,
    ...(statusCallback ? { statusCallback } : {}),
  };

  if (cleanChannel === 'WHATSAPP') {
    if (cfg.messagingServiceSid) {
      payload.messagingServiceSid = cfg.messagingServiceSid;
    }
    if (cfg.whatsappFrom) {
      payload.from = formatWhatsappAddress(cfg.whatsappFrom);
    }
    if (!payload.from && !payload.messagingServiceSid) {
      const err = new Error('TWILIO_WHATSAPP_FROM or TWILIO_MESSAGING_SERVICE_SID is required for WhatsApp.');
      err.status = 503;
      err.code = 63003;
      throw err;
    }
    if (contentSid) {
      payload.contentSid = contentSid;
      if (contentVariables) {
        payload.contentVariables =
          typeof contentVariables === 'string'
            ? contentVariables
            : JSON.stringify(contentVariables);
      }
    } else {
      payload.body = body;
    }
  } else {
    if (cfg.messagingServiceSid) {
      payload.messagingServiceSid = cfg.messagingServiceSid;
    } else if (cfg.smsFrom) {
      payload.from = cfg.smsFrom;
    } else {
      const err = new Error('TWILIO_MESSAGING_SERVICE_SID or TWILIO_SMS_FROM is required for SMS.');
      err.status = 503;
      throw err;
    }
    payload.body = body;
  }

  const msg = await client.messages.create(payload);
  return {
    sid: msg.sid,
    status: msg.status || 'queued',
    channelUsed: cleanChannel,
  };
}

function validateTwilioWebhookSignature({ signature, url, params }) {
  if (customDriverForTesting?.validateWebhookSignature) {
    return customDriverForTesting.validateWebhookSignature({ signature, url, params });
  }
  const cfg = getTwilioConfig();
  if (!cfg.authToken || !signature || !url) return false;
  return twilio.validateRequest(cfg.authToken, signature, url, params || {});
}

module.exports = {
  getTwilioConfig,
  isTwilioClientConfigured,
  isTwilioVerifyConfigured,
  isTwilioWhatsappOtpSupported,
  isTwilioWhatsappMessagingConfigured,
  isTwilioSmsMessagingConfigured,
  isWhatsappUnavailableError,
  sendVerifyOtp,
  checkVerifyOtp,
  sendTransactionalMessage,
  validateTwilioWebhookSignature,
  setTwilioDriverForTesting,
};
