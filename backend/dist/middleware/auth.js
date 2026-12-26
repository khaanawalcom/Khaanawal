const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { or } = require('@prisma/orm-postgres/orm-client');
const { loadLocalEnv } = require('../lib/localEnv');
const prisma = require('../lib/prisma');
const { isTwilioVerifyConfigured } = require('../lib/twilio');
const {
  decryptUserFields,
  phoneEncryptedCandidates,
  emailEncryptedCandidates,
} = require('../lib/crypto');

loadLocalEnv();

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_FAILURES = 10;
const OTP_IP_WINDOW_MS = 15 * 60 * 1000;
const OTP_IP_MAX_SENDS = 25;
const failedLoginBuckets = new Map();
const otpIpBuckets = new Map();

function hashIp(ip) {
  return crypto
    .createHmac('sha256', jwtSecret())
    .update(String(ip || 'local'))
    .digest('hex')
    .slice(0, 24);
}

function checkOtpIpRateLimit(ip) {
  const key = hashIp(ip);
  const now = Date.now();
  const bucket = otpIpBuckets.get(key);
  if (!bucket || now > bucket.resetAt) {
    otpIpBuckets.set(key, { count: 1, resetAt: now + OTP_IP_WINDOW_MS });
    return null;
  }
  bucket.count += 1;
  if (bucket.count > OTP_IP_MAX_SENDS) {
    const mins = Math.max(1, Math.ceil((bucket.resetAt - now) / 60000));
    return `Too many OTP requests from this network. Please try again in ${mins} minute(s).`;
  }
  return null;
}

function jwtSecret() {
  if (process.env.COMPOSER_DB_URL) {
    const service = require('../service.mjs').default;
    return service.input().jwtSecret.expose();
  }
  const secret = String(process.env.JWT_SECRET || '').trim();
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('JWT_SECRET environment variable must be configured in production.');
    }
    return 'khanawal-dev-only-secret-change-in-env';
  }
  return secret;
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, expected] = storedHash.split(':');
  const actual = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(actual, 'hex'), Buffer.from(expected, 'hex'));
}

