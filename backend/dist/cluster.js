const cluster = require('node:cluster');
const os = require('node:os');
const http = require('node:http');
const { loadLocalEnv } = require('./lib/localEnv');

loadLocalEnv();

if (cluster.isPrimary) {
  const prisma = require('./lib/prisma');
  const {
    refreshCatalogSnapshot,
    invalidateCatalogCache,
  } = require('./lib/catalogCache');

  const cpuCount =
    typeof os.availableParallelism === 'function' ? os.availableParallelism() : os.cpus().length;
  // On Windows, multi-process cluster socket sharing (SCHED_NONE) can stall bursts; Linux uses true round-robin workers.
  const defaultWorkers = process.platform === 'win32' ? 1 : Math.min(cpuCount || 2, 4);
  const maxWorkers = Math.max(1, Math.min(Number(process.env.WEB_CONCURRENCY) || defaultWorkers, 8));
  console.log(`[Cluster] Primary ${process.pid} starting ${maxWorkers} load-balanced worker(s)...`);

  let latestSnapshot = null;

  const broadcastSnapshot = (snapshot) => {
    if (!snapshot) return;
    latestSnapshot = snapshot;
    for (const id of Object.keys(cluster.workers || {})) {
      const w = cluster.workers[id];
      if (w && w.isConnected()) {
        w.send({ type: 'CATALOG_SNAPSHOT', snapshot });
      }
    }
  };

  const warmAndBroadcast = async () => {
    try {
      const snap = await refreshCatalogSnapshot(prisma);
      broadcastSnapshot(snap);
      return snap;
    } catch (err) {
      console.warn('[Cluster] Primary catalog refresh warning:', err?.message || err);
      return null;
    }
  };

  // Pre-warm single DB snapshot once in Primary and keep all workers warm in background
  warmAndBroadcast();
  const refreshTimer = setInterval(() => {
    warmAndBroadcast();
  }, 25000);
  if (typeof refreshTimer.unref === 'function') refreshTimer.unref();

  const wireWorkerMessages = (worker) => {
    worker.on('online', () => {
      if (latestSnapshot && worker.isConnected()) {
        worker.send({ type: 'CATALOG_SNAPSHOT', snapshot: latestSnapshot });
      }
    });

    worker.on('message', async (msg) => {
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'GET_CATALOG_SNAPSHOT') {
        try {
          const snap = await refreshCatalogSnapshot(prisma);
          latestSnapshot = snap;
          if (worker.isConnected()) {
            worker.send({
              type: 'CATALOG_SNAPSHOT_REPLY',
              requestId: msg.requestId,
              snapshot: snap,
            });
          }
        } catch (err) {
          if (worker.isConnected()) {
            worker.send({
              type: 'CATALOG_SNAPSHOT_REPLY',
              requestId: msg.requestId,
              error: err?.message || 'Catalog fetch failed',
            });
          }
        }
      } else if (msg.type === 'INVALIDATE_CATALOG') {
        latestSnapshot = null;
        invalidateCatalogCache({ fromCluster: true });
        for (const id of Object.keys(cluster.workers || {})) {
          const w = cluster.workers[id];
          if (w && w.id !== worker.id && w.isConnected()) {
            w.send({ type: 'INVALIDATE_CATALOG' });
          }
        }
        warmAndBroadcast();
      }
    });
  };

  for (let i = 0; i < maxWorkers; i++) {
    const w = cluster.fork({ CLUSTER_WORKER_INDEX: String(i) });
    wireWorkerMessages(w);
  }

  cluster.on('exit', (worker, code, signal) => {
    console.warn(`[Cluster] Worker ${worker.process.pid} exited (${signal || code}), respawning...`);
    const w = cluster.fork({ CLUSTER_WORKER_INDEX: String(worker.id) });
    wireWorkerMessages(w);
  });
} else {
  const app = require('./server');
  const { startNotificationWorker } = require('./lib/notificationQueue');

  let PORT = Number(process.env.PORT) || 4000;
  if (process.env.COMPOSER_DB_URL) {
    const service = require('./service.mjs').default;
    PORT = service.port();
  }

  // Run background Twilio retry worker only on primary worker 0 to prevent duplicate job execution
  if (process.env.CLUSTER_WORKER_INDEX === '0') {
    startNotificationWorker();
  }

  const server = http.createServer(app);
  server.keepAliveTimeout = 65000;
  server.headersTimeout = 66000;
  server.maxConnections = 10000;
  server.listen({ port: PORT, backlog: 2048 }, () => {
    console.log(`[Cluster] Worker ${process.pid} listening on http://localhost:${PORT}`);
  });
}
