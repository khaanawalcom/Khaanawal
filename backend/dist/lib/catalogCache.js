const cluster = require('node:cluster');
const { decryptKhanawalFields } = require('./crypto');

const CATALOG_TTL_MS = 30 * 1000;
const CATALOG_HARD_TTL_MS = 10 * 60 * 1000;
const DETAIL_TTL_MS = 30 * 1000;
const DETAIL_HARD_TTL_MS = 10 * 60 * 1000;
const RESPONSE_TTL_MS = 15 * 1000;
const RESPONSE_HARD_TTL_MS = 60 * 1000;
const MAX_DETAIL_ENTRIES = 500;
const MAX_RESPONSE_ENTRIES = 600;

let catalogSnapshot = null;
let catalogExpiresAt = 0;
let catalogHardExpiresAt = 0;
let catalogInFlight = null;

const detailCache = new Map();
const detailInFlight = new Map();
const responseCache = new Map();
const responseInFlight = new Map();

// Cluster IPC pending request map inside workers
const pendingIpcRequests = new Map();
let ipcReqSeq = 0;

if (cluster.isWorker) {
  process.on('message', (msg) => {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'CATALOG_SNAPSHOT' && msg.snapshot) {
      seedCatalogSnapshot(msg.snapshot);
      return;
    }
    if (msg.type === 'INVALIDATE_CATALOG') {
      invalidateCatalogCache({ fromCluster: true });
      return;
    }
    if (msg.type === 'CATALOG_SNAPSHOT_REPLY' && msg.requestId !== undefined) {
      const pending = pendingIpcRequests.get(msg.requestId);
      if (!pending) return;
      pendingIpcRequests.delete(msg.requestId);
      clearTimeout(pending.timer);
      if (msg.snapshot) {
        seedCatalogSnapshot(msg.snapshot);
        pending.resolve(msg.snapshot);
      } else {
        pending.reject(new Error(msg.error || 'Cluster IPC catalog fetch failed'));
      }
    }
  });
}

function seedCatalogSnapshot(snapshot) {
  if (!snapshot) return;
  catalogSnapshot = snapshot;
  const now = Date.now();
  catalogExpiresAt = now + CATALOG_TTL_MS;
  catalogHardExpiresAt = now + CATALOG_HARD_TTL_MS;
}

function requestSnapshotFromPrimary(timeoutMs = 15000) {
  if (!cluster.isWorker || typeof process.send !== 'function') {
    return Promise.resolve(null);
  }
  const requestId = `cat_${++ipcReqSeq}`;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pendingIpcRequests.delete(requestId);
      reject(new Error('Cluster IPC catalog request timeout'));
    }, timeoutMs);
    pendingIpcRequests.set(requestId, { resolve, reject, timer });
    process.send({ type: 'GET_CATALOG_SNAPSHOT', requestId });
  });
}

