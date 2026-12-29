const crypto = require('node:crypto');
const { loadLocalEnv } = require('./localEnv');

loadLocalEnv();

const RANDOM_PREFIX = 'enc:v1:';
const DET_PREFIX = 'enc:s1:';

function getSecretSource() {
  if (process.env.COMPOSER_DB_URL) {
    try {
      const service = require('../service.mjs').default;
      const exposed = service.input()?.jwtSecret?.expose?.();
      if (exposed) return exposed;
    } catch {
      // Ignore if running outside Composer runtime
    }
  }
  return process.env.JWT_SECRET || '';
}

function parseKey32(rawValue, domainSeparator) {
  const clean = String(rawValue || '').trim();
  if (/^[0-9a-fA-F]{64}$/.test(clean)) {
    return Buffer.from(clean, 'hex');
  }
  if (clean.length > 0) {
    return crypto.createHash('sha256').update(`${domainSeparator}:${clean}`).digest();
  }
  const fallbackSeed = getSecretSource();
  if (!fallbackSeed) {
    throw new Error('Encryption key configuration missing (DATA_ENCRYPTION_KEY / JWT_SECRET).');
  }
  return crypto.createHash('sha256').update(`${domainSeparator}:${fallbackSeed}`).digest();
}

function getDataKey() {
  return parseKey32(process.env.DATA_ENCRYPTION_KEY, 'khanawal-aes-256-gcm');
}

function getIndexKey() {
  return parseKey32(process.env.BLIND_INDEX_KEY || process.env.DATA_ENCRYPTION_KEY, 'khanawal-siv-index');
}

function getLegacyKeyPairs() {
  const pairs = [{ dataKey: getDataKey(), indexKey: getIndexKey() }];
  const jwtSeed = getSecretSource();
  if (jwtSeed && (process.env.DATA_ENCRYPTION_KEY || process.env.BLIND_INDEX_KEY)) {
    pairs.push({
      dataKey: parseKey32('', 'khanawal-aes-256-gcm'),
      indexKey: parseKey32('', 'khanawal-siv-index'),
    });
  }
  return pairs;
}

function normalizeEmail(raw) {
  const clean = String(raw || '').trim().toLowerCase();
  return clean || null;
}

function canonicalizePhone(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return trimmed.replace(/\s+/g, '');
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  return `+${digits}`;
}

function phoneLookupVariants(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return [];
  const compact = trimmed.replace(/\s+/g, '');
  const digits = trimmed.replace(/\D/g, '');
  const set = new Set([trimmed, compact]);
  const canonical = canonicalizePhone(trimmed);
  if (canonical) set.add(canonical);
  if (digits.length === 10) {
    set.add(digits);
    set.add(`+91${digits}`);
    set.add(`91${digits}`);
  } else if (digits.length === 12 && digits.startsWith('91')) {
    const local10 = digits.slice(2);
    set.add(local10);
    set.add(`+${digits}`);
    set.add(digits);
  }
  return [...set].filter(Boolean);
}

/** Semantic-security AES-256-GCM encryption (random 12-byte IV per write). */
function encryptField(value) {
  if (value === null || value === undefined) return null;
  const text = String(value);
  if (!text) return null;
  if (text.startsWith(RANDOM_PREFIX) || text.startsWith(DET_PREFIX)) return text;

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getDataKey(), iv);
  const encrypted = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();

  return `${RANDOM_PREFIX}${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`;
}

/** Deterministic synthetic-IV AES-256-GCM encryption for searchable unique identifiers (email, phone). */
function encryptDeterministicWith(value, context, dataKey, indexKey) {
  if (value === null || value === undefined) return null;
  const text = String(value);
  if (!text) return null;
  if (text.startsWith(DET_PREFIX) || text.startsWith(RANDOM_PREFIX)) return text;

  const iv = crypto
    .createHmac('sha256', indexKey)
    .update(`${context}:${text}`)
    .digest()
    .subarray(0, 12);

  const cipher = crypto.createCipheriv('aes-256-gcm', dataKey, iv);
  const encrypted = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();

  return `${DET_PREFIX}${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`;
}

function encryptDeterministic(value, context) {
  return encryptDeterministicWith(value, context, getDataKey(), getIndexKey());
}

function encryptEmail(email) {
  const norm = normalizeEmail(email);
  return norm ? encryptDeterministic(norm, 'email') : null;
}

function encryptPhone(phone) {
  const canonical = canonicalizePhone(phone);
  return canonical ? encryptDeterministic(canonical, 'phone') : null;
}

