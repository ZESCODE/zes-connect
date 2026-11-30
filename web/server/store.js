// Minimal JSON-file document store with atomic writes (tmp + rename).
// Self-host friendly: no external database required. Set ZES_CONNECT_DATA_DIR
// to change where data lives (default: <web>/data).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const DATA_DIR = process.env.ZES_CONNECT_DATA_DIR || path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'data');
const DB_PATH = path.join(DATA_DIR, 'db.json');
const SECRET_PATH = path.join(DATA_DIR, '.secret');

export function ensureDir() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

export function getSecret() {
  ensureDir();
  if (process.env.ZES_CONNECT_SECRET) return process.env.ZES_CONNECT_SECRET;
  try {
    const existing = fs.readFileSync(SECRET_PATH, 'utf8').trim();
    if (existing.length >= 32) return existing;
  } catch { /* create below */ }
  const secret = crypto.randomBytes(48).toString('hex');
  fs.writeFileSync(SECRET_PATH, secret, { mode: 0o600 });
  return secret;
}

export function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function newId(prefix = 'id') {
  return `${prefix}_${crypto.randomBytes(9).toString('hex')}`;
}

function defaultDb() {
  return {
    version: 1,
    users: [],
    sessions: [],
    devices: [],
    deviceTokens: [],
    deviceCodes: [],
    aiClients: [],
    activity: [],
    commands: [],
    config: [],
    feedback: [],
  };
}

export function loadDb() {
  ensureDir();
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    const db = JSON.parse(raw);
    return { ...defaultDb(), ...db };
  } catch {
    return defaultDb();
  }
}

export function saveDb(db) {
  ensureDir();
  // Retention: keep the newest N activity rows.
  const keep = Number(process.env.ZES_CONNECT_ACTIVITY_KEEP || 1000);
  if (Array.isArray(db.activity) && db.activity.length > keep) {
    db.activity = db.activity.slice(-keep);
  }
  const tmp = `${DB_PATH}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_PATH);
}

// Synchronous mutation helper — fine for the expected load of a self-hosted dashboard.
export function withDb(fn) {
  const db = loadDb();
  const result = fn(db);
  saveDb(db);
  return result;
}

export function readDb(fn) {
  return fn(loadDb());
}

// Seed the demo environment exactly once (flagged inside db.meta).
export function maybeSeed(seedFn) {
  const db = loadDb();
  if (db.meta?.seeded) return false;
  seedFn(db);
  db.meta = { ...(db.meta || {}), seeded: true, seededAt: new Date().toISOString() };
  saveDb(db);
  return true;
}
