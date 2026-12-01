// All /api routes for the zes-connect dashboard.
// Security model: connected AI clients and devices are credentials.
// - Session tokens: HMAC-signed, stored hashed, revocable.
// - Device tokens: random, hashed at rest, revocable per device.
// - AI client tokens: random, hashed at rest, scoped to tools:execute.
import express from 'express';
import { loadDb, saveDb, newId, sha256 } from './store.js';
import {
  hashPassword, verifyPassword, createSession, destroySession, requireSession, requireDevice,
  createDeviceToken, createAiClientGrant, generateUserCode, normalizeUserCode,
  DEVICE_CODE_TTL_MS, DEVICE_CODE_INTERVAL_S,
} from './auth.js';
import { seedIfEmpty } from './seed.js';
import { searchPrompts } from './prompts.js';
import { isOnline, execToolDb, logActivityDb } from './device-exec.js';

export function buildRouter() {
  const router = express.Router();
  const seedDb = loadDb();
  if (seedIfEmpty(seedDb)) saveDb(seedDb);

  const publicUser = (u) => ({ id: u.id, email: u.email, plan: u.plan, mfaEnabled: !!u.mfaEnabled, createdAt: u.createdAt });

  const logActivity = logActivityDb;
  const execTool = execToolDb;

  /* ============ health ============ */
  router.get('/health', (_req, res) => res.json({ ok: true, service: 'zes-connect-web', version: '1.0.0', uptimeSec: Math.round(process.uptime()) }));

  /* ============ auth ============ */
  const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || ''));

  router.post('/auth/signup', (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!isEmail(email)) return res.status(400).json({ error: 'Enter a valid email address' });
    if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });
    const db = loadDb();
    if (db.users.some((u) => u.email === email)) return res.status(409).json({ error: 'An account with this email already exists' });
    const user = { id: newId('usr'), email, passwordHash: hashPassword(password), mfaEnabled: false, plan: 'community', createdAt: new Date().toISOString() };
    db.users.push(user);
    saveDb(db);
    const token = createSession(user.id);
    res.status(201).json({ token, user: publicUser(user) });
  });

  router.post('/auth/login', (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const db = loadDb();
    const user = db.users.find((u) => u.email === email);
    if (!user || !verifyPassword(password, user.passwordHash)) return res.status(401).json({ error: 'Invalid email or password' });
    const token = createSession(user.id);
    res.json({ token, user: publicUser(user) });
  });

  router.post('/auth/demo', (_req, res) => {
    const db = loadDb();
    const user = db.users.find((u) => u.email === 'demo@connect.zes.codes');
    if (!user) return res.status(404).json({ error: 'Demo account is disabled (ZES_CONNECT_SEED_DEMO=0)' });
    const token = createSession(user.id);
    res.json({ token, user: publicUser(user) });
  });

  router.get('/auth/me', requireSession, (req, res) => res.json(publicUser(req.user)));

  router.post('/auth/logout', requireSession, (req, res) => {
    destroySession(req.sessionToken);
    res.json({ ok: true });
  });

  router.post('/auth/mfa', requireSession, (req, res) => {
    const enabled = !!req.body?.enabled;
    const db = loadDb();
    const user = db.users.find((u) => u.id === req.user.id);
    user.mfaEnabled = enabled;
    saveDb(db);
    res.json({ user: publicUser(user) });
  });

  /* ============ OAuth 2.0 device authorization grant ============ */
  // 1) A device agent asks for a code.
  router.post('/auth/device/code', (req, res) => {
    const deviceName = String(req.body?.device_name || req.body?.client_name || 'zes-connect device').slice(0, 80);
    const db = loadDb();
    // Drop expired codes while we are here.
    db.deviceCodes = db.deviceCodes.filter((c) => c.expiresAt > Date.now());
    const deviceCode = `zdc_${generateUserCode().replace('-', '')}${generateUserCode().replace('-', '')}`.slice(0, 40);
    const userCode = generateUserCode();
    db.deviceCodes.push({
      deviceCodeHash: sha256(deviceCode),
      userCode: normalizeUserCode(userCode),
      userCodeDisplay: userCode,
      deviceName,
      createdAt: Date.now(),
      expiresAt: Date.now() + DEVICE_CODE_TTL_MS,
      interval: DEVICE_CODE_INTERVAL_S,
      status: 'pending',
      userId: null,
    });
    saveDb(db);
    const verificationBase = process.env.ZES_CONNECT_BASE_URL || `${req.protocol}://${req.get('host')}`;
    res.status(201).json({
      device_code: deviceCode,
      user_code: userCode,
      verification_uri: `${verificationBase}/app/verify`,
      verification_uri_complete: `${verificationBase}/app/verify?code=${userCode}`,
      expires_in: Math.floor(DEVICE_CODE_TTL_MS / 1000),
      interval: DEVICE_CODE_INTERVAL_S,
    });
  });

  // 2) The signed-in user approves the code in the dashboard.
  router.post('/auth/device/authorize', requireSession, (req, res) => {
    const code = normalizeUserCode(req.body?.user_code);
    if (code.length < 6) return res.status(400).json({ error: 'Enter the full code shown by your device' });
    const db = loadDb();
    const record = db.deviceCodes.find((c) => c.userCode === code && c.expiresAt > Date.now() && c.status === 'pending');
    if (!record) return res.status(404).json({ error: 'Code not found or expired — run the agent again' });
    record.status = 'authorized';
    record.userId = req.user.id;
    saveDb(db);
    res.json({ ok: true, device_name: record.deviceName });
  });

  // 3) The agent polls until approved, then receives its scoped token.
  router.post('/auth/device/token', (req, res) => {
    const deviceCode = String(req.body?.device_code || '');
    const db = loadDb();
    const record = db.deviceCodes.find((c) => c.deviceCodeHash === sha256(deviceCode));
    if (!record) return res.status(400).json({ error: 'invalid_grant' });
    if (record.expiresAt <= Date.now()) return res.status(400).json({ error: 'expired_token' });
    if (record.status === 'pending') {
      res.set('retry-after', String(record.interval || DEVICE_CODE_INTERVAL_S));
      return res.status(400).json({ error: 'authorization_pending', interval: record.interval || DEVICE_CODE_INTERVAL_S });
    }
    if (record.status === 'authorized') {
      record.status = 'consumed';
      const device = {
        id: newId('dev'),
        userId: record.userId,
        name: record.deviceName || 'zes-connect device',
        platform: 'unknown',
        agentVersion: null,
        createdAt: new Date().toISOString(),
        lastSeen: new Date().toISOString(),
        simulate: false,
        calls: 0,
        createdBy: 'device-flow',
      };
      db.devices.push(device);
      saveDb(db);
      const accessToken = createDeviceToken(device.id);
      return res.json({ access_token: accessToken, token_type: 'Bearer', scope: 'device:agent', device: { id: device.id, name: device.name } });
    }
    return res.status(400).json({ error: 'invalid_grant' });
  });

  /* ============ devices ============ */
  router.get('/devices', requireSession, (req, res) => {
    const db = loadDb();
    const mine = db.devices.filter((d) => d.userId === req.user.id);
    const devices = mine.map((d) => ({ ...d, online: isOnline(d) })).sort((a, b) => Number(isOnline(b)) - Number(isOnline(a)) || a.name.localeCompare(b.name));
    res.json({ devices });
  });

  router.post('/devices/:id/exec', requireSession, (req, res) => {
    const tool = String(req.body?.tool || '');
    const db = loadDb();
    const device = db.devices.find((d) => d.id === req.params.id && d.userId === req.user.id);
    if (!device) return res.status(404).json({ error: 'Device not found' });
    const result = execTool(db, req.user, device, tool);
    saveDb(db);
    if (!result.ok) return res.status(result.status || 400).json({ error: result.error });
    res.json(result);
  });

  router.delete('/devices/:id', requireSession, (req, res) => {
    const db = loadDb();
    const device = db.devices.find((d) => d.id === req.params.id && d.userId === req.user.id);
    if (!device) return res.status(404).json({ error: 'Device not found' });
    db.devices = db.devices.filter((d) => d.id !== device.id);
    for (const t of db.deviceTokens) if (t.deviceId === device.id) t.revokedAt = new Date().toISOString();
    db.commands = db.commands.filter((c) => c.deviceId !== device.id);
    saveDb(db);
    res.json({ ok: true });
  });

  router.post('/devices/revoke-all', requireSession, (req, res) => {
    const db = loadDb();
    const mine = db.devices.filter((d) => d.userId === req.user.id);
    const ids = new Set(mine.map((d) => d.id));
    db.devices = db.devices.filter((d) => d.userId !== req.user.id);
    for (const t of db.deviceTokens) if (ids.has(t.deviceId) && !t.revokedAt) t.revokedAt = new Date().toISOString();
    db.commands = db.commands.filter((c) => !ids.has(c.deviceId));
    const revokedClients = db.aiClients.filter((c) => c.userId === req.user.id).length;
    db.aiClients = db.aiClients.filter((c) => c.userId !== req.user.id);
    saveDb(db);
    res.json({ revoked: ids.size, revokedClients });
  });

  /* ============ device agent API (bearer = device token) ============ */
  router.post('/agent/heartbeat', requireDevice, (req, res) => {
    const db = loadDb();
    const device = db.devices.find((d) => d.id === req.device.id);
    device.lastSeen = new Date().toISOString();
    if (req.body?.platform) device.platform = String(req.body.platform).slice(0, 80);
    if (req.body?.agentVersion) device.agentVersion = String(req.body.agentVersion).slice(0, 40);
    if (req.body?.name && device.name === 'zes-connect device') device.name = String(req.body.name).slice(0, 80);
    saveDb(db);
    res.json({ ok: true, serverTime: new Date().toISOString() });
  });

  router.get('/agent/commands', requireDevice, (req, res) => {
    const db = loadDb();
    const pending = db.commands.filter((c) => c.deviceId === req.device.id && c.status === 'pending');
    for (const c of pending) c.status = 'delivered';
    saveDb(db);
    res.json({ commands: pending.map((c) => ({ id: c.id, tool: c.tool, payload: c.payload })) });
  });

  router.post('/agent/commands/:id/result', requireDevice, (req, res) => {
    const db = loadDb();
    const command = db.commands.find((c) => c.id === req.params.id && c.deviceId === req.device.id);
    if (!command) return res.status(404).json({ error: 'Command not found' });
    command.status = 'done';
    command.result = { ok: !!req.body?.ok, output: String(req.body?.output || '').slice(0, 2000), error: req.body?.error ? String(req.body.error).slice(0, 500) : null, durationMs: Number.isFinite(Number(req.body?.durationMs)) ? Number(req.body?.durationMs) : null };
    command.finishedAt = new Date().toISOString();
    if (command.tool === 'shutdown_agent' && req.body?.ok) {
      const device = db.devices.find((d) => d.id === command.deviceId);
      if (device) device.simulate = false;
    }
    logActivity(db, {
      userId: command.userId,
      deviceId: command.deviceId,
      deviceName: req.device.name,
      tool: command.tool,
      status: req.body?.ok ? 'success' : 'error',
      durationMs: command.result.durationMs,
      summary: req.body?.ok ? 'via agent' : command.result.error || 'agent error',
    });
    const device = db.devices.find((d) => d.id === command.deviceId);
    if (device) { device.calls += 1; device.lastSeen = new Date().toISOString(); }
    saveDb(db);
    res.json({ ok: true });
  });

  /* ============ activity & usage ============ */
  router.get('/activity', requireSession, (req, res) => {
    const limit = Math.min(Number(req.query.limit) || 50, 200);
    const tool = req.query.tool;
    const status = req.query.status;
    const db = loadDb();
    let rows = db.activity.filter((a) => a.userId === req.user.id);
    if (tool && tool !== 'all') rows = rows.filter((a) => a.tool === tool);
    if (status && status !== 'all') rows = rows.filter((a) => a.status === status);
    rows = rows.slice(-limit).reverse();
    const tools = [...new Set(db.activity.filter((a) => a.userId === req.user.id).map((a) => a.tool))].sort();
    res.json({ activity: rows, tools });
  });

  router.get('/usage/stats', requireSession, (req, res) => {
    const db = loadDb();
    const mine = db.activity.filter((a) => a.userId === req.user.id);
    const now = Date.now();
    const day = 86400_000;
    const last24 = mine.filter((a) => now - new Date(a.ts).getTime() < day).length;
    const prev24 = mine.filter((a) => { const age = now - new Date(a.ts).getTime(); return age >= day && age < 2 * day; }).length;
    const calls24hDelta = prev24 === 0 ? (last24 > 0 ? 100 : 0) : Math.round(((last24 - prev24) / prev24) * 100);
    const last7d = mine.filter((a) => now - new Date(a.ts).getTime() < 7 * day);
    const successRate7d = last7d.length ? Math.round((last7d.filter((a) => a.status === 'success').length / last7d.length) * 1000) / 10 : 100;
    const myDevices = db.devices.filter((d) => d.userId === req.user.id);
    const myClients = db.aiClients.filter((c) => c.userId === req.user.id);

    const callsByDay = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now - i * day);
      const key = d.toISOString().slice(0, 10);
      const calls = mine.filter((a) => a.ts.slice(0, 10) === key).length;
      callsByDay.push({ date: key, calls });
    }
    const toolCount = new Map();
    for (const a of last7d) toolCount.set(a.tool, (toolCount.get(a.tool) || 0) + 1);
    const topTools = [...toolCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([tool, calls]) => ({ tool, calls }));

    res.json({
      devicesOnline: myDevices.filter(isOnline).length,
      devicesTotal: myDevices.length,
      calls24h: last24,
      calls24hDelta,
      successRate7d,
      aiClients: myClients.length,
      callsByDay,
      topTools,
    });
  });

  /* ============ connected AI clients (OAuth grants) ============ */
  router.get('/clients', requireSession, (req, res) => {
    const db = loadDb();
    const clients = db.aiClients.filter((c) => c.userId === req.user.id)
      .map(({ id, client, scopes, createdAt, lastUsedAt }) => ({ id, client, scopes, createdAt, lastUsedAt }));
    res.json({ clients });
  });

  router.post('/clients', requireSession, (req, res) => {
    const client = String(req.body?.client || 'Manual token').slice(0, 60);
    const { grant, token } = createAiClientGrant(req.user.id, client, ['tools:execute']);
    // The plaintext token is shown exactly once — only its hash is stored.
    res.status(201).json({ token, client: { id: grant.id, client: grant.client, scopes: grant.scopes, createdAt: grant.createdAt } });
  });

  router.delete('/clients/:id', requireSession, (req, res) => {
    const db = loadDb();
    const before = db.aiClients.length;
    db.aiClients = db.aiClients.filter((c) => !(c.id === req.params.id && c.userId === req.user.id));
    if (db.aiClients.length === before) return res.status(404).json({ error: 'Client not found' });
    saveDb(db);
    res.json({ ok: true });
  });

  /* ============ server configuration ============ */
  const coerce = (entry, raw) => {
    switch (entry.valueType) {
      case 'number': { const n = Number(raw); if (!Number.isFinite(n)) throw new Error('Expected a number'); return n; }
      case 'boolean': return raw === true || raw === 'true';
      case 'array': return Array.isArray(raw) ? raw.map(String) : String(raw).split(',').map((s) => s.trim()).filter(Boolean);
      default: return String(raw);
    }
  };

  router.get('/config', requireSession, (req, res) => {
    const db = loadDb();
    res.json({ entries: db.config });
  });

  router.put('/config', requireSession, (req, res) => {
    const { key, value } = req.body || {};
    const db = loadDb();
    const entry = db.config.find((e) => e.key === key);
    if (!entry) return res.status(404).json({ error: `Unknown config key "${key}"` });
    try { entry.value = coerce(entry, value); } catch (err) { return res.status(400).json({ error: err.message }); }
    saveDb(db);
    res.json({ entry });
  });

  /* ============ prompt library ============ */
  router.get('/prompts', (req, res) => {
    const { q, category, limit } = req.query;
    const { prompts, total } = searchPrompts({ q, category, limit: Number(limit) || 100 });
    res.json({ prompts, total });
  });

  /* ============ feedback ============ */
  router.post('/feedback', requireSession, (req, res) => {
    const type = ['bug', 'idea', 'other'].includes(req.body?.type) ? req.body.type : 'other';
    const message = String(req.body?.message || '').trim();
    if (message.length < 10) return res.status(400).json({ error: 'Message must be at least 10 characters' });
    const db = loadDb();
    const diagnostics = req.body?.diagnostics ? {
      platform: process.platform,
      node: process.version,
      dashboardVersion: '1.0.0',
      recentActivityIds: db.activity.filter((a) => a.userId === req.user.id).slice(-5).map((a) => a.id),
    } : null;
    db.feedback.push({ id: newId('fb'), userId: req.user.id, email: req.user.email, type, message: message.slice(0, 4000), diagnostics, ts: new Date().toISOString() });
    saveDb(db);
    res.status(201).json({ ok: true });
  });

  return router;
}
