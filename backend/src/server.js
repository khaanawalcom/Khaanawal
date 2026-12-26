const express = require('express');
const cors = require('cors');
const { loadLocalEnv } = require('./lib/localEnv');

loadLocalEnv();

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

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'khanawal-backend', timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/khanawals', khanawalRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/vendor', vendorRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/translate', translateRoutes);
app.use('/api/notifications', notificationRoutes);

if (require.main === module) {
  startNotificationWorker();
  app.listen(PORT, () => {
    console.log(`Khanawal backend running on http://localhost:${PORT}`);
  });
}

module.exports = app;
