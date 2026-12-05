const { loadLocalEnv } = require('./localEnv');

loadLocalEnv();

let client;

if (process.env.COMPOSER_DB_URL) {
  const service = require('../service.mjs').default;
  const { db } = service.load();
  client = db.client;
} else {
  const pgMod = require('@prisma/orm-postgres/runtime');
  const postgres = pgMod.default || pgMod;
  const { contractFromJson } = require('@prisma/orm-postgres/static');
  const contractJson = require('../prisma/contract.json');
  client = postgres({
    contract: contractFromJson(contractJson),
    url: process.env.DATABASE_URL,
  });
}

module.exports = client;
