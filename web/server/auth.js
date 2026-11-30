// Authentication helpers: scrypt password hashing, HMAC-signed session tokens,
// bearer auth middleware for sessions, device agents, and AI clients.
import crypto from 'node:crypto';
import { getSecret, sha256, newId, loadDb, saveDb } from './store.js';

export const SESSION_TTL_MS = 30 * 24 * 3600 * 1000; // 30 days
export const DEVICE_CODE_TTL_MS = 15 * 60 * 1000;    // 15 minutes
export const DEVICE_CODE_INTERVAL_S = 5;

/* ---------- passwords ---------- */
export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 }).toString('hex');
  return `scrypt$${salt}$${hash}`;
}
export function verifyPassword(password, stored) {
  try {
    const [scheme, salt, hash] = String(stored).split('$');
    if (scheme !== 'scrypt') return false;
    const candidate = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
    const expected = Buffer.from(hash, 'hex');
    return candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected);
  } catch {
    return false;
  }
}

/* ---------- token sign/verify (payload.signature) ---------- */
function b64url(buf) { return Buffer.from(buf).toString('base64url'); }
function sign(data) { return crypto.createHmac('sha256', getSecret()).update(data).digest('base64url'); }

export function issueSessionToken(userId) {
  const exp = Date.now() + SESSION_TTL_MS;
  const payload = b64url(JSON.stringify({ sub: userId, exp, nonce: crypto.randomBytes(8).toString('hex') }));
  return `${payload}.${sign(payload)}`;
}
export function verifySignedToken(token) {
  const dot = String(token || '').lastIndexOf('.');
  if (dot < 1) return null;
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = sign(payload);
  const a = Buffer.from(sig), b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data.sub || Date.now() > data.exp) return null;
    return data;
  } catch {
    return null;
  }
}

export function randomToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('base64url');
}

/* ---------- sessions ---------- */
export function createSession(userId) {
  const db = loadDb();
  const token = issueSessionToken(userId);
  db.sessions.push({ id: newId('sess'), userId, tokenHash: sha256(token), createdAt: new Date().toISOString(), expiresAt: Date.now() + SESSION_TTL_MS });
  saveDb(db);
  return token;
}
export function destroySession(token) {
  const db = loadDb();
  db.sessions = db.sessions.filter((s) => s.tokenHash !== sha256(token));
  saveDb(db);
}
export function sessionUser(req) {
  const token = bearerToken(req);
  if (!token) return null;
  const payload = verifySignedToken(token);
  if (!payload) return null;
  const db = loadDb();
  const session = db.sessions.find((s) => s.tokenHash === sha256(token));
  if (!session || session.expiresAt < Date.now()) return null;
  const user = db.users.find((u) => u.id === payload.sub);
  if (!user) return null;
  return { user, token };
}
export function bearerToken(req) {
  const header = req.headers.authorization || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}
export function requireSession(req, res, next) {
  const found = sessionUser(req);
  if (!found) return res.status(401).json({ error: 'Not signed in' });
  req.user = found.user;
  req.sessionToken = found.token;
  next();
}

/* ---------- device tokens (for paired machines) ---------- */
export function createDeviceToken(deviceId) {
  const db = loadDb();
  const token = `zdc_${randomToken(32)}`;
  db.deviceTokens.push({ id: newId('dvt'), deviceId, tokenHash: sha256(token), createdAt: new Date().toISOString(), revokedAt: null });
  saveDb(db);
  return token;
}
export function deviceFromToken(req) {
  const token = bearerToken(req);
  if (!token) return null;
  const db = loadDb();
  const record = db.deviceTokens.find((t) => t.tokenHash === sha256(token) && !t.revokedAt);
  if (!record) return null;
  const device = db.devices.find((d) => d.id === record.deviceId);
  if (!device) return null;
  return { device, record };
}
export function requireDevice(req, res, next) {
  const found = deviceFromToken(req);
  if (!found) return res.status(401).json({ error: 'Invalid device token' });
  req.device = found.device;
  next();
}

/* ---------- AI client tokens (OAuth-ish grants) ---------- */
export function createAiClientGrant(userId, client, scopes = ['tools:execute']) {
  const db = loadDb();
  const token = `zca_${randomToken(32)}`;
  const grant = { id: newId('aic'), userId, client, scopes, tokenHash: sha256(token), createdAt: new Date().toISOString(), lastUsedAt: null };
  db.aiClients.push(grant);
  saveDb(db);
  return { grant, token };
}
export function aiClientFromToken(req) {
  const token = bearerToken(req);
  if (!token) return null;
  const db = loadDb();
  const grant = db.aiClients.find((c) => c.tokenHash === sha256(token));
  if (!grant) return null;
  grant.lastUsedAt = new Date().toISOString();
  saveDb(db);
  return grant;
}

/* ---------- user code (device flow) ---------- */
export function generateUserCode() {
  // Unambiguous alphabet: no 0/O/1/I/L
  const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let raw = '';
  for (let i = 0; i < 8; i++) raw += alphabet[crypto.randomInt(alphabet.length)];
  return `${raw.slice(0, 4)}-${raw.slice(4)}`;
}
export function normalizeUserCode(code) {
  return String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}
