# zes-connect web — dashboard & landing site

Self-hostable web app for **zes-connect**: the marketing landing site, the remote-MCP dashboard, the JSON API, and a Streamable-HTTP MCP endpoint — all served by **one Node.js process**. No external database, no cloud account required.

- Landing site at `/` — hero, install guides (ChatGPT / Claude / Cursor / any MCP client), features, use cases, prompt library, FAQ.
- Dashboard at `/app` — sign in, pair devices, run management tools, watch activity & usage, manage AI-client tokens and server config.
- API at `/api/*` — everything the UI does goes through here (and through your audit log).
- MCP at `/mcp` — remote MCP endpoint exposing the management-plane tools to AI clients.

Built with React 18 + Vite on the front, Express on the back, a JSON document store (atomic tmp+rename writes) for persistence, and the ZES Frost design language (blue frost primary) adapted from [ZESCODE/frost-cards](https://github.com/ZESCODE/frost-cards).

---

## Architecture

```
┌────────────────┐        ┌───────────────────────────────────────────────┐
│  AI client     │        │  zes-connect web (this app)                   │
│  ChatGPT ·     │───────▶│  ┌─────────┐  ┌──────────┐  ┌───────────────┐  │
│  Claude ·      │  /mcp  │  │  React  │  │ Express  │  │  JSON store   │  │
│  Cursor        │        │  │  UI     │─▶│  /api/*  │─▶│  data/db.json │  │
└────────────────┘        │  └─────────┘  └──────────┘  └───────────────┘  │
                          │       │             ▲            ▲             │
┌────────────────┐        │       │  static     │  /api      │  agent API  │
│  Dashboard UI  │────────│───────┘             │            │             │
│  (browser)     │        │                     │            │             │
└────────────────┘        │                     │            │             │
                          │            ┌────────┴─┐     ┌────┴─────────┐   │
┌────────────────┐        │            │ devices  │     │  heartbeats  │   │
│  zes-connect   │        │            │ (rows)   │     │  & commands  │   │
│  device agent  │────────│────────────┤          └─────┴──────────────┘   │
│  (any machine) │        │            └─────────────────────────────────┘ │
└────────────────┘        └───────────────────────────────────────────────┘
```

- **AI clients** connect to `/mcp` (Streamable HTTP) with a bearer token scoped to `tools:execute`. Only the allowlisted management tools exist there: `list_devices`, `ping_device`, `shutdown_agent`.
- **Device agents** (`agent/zes-connect-agent.mjs`, or the production `zes-connect remote` flow) pair via the **OAuth 2.0 device authorization grant** and then heartbeat + poll for commands.
- **The dashboard UI** talks to the same-origin `/api/*` with an HMAC session token (30-day expiry, server-side session table, revocable).
- **Tool execution** happens on your machine under your user account. The dashboard can never run arbitrary commands — only the allowlisted `ping` / `shutdown_agent` management tools are exposed.

---

## Quick start

```bash
cd web
npm install
npm run build
npm start          # http://localhost:8787
```

Open **http://localhost:8787** for the landing site; **http://localhost:8787/app** for the dashboard.

### Demo account (seeded, first run only)

| Email | Password |
|---|---|
| `demo@connect.zes.codes` | `demo1234` |

The seed creates 3 devices (MacBook Pro & Home PC online, `vps-fra1` offline), ~14 days of tool-call activity, 3 connected AI clients, and realistic server configuration. Disable seeding with `ZES_CONNECT_SEED_DEMO=0`. Seeded devices are simulated (they "phone home" so the UI stays alive) — use the real agent to pair real machines.

To reset everything: stop the server, `rm -rf web/data`, start again.

### Development

```bash
npm run dev:server   # API + MCP on :8787
npm run dev          # Vite dev server on :5173, proxies /api → :8787
```

---

## Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `8787` | Listen port |
| `ZES_CONNECT_DATA_DIR` | `web/data` | Where `db.json` and `.secret` live |
| `ZES_CONNECT_SECRET` | generated + persisted | HMAC signing secret for session tokens |
| `ZES_CONNECT_BASE_URL` | request-derived | Public origin used in device-flow `verification_uri` (set when behind a reverse proxy, e.g. `https://zes-connect.example.com`) |
| `ZES_CONNECT_SEED_DEMO` | `1` | Set `0` to skip demo seeding |
| `ZES_CONNECT_DEMO_EMAIL` / `ZES_CONNECT_DEMO_PASSWORD` | `demo@connect.zes.codes` / `demo1234` | Demo credentials |
| `ZES_CONNECT_ACTIVITY_KEEP` | `1000` | Max activity rows retained |

Behind a TLS-terminating proxy (recommended), set `ZES_CONNECT_BASE_URL=https://your-host` and forward `X-Forwarded-Proto/Host` (the app already trusts the proxy).

---

## Pairing a real device

On the machine you want to reach:

```bash
node agent/zes-connect-agent.mjs --server http://your-dashboard-host
# or, against the hosted open-source MCP path:
npx @zescode/zes-connect@latest remote
```

The agent prints a one-time code (e.g. `XD86-8FXW`). Open **`/app/verify`** in the dashboard, sign in, enter the code — the device appears in **Devices** as online. From then on:

- the dashboard shows live status (heartbeat every 15 s; 120 s grace),
- **Ping** round-trips through the command queue (`GET /api/agent/commands`),
- **Shutdown** asks the agent to exit cleanly (credentials stay valid),
- **Revoke** destroys the device token — the agent's next call is rejected (`401`),
- every command and every MCP-relayed management call lands in **Activity**, and rolls up into **Usage**.

`agent.json` is written with mode `0600` to `~/.zes-connect-device/`.

---

## Docker

```bash
docker build -t zes-connect-web web/
docker run -p 8787:8787 -v zes-connect-data:/data -e ZES_CONNECT_DATA_DIR=/data zes-connect-web
```

Or with the compose file at the repo root (`docker compose up web`).

---

## API reference

All routes are JSON. Session routes take `Authorization: Bearer <session>`; agent routes take `Authorization: Bearer <device token>`.

| Method & path | Auth | Description |
|---|---|---|
| `GET /api/health` | — | `{ ok, version, uptimeSec }` |
| `POST /api/auth/signup` | — | Create account (`{email,password}`), returns session |
| `POST /api/auth/login` | — | Password login |
| `POST /api/auth/demo` | — | Sign in as the seeded demo account |
| `POST /api/auth/logout` | session | Invalidate the session |
| `GET /api/auth/me` | session | Current user (`{id,email,plan,mfaEnabled}`) |
| `POST /api/auth/mfa` | session | `{enabled:bool}` — toggle MFA enforcement flag |
| `POST /api/auth/device/code` | — | Start device flow → `{device_code,user_code,verification_uri,expires_in,interval}` |
| `POST /api/auth/device/authorize` | session | `{user_code}` — approve a pairing code |
| `POST /api/auth/device/token` | — | Poll → `authorization_pending` \| `{access_token,device}` |
| `GET /api/devices` | session | List my devices (with derived `online`) |
| `POST /api/devices/:id/exec` | session | Run allowlisted tool `{ping\|shutdown_agent}` |
| `DELETE /api/devices/:id` | session | Revoke device + destroy token |
| `POST /api/devices/revoke-all` | session | Revoke all devices + AI-client grants |
| `POST /api/agent/heartbeat` | device | `{platform,agentVersion,name?}` |
| `GET /api/agent/commands` | device | Dequeue pending commands |
| `POST /api/agent/commands/:id/result` | device | Report `{ok,output,error,durationMs}` |
| `GET /api/activity?tool&status&limit` | session | Tool-call log, newest first |
| `GET /api/usage/stats` | session | Devices online, 24 h calls + delta, 7 d success rate, AI clients, 14-day series, top tools |
| `GET /api/clients` | session | Connected AI clients (no token material) |
| `POST /api/clients` | session | Mint a bearer token for an MCP client — **shown once** |
| `DELETE /api/clients/:id` | session | Revoke an AI client |
| `GET /api/config` | session | Config entries with labels/types |
| `PUT /api/config` | session | `{key,value}` — typed coercion + validation |
| `GET /api/prompts?q&category&limit` | — | Prompt library search |
| `POST /api/feedback` | session | `{type:bug\|idea\|other,message,diagnostics?}` |

### MCP endpoint tools (`POST /mcp`, bearer token above)

| Tool | Arguments | Behavior |
|---|---|---|
| `list_devices` | — | Returns devices with status |
| `ping_device` | `{device_name?}` | Round-trip check; waits ≤ 8 s for a real agent |
| `shutdown_agent` | `{device_name}` | Ask the agent to exit cleanly |

Example MCP client config (any MCP HTTP client):

```json
{
  "mcpServers": {
    "zes-connect": { "url": "https://your-host/mcp", "type": "http", "headers": { "Authorization": "Bearer <token from Settings → Connected AI clients>" } }
  }
}
```

---

## Security model

- **Connected AI accounts are credentials.** AI-client and device tokens are random 256-bit values stored only as SHA-256 hashes; revocation deletes the hash. Sessions are HMAC-signed, stored hashed, expiring, and revocable.
- **Tool execution runs with the user's permissions on the paired machine** — the relay never escalates privilege.
- **MFA is encouraged** in the UI (Settings → Account) for every account; signup is open by default — if your instance is reachable from the internet, put it behind SSO/reverse-proxy auth or disable signup by not exposing `/api/auth/signup` (e.g. via your proxy).
- **Rate limiting** on `/api/auth/*` (60 req / 5 min / IP, in-memory), plus standard security headers and a self-only Content Security Policy.
- Telemetry from the MCP server remains anonymous and is controlled by `telemetryEnabled`.

## Data & privacy

Everything lives in `ZES_CONNECT_DATA_DIR` — `db.json` (users, devices, activity, config, feedback, token hashes) and `.secret`. Nothing leaves your infrastructure. `db.json` is gitignored (`web/data/`).

## License

zes-connect is a fork of [wonderwhy-er/DesktopCommanderMCP](https://github.com/wonderwhy-er/DesktopCommanderMCP) (MIT). The web app is new work under the same MIT license. Original copyright notices are retained in [`../LICENSE`](../LICENSE).
