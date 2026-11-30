#!/usr/bin/env node
/**
 * zes-connect reference device agent (self-hosted path).
 *
 * Pairs this machine with a self-hosted zes-connect dashboard using the
 * OAuth 2.0 device authorization grant, then heartbeats and executes the
 * allowlisted management tools (ping, shutdown_agent) queued from the
 * dashboard or an MCP client.
 *
 * Usage:
 *   node zes-connect-agent.mjs [--server URL] [--name NAME] [--logout]
 *
 * Environment:
 *   ZES_CONNECT_SERVER   Dashboard origin (default http://localhost:8787)
 *   ZES_CONNECT_NAME     Device name shown in the dashboard
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const args = process.argv.slice(2);
const argValue = (flag) => {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : undefined;
};
const SERVER = (argValue('--server') || process.env.ZES_CONNECT_SERVER || 'http://localhost:8787').replace(/\/+$/, '');
const NAME = argValue('--name') || process.env.ZES_CONNECT_NAME || os.hostname();
const AGENT_VERSION = 'web-agent/1.0.0';
const CONFIG_DIR = path.join(os.homedir(), '.zes-connect-device');
const CONFIG_PATH = path.join(CONFIG_DIR, 'agent.json');
const HEARTBEAT_MS = 15_000;
const POLL_MS = 5_000;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log('[zes-connect-agent]', ...a);

function loadConfig() {
  try { return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8')); } catch { return null; }
}
function saveConfig(cfg) {
  fs.mkdirSync(CONFIG_DIR, { recursive: true });
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(cfg, null, 2), { mode: 0o600 });
}
function clearConfig() {
  try { fs.rmSync(CONFIG_PATH, { force: true }); } catch {}
}
async function api(pathname, { method = 'GET', body, token } = {}) {
  const res = await fetch(`${SERVER}/api${pathname}`, {
    method,
    headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try { data = await res.json(); } catch {}
  return { status: res.status, data };
}

async function pair() {
  const started = await api('/auth/device/code', { method: 'POST', body: { device_name: NAME, client_name: 'remote-device' } });
  if (started.status !== 201) {
    throw new Error(`server refused to start device flow (${started.status})`);
  }
  const { device_code, user_code, verification_uri, expires_in, interval } = started.data;
  console.log('');
  console.log('  ┌──────────────────────────────────────────────────────┐');
  console.log('  │  Pair this device with zes-connect                   │');
  console.log('  │                                                      │');
  console.log(`  │  1. Open:  ${verification_uri}`);
  console.log(`  │  2. Enter: ${user_code}`);
  console.log('  └──────────────────────────────────────────────────────┘');
  console.log('');
  log('waiting for authorization…');
  const deadline = Date.now() + expires_in * 1000;
  while (Date.now() < deadline) {
    await sleep((interval || 5) * 1000);
    const poll = await api('/auth/device/token', { method: 'POST', body: { device_code } });
    if (poll.status === 200 && poll.data?.access_token) {
      const cfg = { server: SERVER, token: poll.data.access_token, deviceId: poll.data.device?.id, deviceName: poll.data.device?.name || NAME, pairedAt: new Date().toISOString() };
      saveConfig(cfg);
      log(`paired as "${cfg.deviceName}" (${cfg.deviceId})`);
      return cfg;
    }
    if (poll.data?.error && poll.data.error !== 'authorization_pending') {
      throw new Error(`device flow failed: ${poll.data.error}`);
    }
  }
  throw new Error('device flow expired — run the agent again for a fresh code');
}

async function run(cfg) {
  log(`connected to ${cfg.server} as "${cfg.deviceName}"`);
  const platform = `${process.platform} ${os.release()}`;

  const heartbeat = async () => {
    try {
      const res = await api('/agent/heartbeat', { method: 'POST', body: { platform, agentVersion: AGENT_VERSION, name: cfg.deviceName }, token: cfg.token });
      if (res.status === 401) { log('device token revoked or invalid — re-pair with: node zes-connect-agent.mjs'); process.exit(3); }
      if (res.status >= 400) log(`heartbeat rejected (${res.status})`);
    } catch (err) {
      log(`heartbeat failed (${err?.cause?.code || err?.message || err}) — will retry in ${HEARTBEAT_MS / 1000}s`);
    }
  };

  const executeCommand = async (cmd) => {
    const started = Date.now();
    let ok = true, output = '', error = null;
    try {
      if (cmd.tool === 'ping') {
        output = `pong · ${Date.now() - started}ms`;
      } else if (cmd.tool === 'shutdown_agent') {
        output = 'agent shutting down';
      } else {
        ok = false; error = `unsupported tool "${cmd.tool}" (agent allowlist: ping, shutdown_agent)`;
      }
    } catch (err) { ok = false; error = String(err?.message || err); }
    const durationMs = Date.now() - started;
    await api(`/agent/commands/${cmd.id}/result`, { method: 'POST', body: { ok, output, error, durationMs }, token: cfg.token });
    log(`command ${cmd.id} (${cmd.tool}) → ${ok ? 'ok' : 'error'} ${error || output}`);
    if (cmd.tool === 'shutdown_agent' && ok) {
      log('shutdown requested — goodbye');
      process.exit(0);
    }
  };

  const pollCommands = async () => {
    try {
      const res = await api('/agent/commands', { token: cfg.token });
      if (res.status === 401) { log('device token revoked or invalid — re-pair with: node zes-connect-agent.mjs'); process.exit(3); }
      for (const cmd of res.data?.commands || []) await executeCommand(cmd);
    } catch (err) {
      log(`command poll failed (${err?.cause?.code || err?.message || err}) — will retry in ${POLL_MS / 1000}s`);
    }
  };

  await heartbeat();
  setInterval(heartbeat, HEARTBEAT_MS);
  setInterval(pollCommands, POLL_MS);
  process.on('SIGINT', () => { log('stopping'); process.exit(0); });
  process.on('SIGTERM', () => { log('stopping'); process.exit(0); });
}

try {
  if (args.includes('--logout')) {
    clearConfig();
    log('saved credentials removed. The device still appears in the dashboard until you revoke it there.');
    process.exit(0);
  }
  const existing = loadConfig();
  const cfg = existing && existing.server === SERVER ? existing : await pair();
  await run(cfg);
} catch (err) {
  console.error('[zes-connect-agent] fatal:', err.message);
  process.exit(1);
}