function validatePasswordStrength(password) {
  const raw = String(password || '');
  if (raw.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (!/[A-Za-z]/.test(raw) || !/\d/.test(raw)) {
    return 'Password must include at least one letter and one number.';
  }
  return null;
}

function normalizePhone(raw) {
  return String(raw || '').replace(/\s+/g, '').trim();
}

async function findUserByIdentifier(identifier, preferredRole) {
  const raw = String(identifier || '').trim();
  if (!raw) return null;
  const phoneOpts = phoneEncryptedCandidates(raw);
  const emailOpts = emailEncryptedCandidates(raw);
  const matchers = [];
  for (const p of phoneOpts) matchers.push((u) => u.phone.eq(p));
  for (const e of emailOpts) matchers.push((u) => u.email.eq(e));
  if (matchers.length === 0) return null;
  const matches = await prisma.orm.public.User
    .where((u) => (matchers.length === 1 ? matchers[0](u) : or(...matchers.map((fn) => fn(u)))))
    .all();
  if (matches.length === 0) return null;
  if (preferredRole) {
    const exactRole = matches.find((u) => u.role === preferredRole);
    if (exactRole) return exactRole;
  }
  return matches.find((u) => u.role === 'ADMIN') || matches[0];
}

async function findUserByPhoneOrEmail(phone, email) {
  const phoneOpts = phone ? phoneEncryptedCandidates(phone) : [];
  const emailOpts = email ? emailEncryptedCandidates(email) : [];
  const matchers = [];
  for (const p of phoneOpts) matchers.push((u) => u.phone.eq(p));
  for (const e of emailOpts) matchers.push((u) => u.email.eq(e));
  if (matchers.length === 0) return null;
  return prisma.orm.public.User
    .where((u) => (matchers.length === 1 ? matchers[0](u) : or(...matchers.map((fn) => fn(u)))))
    .first();
}

function rateLimitKey(ip, identifier) {
  return `${String(ip || 'local')}::${String(identifier || '').trim().toLowerCase()}`;
}

function checkLoginRateLimit(ip, identifier) {
  const key = rateLimitKey(ip, identifier);
  const now = Date.now();
  const bucket = failedLoginBuckets.get(key);
  if (!bucket) return null;
  if (now > bucket.resetAt) {
    failedLoginBuckets.delete(key);
    return null;
  }
  if (bucket.count >= LOGIN_MAX_FAILURES) {
    const mins = Math.max(1, Math.ceil((bucket.resetAt - now) / 60000));
    return `Too many failed login attempts. Please wait ${mins} minute(s) before trying again.`;
  }
  return null;
}

function recordLoginFailure(ip, identifier) {
  const key = rateLimitKey(ip, identifier);
  const now = Date.now();
  const bucket = failedLoginBuckets.get(key);
  if (!bucket || now > bucket.resetAt) {
    failedLoginBuckets.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
  } else {
    bucket.count += 1;
  }
}

function clearLoginFailures(ip, identifier) {
  failedLoginBuckets.delete(rateLimitKey(ip, identifier));
}

function signToken(user) {
  // Keep JWT minimal — omit phone/email PII from client-readable base64 payload
  return jwt.sign(
    { userId: user.id, role: user.role },
    jwtSecret(),
    { expiresIn: '7d', algorithm: 'HS256' }
  );
}

function sanitizeUser(user) {
  if (!user) return null;
  const { passwordHash: _ignored, ...safe } = user;
  const dec = decryptUserFields(safe);
  return {
    ...dec,
    phoneVerified: Boolean(dec.phoneVerified),
    phoneVerifiedAt: dec.phoneVerifiedAt || null,
    whatsappOptIn: dec.whatsappOptIn !== false,
    smsOptIn: dec.smsOptIn !== false,
    preferredNotifyChannel: dec.preferredNotifyChannel || 'WHATSAPP',
  };
}

async function optionalAuth(req, _res, next) {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    try {
      const payload = jwt.verify(header.slice(7), jwtSecret(), { algorithms: ['HS256'] });
      const user = await prisma.orm.public.User.first({ id: payload.userId });
      if (user) req.user = sanitizeUser(user);
    } catch (_) {
      // Ignore invalid token on optional auth routes
    }
  }
  next();
}

function requireAuth(req, res, next) {
  optionalAuth(req, res, () => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required. Please log in first.' });
    }
    next();
  });
}

function requireRole(...roles) {
  return (req, res, next) => {
    requireAuth(req, res, () => {
      if (!roles.includes(req.user.role)) {
        return res.status(403).json({
          error: `Access denied. Required role: ${roles.join(' or ')}. You are signed in as ${req.user.role}.`,
        });
      }
      next();
    });
  };
}

function requireVerifiedMobile(req, res, next) {
  requireAuth(req, res, () => {
    if (isTwilioVerifyConfigured() && !req.user.phoneVerified) {
      return res.status(403).json({
        error: 'Please verify your mobile number via OTP before placing an order.',
        code: 'PHONE_VERIFICATION_REQUIRED',
      });
    }
    next();
  });
}

async function logAudit({ actorId = null, actorRole = 'SYSTEM', action, entityType, entityId, details = {} }) {
  try {
    await prisma.orm.public.AuditLog.create({
      actorId,
      actorRole,
      action,
      entityType,
      entityId,
      detailsJson: JSON.stringify(details),
    });
  } catch (err) {
    console.error('Audit log error:', err.message);
  }
}

module.exports = {
  hashPassword,
  verifyPassword,
  validatePasswordStrength,
  normalizePhone,
  findUserByIdentifier,
  findUserByPhoneOrEmail,
  checkLoginRateLimit,
  recordLoginFailure,
  clearLoginFailures,
  signToken,
  optionalAuth,
  requireAuth,
  requireRole,
  requireVerifiedMobile,
  hashIp,
  checkOtpIpRateLimit,
  sanitizeUser,
  logAudit,
};
