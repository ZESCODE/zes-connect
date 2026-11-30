// Streamable-HTTP MCP endpoint mounted at /mcp.
// Third-party AI clients (ChatGPT, Claude, Cursor) connect here with an OAuth
// bearer token — the same token model as the dashboard, scoped to tools:execute.
// Exposes only the management plane: list/ping/shutdown of paired devices.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { z } from 'zod';
import { loadDb, saveDb, sha256 } from './store.js';
import { bearerToken } from './auth.js';
import { isOnline, execToolDb, waitForCommand } from './device-exec.js';

function grantFor(req) {
  const token = bearerToken(req);
  if (!token) return null;
  const db = loadDb();
  const grant = db.aiClients.find((c) => c.tokenHash === sha256(token));
  if (!grant) return null;
  grant.lastUsedAt = new Date().toISOString();
  saveDb(db);
  return grant;
}

export async function handleMcp(req, res) {
  const grant = grantFor(req);
  if (!grant) {
    res.status(401)
      .set('www-authenticate', 'Bearer realm="zes-connect", error="invalid_token"')
      .json({ jsonrpc: '2.0', error: { code: -32001, message: 'Unauthorized: bearer token required' }, id: null });
    return;
  }

  const server = new McpServer({ name: 'zes-connect', version: '1.0.0' });

  const userDevices = () => {
    const db = loadDb();
    return db.devices.filter((d) => d.userId === grant.userId);
  };

  server.tool(
    'list_devices',
    'List the machines paired with this zes-connect account and whether each is online.',
    {},
    async () => {
      const devices = userDevices().map((d) => ({
        id: d.id, name: d.name, platform: d.platform, online: isOnline(d), lastSeen: d.lastSeen, agentVersion: d.agentVersion, calls: d.calls,
      }));
      return { content: [{ type: 'text', text: JSON.stringify(devices, null, 2) }] };
    },
  );

  server.tool(
    'ping_device',
    'Round-trip check: ask a paired device agent to respond. Use to confirm reachability before delegating real work.',
    { device_name: z.string().optional().describe('Device name (default: first online device)') },
    async ({ device_name }) => {
      const db = loadDb();
      const mine = db.devices.filter((d) => d.userId === grant.userId);
      const device = device_name
        ? mine.find((d) => d.name.toLowerCase() === String(device_name).toLowerCase())
        : mine.find(isOnline);
      if (!device) return { isError: true, content: [{ type: 'text', text: device_name ? `No paired device named "${device_name}"` : 'No paired devices' }] };
      const result = execToolDb(db, { id: grant.userId }, device, 'ping');
      saveDb(db);
      if (!result.ok) return { isError: true, content: [{ type: 'text', text: result.error }] };
      if (result.queued) {
        const done = await waitForCommand(result.commandId, 8000);
        return done
          ? { content: [{ type: 'text', text: `pong · ${done.durationMs ?? '?'}ms (via agent)` }] }
          : { isError: true, content: [{ type: 'text', text: `Device did not answer within 8s (command ${result.commandId})` }] };
      }
      return { content: [{ type: 'text', text: result.result.output }] };
    },
  );

  server.tool(
    'shutdown_agent',
    'Ask a paired device agent to shut down cleanly. The device stays paired; start the agent again to reconnect.',
    { device_name: z.string().describe('Exact device name to shut down') },
    async ({ device_name }) => {
      const db = loadDb();
      const device = db.devices.find((d) => d.userId === grant.userId && d.name.toLowerCase() === String(device_name).toLowerCase());
      if (!device) return { isError: true, content: [{ type: 'text', text: `No paired device named "${device_name}"` }] };
      const result = execToolDb(db, { id: grant.userId }, device, 'shutdown_agent');
      saveDb(db);
      if (!result.ok) return { isError: true, content: [{ type: 'text', text: result.error }] };
      if (result.queued) {
        const done = await waitForCommand(result.commandId, 8000);
        return done
          ? { content: [{ type: 'text', text: 'shutdown command acknowledged by the agent' }] }
          : { content: [{ type: 'text', text: `Shutdown queued (command ${result.commandId}); the agent has not acknowledged yet` }] };
      }
      return { content: [{ type: 'text', text: result.result.output }] };
    },
  );

  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
  res.on('close', () => { transport.close(); server.close(); });
  await server.connect(transport);
  await transport.handleRequest(req, res, req.body);
}
