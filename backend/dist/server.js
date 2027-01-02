const express = require('express');
const cors = require('cors');
const zlib = require('node:zlib');
const { loadLocalEnv } = require('./lib/localEnv');

loadLocalEnv();

const {
  invalidateCatalogCache,
  getLiveCatalogSnapshot,
  getPublicResponseCached,
  setPublicResponseCached,
  getPublicResponseInFlight,
  beginPublicResponseInFlight,
} = require('./lib/catalogCache');
const prisma = require('./lib/prisma');
const authRoutes = require('./routes/auth');
const khanawalRoutes = require('./routes/khanawals');
const orderRoutes = require('./routes/orders');
const vendorRoutes = require('./routes/vendor');
const reviewRoutes = require('./routes/reviews');
const adminRoutes = require('./routes/admin');
const paymentRoutes = require('./routes/payments');
const translateRoutes = require('./routes/translate');
const notificationRoutes = require('./routes/notifications');
const { startNotificationWorker } = require('./lib/notificationQueue');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
let PORT = Number(process.env.PORT) || 4000;
if (process.env.COMPOSER_DB_URL) {
  const service = require('./service.mjs').default;
  PORT = service.port();
}

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (
    req.path.startsWith('/api/auth') ||
    req.path.startsWith('/api/admin') ||
    req.path.startsWith('/api/vendor') ||
    req.path.startsWith('/api/orders')
  ) {
    res.setHeader('Cache-Control', 'no-store');
  }
  next();
});
app.use(cors());
app.use(express.urlencoded({ extended: false }));
app.use(express.json({ limit: '10mb' }));

const isCacheablePublicRead = (req) =>
  req.method === 'GET' &&
  req.path.startsWith('/api/khanawals') &&
  !req.path.startsWith('/api/khanawals/resolve-gmb') &&
  !req.path.startsWith('/api/khanawals/reverse-geocode') &&
  !req.path.startsWith('/api/khanawals/places-autocomplete') &&
  !req.path.startsWith('/api/khanawals/place-details');

const sendCachedEntry = (acceptsGzip, res, entry) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (entry.cacheControl) {
    res.setHeader('Cache-Control', entry.cacheControl);
  }
  res.setHeader('Vary', 'Accept-Encoding');
  if (acceptsGzip && entry.gzipBuf) {
    res.setHeader('Content-Encoding', 'gzip');
    return res.status(200).end(entry.gzipBuf);
  }
  return res.status(200).end(entry.rawBuf);
};

// Fast pre-compressed public GET response cache + single-flight coalescing + gzip compression
app.use((req, res, next) => {
  const accept = String(req.headers['accept-encoding'] || '');
  const acceptsGzip = accept.includes('gzip');
  const cacheableRead = isCacheablePublicRead(req);
  let inflightTracker = null;

  if (cacheableRead) {
    const cacheKey = req.originalUrl;
    const cached = getPublicResponseCached(cacheKey);
    const activeLeader = getPublicResponseInFlight(cacheKey);

    if (cached && !cached.isStale) {
      return sendCachedEntry(acceptsGzip, res, cached);
    }

    if (cached && cached.isStale) {
      if (!activeLeader) {
        // Serve stale immediately in 0ms while THIS request does not block: actually spawn background?
        // Better: let first caller refresh in-flight ONLY? No — if caller IS fast, let follower take stale!
        // Here: first caller becomes background-equivalent or serve stale to everyone after spawning nothing?
        // Even cleaner: if cached.isStale and !activeLeader, let THIS caller refresh once and future stale callers get stale immediately!
        // Wait: if we just serve stale to everyone except one, simplest is serve cached while !activeLeader becomes leader ONLY when needed —
        // Actually if we serve cached immediately ONLY when activeLeader exists, and when !activeLeader let 1 request refresh ->
        // No! Why make EVEN 1 user wait if they don't have to? Only miss without cached blocks; wait: without self-HTTP call, letting 1 request refresh is fine (<200ms) while ALL other concurrent users get cached.isStale in 0ms!
        inflightTracker = beginPublicResponseInFlight(cacheKey);
      } else {
        return sendCachedEntry(acceptsGzip, res, cached);
      }
    } else if (activeLeader) {
      activeLeader.then((entry) => {
        if (res.headersSent || res.destroyed) return;
        if (entry) {
          sendCachedEntry(acceptsGzip, res, entry);
          return;
        }
        next();
      });
      return;
    } else {
      inflightTracker = beginPublicResponseInFlight(cacheKey);
    }
  }

  if (inflightTracker) {
    res.on('close', () => inflightTracker.finish(null));
  }

  if (!acceptsGzip && !cacheableRead) return next();

  const origJson = res.json.bind(res);
  res.json = (body) => {
    const jsonStr = JSON.stringify(body);
    if (!jsonStr || res.headersSent) {
      if (inflightTracker) inflightTracker.finish(null);
      return origJson(body);
    }
    const rawBuf = Buffer.from(jsonStr, 'utf8');
    const shouldCompress = rawBuf.length >= 1024;
    const shouldStoreCache = cacheableRead && res.statusCode === 200;

    if (!shouldCompress && !shouldStoreCache) {
      if (inflightTracker) inflightTracker.finish(null);
      return origJson(body);
    }

    const sendRaw = () => {
      const entry = {
        rawBuf,
        gzipBuf: null,
        cacheControl: res.getHeader('Cache-Control') || 'public, max-age=15, stale-while-revalidate=30',
      };
      if (shouldStoreCache) {
        setPublicResponseCached(req.originalUrl, entry);
      }
      if (inflightTracker) inflightTracker.finish(shouldStoreCache ? entry : null);
      return res.headersSent ? res : origJson(body);
    };

    if (!shouldCompress) {
      return sendRaw();
    }

    zlib.gzip(rawBuf, (err, compressed) => {
      if (err || res.headersSent) {
        if (inflightTracker) inflightTracker.finish(null);
        return res.headersSent ? res : origJson(body);
      }
      const entry = {
        rawBuf,
        gzipBuf: compressed,
        cacheControl: res.getHeader('Cache-Control') || 'public, max-age=15, stale-while-revalidate=30',
      };
      if (shouldStoreCache) {
        setPublicResponseCached(req.originalUrl, entry);
      }
      if (inflightTracker) inflightTracker.finish(shouldStoreCache ? entry : null);
      if (acceptsGzip) {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Vary', 'Accept-Encoding');
        return res.send(compressed);
      }
      return origJson(body);
    });
    return res;
  };
  next();
});

// Automatically invalidate cached public catalog/detail responses on successful mutations
const invalidateOnWrite = (req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.on('finish', () => {
      if (res.statusCode < 400) invalidateCatalogCache();
    });
  }
  next();
};

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'khanawal-backend', timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/khanawals', khanawalRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/vendor', invalidateOnWrite, vendorRoutes);
app.use('/api/reviews', invalidateOnWrite, reviewRoutes);
app.use('/api/admin', invalidateOnWrite, adminRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/translate', translateRoutes);
app.use('/api/notifications', notificationRoutes);

if (require.main === module) {
  startNotificationWorker();
  getLiveCatalogSnapshot(prisma).catch(() => {});
  const server = app.listen({ port: PORT, backlog: 2048 }, () => {
    console.log(`Khanawal backend running on http://localhost:${PORT}`);
  });
  server.keepAliveTimeout = 65000;
  server.headersTimeout = 66000;
  server.maxConnections = 10000;
}

module.exports = app;
