// Shared device command execution used by the REST API and the MCP endpoint.
// The dashboard can never run arbitrary tools on a machine — allowlist only.
import { loadDb, newId } from './store.js';

export const isOnline = (d) => Date.now() - new Date(d.lastSeen).getTime() < 120_000;

export function logActivityDb(db, entry) {
  db.activity.push({ id: newId('act'), ts: new Date().toISOString(), summary: '', ...entry });
}

export function execToolDb(db, user, device, tool) {
  if (!['ping', 'shutdown_agent'].includes(tool)) {
    return { ok: false, status: 400, error: `Tool "${tool}" is not exposed through the dashboard` };
  }
  if (!isOnline(device)) {
    return { ok: false, status: 409, error: `${device.name} is offline — last seen ${Math.round((Date.now() - new Date(device.lastSeen)) / 60000)}m ago` };
  }
  if (device.simulate) {
    if (tool === 'ping') {
      const durationMs = Math.round(6 + Math.random() * 34);
      device.lastSeen = new Date().toISOString();
      device.calls += 1;
      logActivityDb(db, { userId: user.id, deviceId: device.id, deviceName: device.name, tool: 'ping_device', status: 'success', durationMs, summary: 'via dashboard' });
      return { ok: true, result: { output: `pong · ${durationMs}ms`, durationMs } };
    }
    device.simulate = false;
    device.lastSeen = new Date(Date.now() - 10 * 60_000).toISOString();
    const durationMs = Math.round(120 + Math.random() * 200);
    logActivityDb(db, { userId: user.id, deviceId: device.id, deviceName: device.name, tool: 'shutdown_agent', status: 'success', durationMs, summary: 'via dashboard' });
    return { ok: true, result: { output: 'agent shutting down', durationMs } };
  }
  const command = { id: newId('cmd'), deviceId: device.id, userId: user.id, tool, payload: {}, status: 'pending', createdAt: new Date().toISOString() };
  db.commands.push(command);
  return { ok: true, queued: true, commandId: command.id };
}

// For MCP tool calls: wait briefly for a real agent to answer a queued command.
export async function waitForCommand(commandId, timeoutMs = 8000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const db = loadDb();
    const cmd = db.commands.find((c) => c.id === commandId);
    if (cmd?.status === 'done') return cmd.result;
    await new Promise((r) => setTimeout(r, 250));
  }
  return null;
}
