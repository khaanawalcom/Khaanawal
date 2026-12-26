const { canonicalizePhone } = require('./crypto');

const SUPPORTED_COUNTRY_CODES = [
  { code: '+91', label: 'India (+91)', iso: 'IN' },
  { code: '+1', label: 'USA / Canada (+1)', iso: 'US' },
  { code: '+44', label: 'UK (+44)', iso: 'GB' },
  { code: '+971', label: 'UAE (+971)', iso: 'AE' },
  { code: '+65', label: 'Singapore (+65)', iso: 'SG' },
  { code: '+61', label: 'Australia (+61)', iso: 'AU' },
];

/**
 * Normalize and validate phone numbers to E.164 (default +91 for India).
 * Throws an HTTP 400 error if invalid.
 */
function parseAndNormalizePhone(rawPhone, defaultCountryCode = '+91') {
  const input = String(rawPhone || '').trim();
  const ccRaw = String(defaultCountryCode || '+91').trim();
  const cc = ccRaw.startsWith('+') ? ccRaw : `+${ccRaw.replace(/\D/g, '')}`;

  if (!input) {
    const err = new Error('Mobile number is required.');
    err.status = 400;
    throw err;
  }

  let compact = input.replace(/[\s()-]/g, '');
  let e164 = '';

  if (compact.startsWith('+')) {
    e164 = `+${compact.slice(1).replace(/\D/g, '')}`;
  } else {
    const digits = compact.replace(/\D/g, '');
    if (cc === '+91') {
      if (digits.length === 10) {
        e164 = `+91${digits}`;
      } else if (digits.length === 11 && digits.startsWith('0')) {
        e164 = `+91${digits.slice(1)}`;
      } else if (digits.length === 12 && digits.startsWith('91')) {
        e164 = `+${digits}`;
      } else {
        const err = new Error('Enter a valid 10-digit Indian mobile number.');
        err.status = 400;
        throw err;
      }
    } else {
      const stripped = digits.replace(/^0+/, '');
      const ccDigits = cc.slice(1);
      e164 = stripped.startsWith(ccDigits) ? `+${stripped}` : `${cc}${stripped}`;
    }
  }

  // Strict Indian mobile validation (+91 followed by 6-9 and 9 digits)
  if (e164.startsWith('+91')) {
    if (!/^\+91[6-9]\d{9}$/.test(e164)) {
      const err = new Error('Enter a valid 10-digit Indian mobile number starting with 6-9.');
      err.status = 400;
      throw err;
    }
    return {
      e164,
      countryCode: '+91',
      localNumber: e164.slice(3),
      isIndian: true,
      masked: maskPhone(e164),
    };
  }

  // General E.164 check for non-Indian country codes (7 to 15 digits total)
  if (!/^\+[1-9]\d{6,14}$/.test(e164)) {
    const err = new Error('Enter a valid international phone number in E.164 format.');
    err.status = 400;
    throw err;
  }

  const matchedCc = SUPPORTED_COUNTRY_CODES.find((c) => e164.startsWith(c.code))?.code || cc;
  return {
    e164,
    countryCode: matchedCc,
    localNumber: e164.slice(matchedCc.length),
    isIndian: false,
    masked: maskPhone(e164),
  };
}

function tryNormalizeE164(rawPhone, defaultCountryCode = '+91') {
  try {
    return parseAndNormalizePhone(rawPhone, defaultCountryCode).e164;
  } catch {
    const fallback = canonicalizePhone(rawPhone);
    return /^\+[1-9]\d{6,14}$/.test(fallback) ? fallback : '';
  }
}

function isIndianNumber(e164) {
  return String(e164 || '').startsWith('+91');
}

function maskPhone(e164) {
  const s = String(e164 || '').trim();
  if (s.length <= 6) return '***';
  return `${s.slice(0, 3)}******${s.slice(-4)}`;
}

module.exports = {
  SUPPORTED_COUNTRY_CODES,
  parseAndNormalizePhone,
  tryNormalizeE164,
  isIndianNumber,
  maskPhone,
};
