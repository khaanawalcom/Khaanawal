/**
 * Idempotent data migration script: encrypts existing plaintext User (phone, email)
 * and Khanawal (phone, licenseNumber, foodSafetyDocUrl, panNumber, panDocUrl, aadhaarNumber, aadhaarDocUrl)
 * rows in PostgreSQL using AES-256-GCM (enc:s1: / enc:v1:).
 */
const prisma = require('../src/lib/prisma');
const {
  encryptField,
  encryptEmail,
  encryptPhone,
  decryptField,
  isEncrypted,
} = require('../src/lib/crypto');
const { findUserByIdentifier, verifyPassword } = require('../src/middleware/auth');

const KHANAWAL_ENCRYPTED_FIELDS = [
  { key: 'phone', upper: false },
  { key: 'licenseNumber', upper: false },
  { key: 'foodSafetyDocUrl', upper: false },
  { key: 'panNumber', upper: true },
  { key: 'panDocUrl', upper: false },
  { key: 'aadhaarNumber', upper: false },
  { key: 'aadhaarDocUrl', upper: false },
];

async function encryptUsers() {
  const users = await prisma.orm.public.User.all();
  const claimedPhones = new Set(users.filter((u) => isEncrypted(u.phone)).map((u) => u.phone));
  const claimedEmails = new Set(
    users.filter((u) => u.email && isEncrypted(u.email)).map((u) => u.email),
  );
  let updatedCount = 0;

  for (const user of users) {
    const updates = {};
    if (user.phone && !isEncrypted(user.phone)) {
      const rawPhone = String(user.phone).trim();
      let encPhone = encryptPhone(rawPhone);
      if (claimedPhones.has(encPhone)) {
        const legacyDet = require('../src/lib/crypto').encryptDeterministic(rawPhone);
        encPhone = claimedPhones.has(legacyDet) ? encryptField(rawPhone) : legacyDet;
      }
      claimedPhones.add(encPhone);
      updates.phone = encPhone;
    }
    if (user.email && !isEncrypted(user.email)) {
      const rawEmail = String(user.email).trim();
      let encEmail = encryptEmail(rawEmail);
      if (claimedEmails.has(encEmail)) {
        const legacyDet = require('../src/lib/crypto').encryptDeterministic(rawEmail);
        encEmail = claimedEmails.has(legacyDet) ? encryptField(rawEmail) : legacyDet;
      }
      claimedEmails.add(encEmail);
      updates.email = encEmail;
    }
    if (Object.keys(updates).length > 0) {
      await prisma.orm.public.User.where({ id: user.id }).update(updates);
      updatedCount += 1;
    }
  }

  return { total: users.length, updated: updatedCount };
}

async function encryptKhanawals() {
  const shops = await prisma.orm.public.Khanawal.all();
  let updatedCount = 0;

  for (const shop of shops) {
    const updates = {};
    for (const { key, upper } of KHANAWAL_ENCRYPTED_FIELDS) {
      const val = shop[key];
      if (val && typeof val === 'string' && val.trim() && !isEncrypted(val)) {
        const clean = upper ? val.trim().toUpperCase() : val.trim();
        updates[key] = encryptField(clean);
      }
    }
    if (Object.keys(updates).length > 0) {
      await prisma.orm.public.Khanawal.where({ id: shop.id }).update(updates);
      updatedCount += 1;
    }
  }

  return { total: shops.length, updated: updatedCount };
}

async function verifyMigration() {
  const users = await prisma.orm.public.User.all();
  const shops = await prisma.orm.public.Khanawal.all();

  const unencryptedUsers = users.filter(
    (u) => (u.phone && !isEncrypted(u.phone)) || (u.email && !isEncrypted(u.email)),
  );
  const unencryptedShops = shops.filter((k) =>
    KHANAWAL_ENCRYPTED_FIELDS.some(
      ({ key }) => k[key] && typeof k[key] === 'string' && k[key].trim() && !isEncrypted(k[key]),
    ),
  );

  if (unencryptedUsers.length > 0 || unencryptedShops.length > 0) {
    throw new Error(
      `Verification failed: ${unencryptedUsers.length} users and ${unencryptedShops.length} khanawals remain unencrypted.`,
    );
  }

  const admin = await findUserByIdentifier('admin@khaanawal.com', 'ADMIN');
  const adminPasswordOk = admin ? verifyPassword('Lisha@291122', admin.passwordHash) : false;
  const adminEmailDecryptedOk = admin ? decryptField(admin.email) === 'admin@khaanawal.com' : false;
  const mauli = await findUserByIdentifier('mauli@khanawal.in');
  const mauliEmailDecryptedOk = mauli ? decryptField(mauli.email) === 'mauli@khanawal.in' : false;

  console.log(
    JSON.stringify(
      {
        verifiedUsers: users.length,
        verifiedKhanawals: shops.length,
        adminLookupOk: Boolean(admin),
        adminPasswordOk,
        adminEmailDecryptedOk,
        mauliLookupOk: Boolean(mauli),
        mauliEmailDecryptedOk,
      },
      null,
      2,
    ),
  );
}

async function main() {
  const userStats = await encryptUsers();
  const shopStats = await encryptKhanawals();
  console.log('Encryption migration summary:', { userStats, shopStats });
  await verifyMigration();
  process.exit(0);
}

main().catch((err) => {
  console.error('Encryption migration error:', err);
  process.exit(1);
});
