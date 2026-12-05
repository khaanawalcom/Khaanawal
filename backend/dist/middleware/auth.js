const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { loadLocalEnv } = require('../lib/localEnv');
const prisma = require('../lib/prisma');

loadLocalEnv();

function jwtSecret() {
  if (process.env.COMPOSER_DB_URL) {
    const service = require('../service.mjs').default;
    return service.input().jwtSecret.expose();
  }
  return process.env.JWT_SECRET || 'khanawal-pilot-secret-key-2026';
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

function normalizePhone(raw) {
  return String(raw || '').replace(/\s+/g, '').trim();
}

function signToken(user) {
  return jwt.sign(
    { userId: user.id, phone: user.phone, role: user.role },
    jwtSecret(),
    { expiresIn: '7d' }
  );
}

async function optionalAuth(req, _res, next) {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    try {
      const payload = jwt.verify(header.slice(7), jwtSecret());
      const user = await prisma.orm.public.User.first({ id: payload.userId });
      if (user) req.user = user;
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

function sanitizeUser(user) {
  if (!user) return null;
  const { passwordHash: _ignored, ...safe } = user;
  return safe;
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
  normalizePhone,
  signToken,
  optionalAuth,
  requireAuth,
  requireRole,
  sanitizeUser,
  logAudit,
};