function phoneEncryptedCandidates(rawPhone) {
  const variants = phoneLookupVariants(rawPhone);
  const pairs = getLegacyKeyPairs();
  const encrypted = new Set();
  for (const v of variants) {
    encrypted.add(v); // Backward compatibility if an unencrypted row remains
    for (const { dataKey, indexKey } of pairs) {
      encrypted.add(encryptDeterministicWith(v, 'phone', dataKey, indexKey));
    }
  }
  return [...encrypted];
}

function emailEncryptedCandidates(rawEmail) {
  const norm = normalizeEmail(rawEmail);
  if (!norm) return [];
  const pairs = getLegacyKeyPairs();
  const encrypted = new Set([norm]);
  for (const { dataKey, indexKey } of pairs) {
    encrypted.add(encryptDeterministicWith(norm, 'email', dataKey, indexKey));
  }
  return [...encrypted];
}

/** Decrypt either enc:v1 (random-IV) or enc:s1 (deterministic-IV) AES-256-GCM payloads; supports legacy JWT_SECRET fallback key. */
function decryptField(stored) {
  if (stored === null || stored === undefined) return stored;
  const text = String(stored);
  if (!text.startsWith(RANDOM_PREFIX) && !text.startsWith(DET_PREFIX)) {
    return stored;
  }

  const prefix = text.startsWith(RANDOM_PREFIX) ? RANDOM_PREFIX : DET_PREFIX;
  const parts = text.slice(prefix.length).split(':');
  if (parts.length !== 3) return null;

  const iv = Buffer.from(parts[0], 'base64');
  const tag = Buffer.from(parts[1], 'base64');
  const data = Buffer.from(parts[2], 'base64');

  for (const { dataKey } of getLegacyKeyPairs()) {
    try {
      const decipher = crypto.createDecipheriv('aes-256-gcm', dataKey, iv);
      decipher.setAuthTag(tag);
      return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
    } catch {
      // Try next key in rotation/legacy fallback list
    }
  }
  return null;
}

function isEncrypted(value) {
  if (typeof value !== 'string') return false;
  return value.startsWith(RANDOM_PREFIX) || value.startsWith(DET_PREFIX);
}

function maskPan(raw) {
  const pan = decryptField(raw);
  if (!pan) return pan;
  const clean = String(pan).trim().toUpperCase();
  if (clean.length <= 4) return '****';
  return `${clean.slice(0, 2)}${'*'.repeat(clean.length - 4)}${clean.slice(-2)}`;
}

function maskAadhaar(raw) {
  const num = decryptField(raw);
  if (!num) return num;
  const digits = String(num).replace(/\D/g, '');
  if (digits.length >= 4) {
    return `XXXX-XXXX-${digits.slice(-4)}`;
  }
  return 'XXXX-XXXX';
}

function isMaskedPlaceholder(value) {
  const text = String(value || '').trim();
  return text.includes('*') || text.toUpperCase().startsWith('XXXX');
}

function decryptUserFields(user) {
  if (!user) return null;
  return {
    ...user,
    phone: decryptField(user.phone),
    email: decryptField(user.email),
  };
}

function decryptKhanawalFields(k, { includeKyc = false, maskSensitiveIds = true } = {}) {
  if (!k) return null;
  const base = {
    ...k,
    phone: decryptField(k.phone),
  };

  if (!includeKyc) {
    return {
      ...base,
      licenseNumber: null,
      foodSafetyDocName: null,
      foodSafetyDocUrl: null,
      panNumber: null,
      panDocName: null,
      panDocUrl: null,
      aadhaarNumber: null,
      aadhaarDocName: null,
      aadhaarDocUrl: null,
    };
  }

  const rawPan = decryptField(k.panNumber);
  const rawAadhaar = decryptField(k.aadhaarNumber);

  return {
    ...base,
    licenseNumber: decryptField(k.licenseNumber),
    foodSafetyDocUrl: decryptField(k.foodSafetyDocUrl),
    panNumber: maskSensitiveIds && rawPan ? maskPan(rawPan) : rawPan,
    panDocUrl: decryptField(k.panDocUrl),
    aadhaarNumber: maskSensitiveIds && rawAadhaar ? maskAadhaar(rawAadhaar) : rawAadhaar,
    aadhaarDocUrl: decryptField(k.aadhaarDocUrl),
  };
}

module.exports = {
  encryptField,
  encryptDeterministic,
  encryptEmail,
  encryptPhone,
  decryptField,
  isEncrypted,
  normalizeEmail,
  canonicalizePhone,
  phoneLookupVariants,
  phoneEncryptedCandidates,
  emailEncryptedCandidates,
  maskPan,
  maskAadhaar,
  isMaskedPlaceholder,
  decryptUserFields,
  decryptKhanawalFields,
};