async function fetchCatalogFromDb(prisma) {
  const [rawLive, dbCities, allActiveAds] = await Promise.all([
    prisma.orm.public.Khanawal
      .where({ status: 'LIVE' })
      .include('menuItems', (m) => m.where({ isAvailable: true }))
      .include('reviews', (r) =>
        r.where({ moderationStatus: 'APPROVED' }).orderBy((x) => x.createdAt.desc()).limit(5)
      )
      .all(),
    prisma.orm.public.City
      .where({ isActive: true })
      .orderBy((c) => c.sortOrder.asc())
      .all(),
    prisma.orm.public.AdCampaign
      .where({ isActive: true })
      .include('khanawal', (k) =>
        k.select('id', 'slug', 'name', 'area', 'city', 'coverImage', 'typeLabel')
      )
      .orderBy((a) => a.sortOrder.asc())
      .all(),
  ]);

  dbCities.sort(
    (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.name.localeCompare(b.name)
  );

  // Decrypt public shop fields once per snapshot instead of once per concurrent visitor
  const allLive = rawLive.map((k) => decryptKhanawalFields(k, { includeKyc: false }));
  return { allLive, dbCities, allActiveAds };
}

/**
 * Refresh the catalog snapshot using single-flight coalescing.
 * Inside a cluster worker, delegates to the Primary process so N workers only hit the DB once.
 */
async function refreshCatalogSnapshot(prisma) {
  if (catalogInFlight) return catalogInFlight;

  catalogInFlight = (async () => {
    try {
      let fresh = null;
      if (cluster.isWorker && typeof process.send === 'function') {
        try {
          fresh = await requestSnapshotFromPrimary(15000);
        } catch {
          fresh = null;
        }
      }
      if (!fresh) {
        fresh = await fetchCatalogFromDb(prisma);
      }
      seedCatalogSnapshot(fresh);
      return fresh;
    } finally {
      catalogInFlight = null;
    }
  })();

  return catalogInFlight;
}

/**
 * Single-flight 30s Stale-While-Revalidate in-memory snapshot for public LIVE kitchens, cities, and ads.
 * Warm snapshots return in 0ms while refreshing silently in the background once past soft TTL.
 */
async function getLiveCatalogSnapshot(prisma) {
  const now = Date.now();
  if (catalogSnapshot && now < catalogExpiresAt) {
    return catalogSnapshot;
  }
  if (catalogSnapshot && now < catalogHardExpiresAt) {
    if (!catalogInFlight) {
      refreshCatalogSnapshot(prisma).catch(() => {});
    }
    return catalogSnapshot;
  }
  return refreshCatalogSnapshot(prisma);
}

/**
 * Single-flight 30s Stale-While-Revalidate bounded LRU cache for individual shop detail lookups.
 */
async function getKitchenDetailCached(cacheKey, loaderFn) {
  const now = Date.now();
  const cached = detailCache.get(cacheKey);
  if (cached && now < cached.expiresAt) {
    detailCache.delete(cacheKey);
    detailCache.set(cacheKey, cached);
    return cached.value;
  }

  const refresh = () => {
    if (detailInFlight.has(cacheKey)) {
      return detailInFlight.get(cacheKey);
    }
    const p = (async () => {
      try {
        const value = await loaderFn();
        if (value) {
          if (detailCache.size >= MAX_DETAIL_ENTRIES) {
            const oldestKey = detailCache.keys().next().value;
            if (oldestKey !== undefined) detailCache.delete(oldestKey);
          }
          const ts = Date.now();
          detailCache.set(cacheKey, {
            expiresAt: ts + DETAIL_TTL_MS,
            hardExpiresAt: ts + DETAIL_HARD_TTL_MS,
            value,
          });
        }
        return value;
      } finally {
        detailInFlight.delete(cacheKey);
      }
    })();
    detailInFlight.set(cacheKey, p);
    return p;
  };

  if (cached && now < cached.hardExpiresAt) {
    refresh().catch(() => {});
    return cached.value;
  }

  return refresh();
}

function getPublicResponseCached(key) {
  const entry = responseCache.get(key);
  if (!entry) return null;
  const now = Date.now();
  if (entry.hardExpiresAt <= now) {
    responseCache.delete(key);
    return null;
  }
  responseCache.delete(key);
  responseCache.set(key, entry);
  return {
    ...entry,
    isStale: entry.expiresAt <= now,
  };
}

function setPublicResponseCached(key, entry) {
  if (!key || !entry) return;
  if (responseCache.size >= MAX_RESPONSE_ENTRIES) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey !== undefined) responseCache.delete(oldestKey);
  }
  const now = Date.now();
  responseCache.set(key, {
    ...entry,
    expiresAt: now + RESPONSE_TTL_MS,
    hardExpiresAt: now + RESPONSE_HARD_TTL_MS,
  });
}

function getPublicResponseInFlight(key) {
  return responseInFlight.get(key) || null;
}

function beginPublicResponseInFlight(key) {
  let settled = false;
  let resolveFn = null;
  const promise = new Promise((resolve) => {
    resolveFn = resolve;
  });
  const timer = setTimeout(() => {
    finish(null);
  }, 12000);
  if (typeof timer.unref === 'function') timer.unref();

  const finish = (entry = null) => {
    if (settled) return;
    settled = true;
    clearTimeout(timer);
    if (responseInFlight.get(key) === promise) {
      responseInFlight.delete(key);
    }
    resolveFn(entry);
  };

  responseInFlight.set(key, promise);
  return { promise, finish };
}

/**
 * Clear public catalog, detail, and serialized HTTP caches whenever admin/vendor/review writes occur.
 */
function invalidateCatalogCache({ fromCluster = false } = {}) {
  catalogSnapshot = null;
  catalogExpiresAt = 0;
  catalogHardExpiresAt = 0;
  detailCache.clear();
  responseCache.clear();

  if (!fromCluster && cluster.isWorker && typeof process.send === 'function') {
    process.send({ type: 'INVALIDATE_CATALOG' });
  }
}

module.exports = {
  getLiveCatalogSnapshot,
  refreshCatalogSnapshot,
  seedCatalogSnapshot,
  getKitchenDetailCached,
  getPublicResponseCached,
  setPublicResponseCached,
  getPublicResponseInFlight,
  beginPublicResponseInFlight,
  invalidateCatalogCache,
};
