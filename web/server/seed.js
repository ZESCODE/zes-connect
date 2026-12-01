// Seeds a realistic demo environment on first run:
// one demo account, three paired devices (two online, one offline),
// two weeks of tool-call activity, and a handful of AI client grants.
// Disable with ZES_CONNECT_SEED_DEMO=0.
import crypto from 'node:crypto';
import { hashPassword } from './auth.js';
import { newId, sha256 } from './store.js';

const DEMO_EMAIL = (process.env.ZES_CONNECT_DEMO_EMAIL || 'demo@connect.zes.codes').toLowerCase();
export const DEMO_PASSWORD = process.env.ZES_CONNECT_DEMO_PASSWORD || 'demo1234';

const TOOLS = ['read_file', 'start_process', 'list_directory', 'search_code', 'edit_block', 'move_file', 'read_process_output', 'write_file', 'list_sessions', 'get_usage_stats'];

function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

export function seedIfEmpty(db) {
  if (process.env.ZES_CONNECT_SEED_DEMO === '0') return false;
  if (db.meta?.seeded) return false;

  const now = Date.now();
  const rand = seededRandom(20261130);

  // --- demo user ---
  const userId = newId('usr');
  db.users.push({
    id: userId,
    email: DEMO_EMAIL,
    passwordHash: hashPassword(DEMO_PASSWORD),
    mfaEnabled: false,
    plan: 'community',
    createdAt: new Date(now - 60 * 86400_000).toISOString(),
  });

  // --- devices ---
  const mkDevice = (name, platform, agentVersion, lastSeenMsAgo, simulate) => ({
    id: newId('dev'),
    userId,
    name,
    platform,
    agentVersion,
    createdAt: new Date(now - 45 * 86400_000).toISOString(),
    lastSeen: new Date(now - lastSeenMsAgo).toISOString(),
    simulate,
    calls: 0,
    createdBy: 'seed',
  });
  const mac = mkDevice('MacBook Pro', 'darwin 25.1.0', '0.3.5', 20_000, true);
  const pc = mkDevice('Home PC', 'win32 10.0.26100', '0.3.5', 45_000, true);
  const vps = mkDevice('vps-fra1', 'linux 6.8.0', '0.3.4', 3 * 3600_000, false);
  db.devices.push(mac, pc, vps);

  // --- AI client grants (token material is never stored in plain text) ---
  const mkClient = (client, createdDaysAgo, lastUsedMinAgo) => ({
    id: newId('aic'),
    userId,
    client,
    scopes: ['tools:execute'],
    tokenHash: sha256(crypto.randomBytes(32)),
    createdAt: new Date(now - createdDaysAgo * 86400_000).toISOString(),
    lastUsedAt: new Date(now - lastUsedMinAgo * 60_000).toISOString(),
  });
  db.aiClients.push(mkClient('ChatGPT', 21, 120), mkClient('Claude Web', 9, 26), mkClient('Cursor', 34, 60 * 24 * 4));

  // --- activity: 14 days, weighted toward weekdays ---
  const summaries = {
    read_file: 'src/…/config.ts', start_process: 'npm test', list_directory: '~/projects',
    search_code: '"blockedCommands"', edit_block: 'src/server.ts', move_file: '214 files → folders',
    read_process_output: 'session 12', write_file: 'docs/CHANGELOG.md', list_sessions: '', get_usage_stats: 'last 30d',
  };
  let id = 0;
  for (let day = 13; day >= 0; day--) {
    const dayStart = now - day * 86400_000;
    const dow = new Date(dayStart).getUTCDay();
    const base = dow === 0 || dow === 6 ? 6 : 16;
    const calls = Math.max(2, Math.round(base * (0.6 + rand() * 0.9)));
    for (let c = 0; c < calls; c++) {
      const tool = TOOLS[Math.floor(rand() * TOOLS.length)];
      const device = rand() < 0.62 ? mac : rand() < 0.72 ? pc : vps;
      const ok = rand() > 0.055;
      const ts = new Date(dayStart - rand() * 86400_000 * 0.8).toISOString();
      db.activity.push({
        id: `act_${String(id++).padStart(5, '0')}`,
        userId,
        deviceId: device.id,
        deviceName: device.name,
        tool,
        status: ok ? 'success' : 'error',
        durationMs: ok ? Math.round(40 + rand() * 2600) : Math.round(80 + rand() * 900),
        summary: summaries[tool],
        ts,
      });
    }
  }
  db.activity.sort((a, b) => new Date(a.ts) - new Date(b.ts));
  for (const d of db.devices) {
    d.calls = db.activity.filter((a) => a.deviceId === d.id).length;
  }

  // --- server configuration (mirrors the zes-connect MCP config keys) ---
  db.config.push(
    { key: 'blockedCommands', label: 'Blocked Commands', description: 'Personal safety blocklist — the MCP server refuses these commands outright.', valueType: 'array', value: ['rm -rf /', 'mkfs', 'dd if=/dev/zero', ':(){ :|:& };:'] },
    { key: 'allowedDirectories', label: 'Allowed Folders', description: 'Folders zes-connect may read/edit. Empty = whole filesystem (not recommended).', valueType: 'array', value: ['~/projects', '~/Documents'] },
    { key: 'defaultShell', label: 'Default Shell', description: 'Shell used for new command sessions.', valueType: 'string', value: '/bin/bash' },
    { key: 'telemetryEnabled', label: 'Anonymous Telemetry', description: 'Anonymous usage analytics. Off = nothing is sent.', valueType: 'boolean', value: false },
    { key: 'fileReadLineLimit', label: 'File Read Limit', description: 'Max lines returned per file read.', valueType: 'number', value: 1000 },
    { key: 'fileWriteLineLimit', label: 'File Write Limit', description: 'Max lines per write/edit operation.', valueType: 'number', value: 50 },
  );

  db.meta = { ...(db.meta || {}), seeded: true, seededAt: new Date().toISOString() };
  return true;
}

export const DEMO_ACCOUNT = { email: DEMO_EMAIL, password: DEMO_PASSWORD };
