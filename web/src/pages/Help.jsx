import React from 'react';
import { Link } from 'react-router-dom';
import { Icon, CopyButton } from '../components.jsx';

export default function Help() {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://your-host';
  const sections = [
    {
      title: 'Connect a computer to zes-connect',
      body: (
        <>
          <ol style={{ margin: '0 0 4px', paddingLeft: 20 }}>
            <li>Install the remote device agent on the machine you want to reach:</li>
          </ol>
          <div className="codeblock" style={{ margin: '12px 0' }}>npx @zescode/zes-connect@latest remote<CopyButton text="npx @zescode/zes-connect@latest remote" /></div>
          <ol start={2} style={{ margin: 0, paddingLeft: 20 }}>
            <li>The agent prints a one-time verification code and a URL.</li>
            <li>Open the dashboard → <Link to="/app/devices">Devices → Add device</Link>, or visit <Link to="/app/verify">/app/verify</Link>, and confirm the code.</li>
            <li>The device appears in the Devices list as <strong>online</strong>. Revoke it any time.</li>
          </ol>
        </>
      ),
    },
    {
      title: 'My computer is not found / stays offline',
      body: (
        <>
          <p>Check these in order:</p>
          <ul style={{ paddingLeft: 20, margin: '8px 0' }}>
            <li><strong>Is the agent running?</strong> The process must stay alive; nothing executes after Ctrl+C.</li>
            <li><strong>Outbound HTTPS only.</strong> The agent needs outbound 443 to your MCP endpoint — inbound ports are never required.</li>
            <li><strong>MCP_SERVER_URL</strong> must point at your zes-connect host. Self-hosted: <code className="mono">MCP_SERVER_URL=https://your-host</code></li>
            <li><strong>Clock skew.</strong> More than ~2 minutes of drift breaks token validation; sync NTP.</li>
            <li><strong>Token revoked?</strong> If you revoked the device in the dashboard, re-pair it — revoked tokens are rejected immediately.</li>
          </ul>
        </>
      ),
    },
    {
      title: 'Self-host the whole stack',
      body: (
        <>
          <p>One process serves the web UI, the API and the landing site:</p>
          <div className="codeblock" style={{ margin: '12px 0' }}>{`git clone https://github.com/ZESCODE/zes-connect.git
cd zes-connect/web
npm install
npm run build
npm start          # http://localhost:8787`}</div>
          <p style={{ marginBottom: 0 }}>See <code className="mono">web/README.md</code> for Docker, environment variables, the demo account, and the agent HTTP contract.</p>
        </>
      ),
    },
    {
      title: 'Connect ChatGPT / Claude / Cursor',
      body: (
        <>
          <p><strong>ChatGPT:</strong> install the zes-connect plugin, sign in with your dashboard account.</p>
          <p><strong>Claude:</strong> Settings → Connectors → add the remote MCP URL and authorize.</p>
          <p style={{ marginBottom: 8 }}><strong>Cursor / VS Code:</strong> add to <code className="mono">.cursor/mcp.json</code> or your user settings:</p>
          <div className="codeblock">{`{
  "mcpServers": {
    "zes-connect": {
      "url": "${origin}/mcp",
      "type": "http"
    }
  }
}`}<CopyButton text={`{\n  "mcpServers": {\n    "zes-connect": { "url": "${origin}/mcp", "type": "http" }\n  }\n}`} /></div>
        </>
      ),
    },
    {
      title: 'Security model',
      body: (
        <>
          <ul style={{ paddingLeft: 20, margin: '8px 0' }}>
            <li>Connected AI accounts are credentials — treat connector access like a password.</li>
            <li>Tool calls execute on your machine with your user account, not as root.</li>
            <li>Tokens are scoped per client and can be revoked from Settings → AI clients.</li>
            <li>Enable MFA on your account (Settings → Account) and keep <code className="mono">blockedCommands</code> populated.</li>
            <li>Device tokens are stored with mode <code className="mono">0600</code> at <code className="mono">~/.zes-connect-device/device.json</code>.</li>
          </ul>
        </>
      ),
    },
  ];

  return (
    <>
      <header className="nav">
        <div className="container nav-inner">
          <Link to="/" className="brand"><img src="/zes-logo.png" alt="zes-connect" /> zes-connect</Link>
          <nav className="nav-links">
            <Link to="/">Home</Link>
            <Link to="/library">Prompts</Link>
            <Link to="/app" className="glass-btn-frost glass-btn-sm">Manage devices <Icon name="arrowRight" size={14} /></Link>
          </nav>
        </div>
      </header>

      <main className="container" style={{ padding: '56px 24px 80px', maxWidth: 900 }}>
        <div className="section-head" style={{ marginBottom: 34 }}>
          <div className="kicker">Help center</div>
          <h2 style={{ fontSize: '2.2rem' }}>Connect, troubleshoot, self-host</h2>
          <p className="sub">Everything needed to pair a device, wire up an AI client, and run your own instance.</p>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {sections.map((s) => (
            <div className="glass-card panel" key={s.title}>
              <h2 style={{ margin: '0 0 10px', fontSize: '1.05rem', color: '#fff' }}>{s.title}</h2>
              <div className="dim" style={{ fontSize: '0.9rem' }}>{s.body}</div>
            </div>
          ))}
        </div>
        <p className="faint" style={{ textAlign: 'center', marginTop: 30, fontSize: '0.8rem' }}>Still stuck? <Link to="/app/feedback">Send feedback</Link> from the dashboard or open an issue on GitHub.</p>
      </main>
    </>
  );
}
