// zes-connect dashboard server — one process, everything included.
//   npm run build   (once, builds the React UI into web/dist)
//   npm start       (serves UI + /api + /mcp on PORT, default 8787)
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildRouter } from './routes.js';
import { handleMcp } from './mcp.js';
import { loadDb, saveDb } from './store.js';
import { seedIfEmpty } from './seed.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.join(__dirname, '..', 'dist');
const PORT = Number(process.env.PORT || 8787);

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', true);

// Security headers (CSP: self + inline styles; no external origins needed anywhere)
app.use((req, res, next) => {
  res.setHeader('x-content-type-options', 'nosniff');
  res.setHeader('x-frame-options', 'DENY');
  res.setHeader('referrer-policy', 'strict-origin-when-cross-origin');
  res.setHeader('permissions-policy', 'camera=(), microphone=(), geolocation=()');
  if (req.path.startsWith('/api') || req.path === '/mcp') {
    res.setHeader('cache-control', 'no-store');
  } else {
    res.setHeader('content-security-policy', "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'");
  }
  next();
});

// Naive per-IP rate limit for auth endpoints (defense in depth behind your proxy too)
const hits = new Map();
app.use('/api/auth/', (req, res, next) => {
  const key = req.ip || 'unknown';
  const now = Date.now();
  const windowMs = 5 * 60_000;
  const entry = hits.get(key) || { count: 0, reset: now + windowMs };
  if (now > entry.reset) { entry.count = 0; entry.reset = now + windowMs; }
  entry.count += 1;
  hits.set(key, entry);
  if (entry.count > 60) return res.status(429).json({ error: 'Too many attempts — try again later' });
  next();
});

// MCP endpoint (AI clients connect here)
app.post('/mcp', express.json({ limit: '2mb' }), (req, res) => {
  handleMcp(req, res).catch((err) => {
    console.error('[mcp] error:', err);
    if (!res.headersSent) res.status(500).json({ jsonrpc: '2.0', error: { code: -32603, message: 'Internal error' }, id: null });
  });
});

// JSON API
app.use('/api', express.json({ limit: '1mb' }), buildRouter());

// Static UI + SPA fallback
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR, { maxAge: '1h', index: false }));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api') || req.path === '/mcp') return next();
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
} else {
  app.get('/', (_req, res) => res.status(503).send('UI not built yet — run `npm run build` in web/ first.'));
}

// 404 for unknown API routes
app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));

// Simulated demo devices "phone home" so the dashboard stays alive.
const sweeper = setInterval(() => {
  const db = loadDb();
  let touched = false;
  for (const d of db.devices) {
    if (d.simulate) { d.lastSeen = new Date().toISOString(); touched = true; }
  }
  if (touched) saveDb(db);
}, 30_000);
sweeper.unref();

const server = app.listen(PORT, '0.0.0.0', () => {
  ensureSeeded();
  console.log(`zes-connect web listening on http://0.0.0.0:${PORT}`);
  console.log(`  dashboard:  http://localhost:${PORT}/app`);
  console.log(`  mcp endpoint: http://localhost:${PORT}/mcp`);
  if (process.env.ZES_CONNECT_SEED_DEMO !== '0') {
    console.log(`  demo login: demo@connect.zes.codes / ${process.env.ZES_CONNECT_DEMO_PASSWORD || 'demo1234'}`);
  }
});

function ensureSeeded() {
  const db = loadDb();
  if (seedIfEmpty(db)) { saveDb(db); console.log('Seeded demo data (ZES_CONNECT_SEED_DEMO=0 to disable)'); }
}

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => { console.log(`\n${signal} received — shutting down`); server.close(() => process.exit(0)); setTimeout(() => process.exit(0), 3000).unref(); });
}
