import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Icon, CopyButton } from '../components.jsx';
import { api } from '../api.js';

const FALLBACK_PROMPTS = [
  { id: 'f1', title: 'Explain codebase or repository', description: 'Understand and analyze your codebase structure, architecture, and dependencies.', categories: ['development'] },
  { id: 'f2', title: 'Fix failing tests', description: 'Run the suite, read the failures, and patch the code until it is green.', categories: ['development'] },
  { id: 'f3', title: 'Tidy up a messy folder', description: 'Sort hundreds of files into sensible folders and flag duplicates.', categories: ['automation'] },
  { id: 'f4', title: 'Deploy a change to a VPS', description: 'Pull main, build, reload nginx, and verify the health check.', categories: ['automation'] },
  { id: 'f5', title: 'Free up disk space', description: 'Find the largest folders, caches and old node_modules, then clean them.', categories: ['optimization'] },
  { id: 'f6', title: 'Why is this program not starting?', description: 'Read logs, check ports and permissions, propose and test a fix.', categories: ['troubleshooting'] },
];

export default function Landing() {
  const navigate = useNavigate();
  const [prompts, setPrompts] = useState(FALLBACK_PROMPTS);
  const [openFaq, setOpenFaq] = useState(0);

  useEffect(() => {
    api('/prompts?limit=6', { auth: false }).then((d) => {
      if (Array.isArray(d?.prompts) && d.prompts.length) setPrompts(d.prompts);
    }).catch(() => {});
  }, []);

  const faqs = [
    { q: 'What is zes-connect?', a: 'zes-connect is an open-source MCP server plus a self-hostable web dashboard. It gives AI chat clients — ChatGPT, Claude, Cursor, and any MCP client — real access to your computer: files, terminal, processes, and previews. It is a fork of the MIT-licensed Desktop Commander MCP, rebranded and extended with the zes-connect remote dashboard.' },
    { q: 'How is this different from a sandbox or a cloud VM?', a: 'It is not a sandbox. zes-connect works on your real machine or a server you own, with your user account and your permissions. Nothing runs in our cloud — the only service in the loop is the MCP relay you choose to trust (hosted, or your own self-hosted instance).' },
    { q: 'Can I self-host the dashboard?', a: 'Yes — that is the point. The dashboard ships in this repository under web/. It is a single Node.js process serving both the API and the web UI, with a JSON or SQLite-style file store. See the setup guide in the README, or open /help on this site for the quick version.' },
    { q: 'How do devices pair with the dashboard?', a: 'Using the OAuth 2.0 device authorization grant: the remote-device agent prints a one-time code, you confirm it in the dashboard verification page (or it opens automatically), and the agent receives a scoped token. Devices can be revoked at any time from the Devices page — the token stops working immediately.' },
    { q: 'Is my data sent anywhere?', a: 'The local MCP server runs entirely on your machine. The remote path sends only what your AI client sends through the MCP connection. If you self-host, no third party sees anything. Telemetry in the open-source build is anonymous and can be disabled in Settings or via the telemetryEnabled config key.' },
    { q: 'What AI clients work?', a: 'Anything that speaks MCP: ChatGPT (plugin), Claude (connector / desktop), Cursor, VS Code, Windsurf, and custom agents. Just point them at your dashboard endpoint as a remote MCP server with OAuth, and authorize once.' },
  ];

  return (
    <>
      {/* ===== Nav ===== */}
      <header className="nav">
        <div className="container nav-inner">
          <Link to="/" className="brand"><img src="/zes-logo.png" alt="zes-connect logo" /> zes-connect</Link>
          <nav className="nav-links">
            <a href="#install">Install</a>
            <a href="#features">Features</a>
            <a href="/library" onClick={(e) => { e.preventDefault(); navigate('/library'); }}>Prompts</a>
            <a href="/help" onClick={(e) => { e.preventDefault(); navigate('/help'); }}>Help</a>
            <a href="https://github.com/ZESCODE/zes-connect" target="_blank" rel="noreferrer" aria-label="GitHub"><Icon name="github" size={18} /></a>
            <Link to="/app" className="glass-btn-frost glass-btn-sm">Manage devices <Icon name="arrowRight" size={14} /></Link>
          </nav>
        </div>
      </header>

      {/* ===== Hero ===== */}
      <section className="hero container">
        <img className="logo-float" src="/zes-logo.png" alt="zes-connect" />
        <div><span className="glass-badge badge-blue"><Icon name="spark" size={12} /> Open source · MIT · Self-hostable</span></div>
        <h1>Use your computer<br />from chat</h1>
        <p className="lead">zes-connect gives AI chat access to your computer. No more copying output back and forth. It <strong>reads your files</strong>, <strong>runs the commands</strong>, sees the results, and continues from there. Works with ChatGPT, Claude and Codex — on your own machine or a server you own.</p>
        <div className="cta-row">
          <a href="#install" className="glass-btn-frost" style={{ padding: '13px 30px', fontSize: '1rem' }}>Install zes-connect <Icon name="arrowRight" size={16} /></a>
          <Link to="/app" className="glass-btn" style={{ padding: '13px 26px', fontSize: '1rem' }}>Manage devices</Link>
        </div>
        <div className="stat-row">
          <div><b>1M+</b>weekly npm downloads*</div>
          <div><b>100%</b>local execution</div>
          <div><b>MCP</b>ChatGPT · Claude · Cursor</div>
        </div>

        {/* Example session recreation */}
        <div className="demo-window" aria-hidden="true">
          <div className="demo-titlebar">
            <span className="demo-dot" style={{ background: '#f87171' }} />
            <span className="demo-dot" style={{ background: '#fbbf24' }} />
            <span className="demo-dot" style={{ background: '#34d399' }} />
            <span className="mono" style={{ marginLeft: 10, fontSize: '0.75rem', color: 'var(--text-dim)' }}>zes-connect — example session</span>
          </div>
          <div className="demo-body">
            <div className="demo-pane">
              <h4>Files — move_file</h4>
              <div className="demo-file"><span>invoice_2026_03.pdf</span><span>Finance/</span></div>
              <div className="demo-file"><span>IMG_2041.png</span><span>Photos/</span></div>
              <div className="demo-file"><span>report-q3.pdf</span><span>Reports/</span></div>
              <div className="demo-file"><span>export_q3.csv</span><span>Data/</span></div>
              <div className="demo-file"><span>notes-v2.docx</span><span>Notes/</span></div>
              <div className="demo-file"><span>scan-0003.jpg</span><span>Scans/</span></div>
              <h4 style={{ marginTop: 16 }}>Processes</h4>
              {[['node', 84], ['postgres', 9], ['docker', 5], ['redis', 2]].map(([name, pct]) => (
                <div className="proc-row" key={name}><span style={{ width: 74 }}>{name}</span><div className="proc-bar"><div style={{ width: `${pct}%` }} /></div><span>{pct}%</span></div>
              ))}
            </div>
            <div className="demo-pane">
              <h4>Terminal</h4>
              <div className="term">
                <div className="dimline">you@macbook ~/work/app %</div>
                <div><span className="cmd">$ npm test</span></div>
                <div className="ok">PASS auth.test.ts</div>
                <div className="ok">PASS api.test.ts</div>
                <div className="ok">PASS db.test.ts</div>
                <div>✓ 48 passed in 2.1s</div>
                <div className="dimline">Ask: “Tidy up my Desktop”</div>
                <div><span className="cmd">→ move_file ×214</span></div>
                <div className="ok">Done. 214 files sorted into 3 folders.</div>
              </div>
              <h4 style={{ marginTop: 16 }}>Your computers</h4>
              <div className="proc-row"><span className="bullet success" /><span style={{ width: 110 }}>MacBook Pro</span><span className="dim">online</span></div>
              <div className="proc-row"><span className="bullet success" /><span style={{ width: 110 }}>Home PC</span><span className="dim">online</span></div>
              <div className="proc-row"><span className="bullet info" /><span style={{ width: 110 }}>vps-fra1</span><span className="dim">connecting…</span></div>
            </div>
          </div>
        </div>
        <p className="faint" style={{ fontSize: '0.68rem', marginTop: 18 }}>*Inherits the npm download base of the upstream Desktop Commander MCP project it is forked from.</p>
      </section>

      {/* ===== Install / clients ===== */}
      <section className="section" id="install" style={{ background: 'rgba(2,6,14,0.45)', borderTop: '1px solid var(--line)', borderBottom: '1px solid var(--line)' }}>
        <div className="container">
          <div className="section-head">
            <div className="kicker">Install</div>
            <h2>Connect your AI in minutes</h2>
            <p className="sub">One remote MCP endpoint, one OAuth authorize, and every chat client you use gains your computer.</p>
          </div>
          <div className="client-grid">
            <div className="glass-card client-card">
              <div className="client-icon"><Icon name="zap" size={26} color="#86efac" /></div>
              <span className="rank">ChatGPT</span>
              <h3>ChatGPT plugin</h3>
              <p>Works on web and on your phone. Sign in with your email, connect your device.</p>
              <a className="glass-btn glass-btn-sm" href="https://chatgpt.com/plugins" target="_blank" rel="noreferrer">Install in ChatGPT <Icon name="external" size={12} /></a>
            </div>
            <div className="glass-card client-card">
              <div className="client-icon"><Icon name="spark" size={26} color="#fdba74" /></div>
              <span className="rank">Claude</span>
              <h3>Claude connector</h3>
              <p>Claude on web, desktop and mobile — your files and programs, not a sandbox.</p>
              <a className="glass-btn glass-btn-sm" href="https://claude.ai/customize/connectors" target="_blank" rel="noreferrer">Add the connector <Icon name="external" size={12} /></a>
            </div>
            <div className="glass-card client-card">
              <div className="client-icon"><Icon name="code" size={26} color="#c4b5fd" /></div>
              <span className="rank">Cursor</span>
              <h3>Cursor / VS Code</h3>
              <p>Add the remote endpoint as an MCP server in your editor settings.</p>
              <a className="glass-btn glass-btn-sm" href="https://cursor.com/docs/mcp" target="_blank" rel="noreferrer">Editor setup <Icon name="external" size={12} /></a>
            </div>
            <div className="glass-card client-card">
              <div className="client-icon"><Icon name="terminal" size={26} color="#93c5fd" /></div>
              <span className="rank">Any client</span>
              <h3>Any MCP client</h3>
              <p>Custom agents and Windsurf too. Authorize once — tokens are scoped and revocable.</p>
              <a className="glass-btn glass-btn-sm" href="/help" onClick={(e) => { e.preventDefault(); navigate('/help'); }}>Client setup <Icon name="arrowRight" size={12} /></a>
            </div>
          </div>

          <div className="endpoint-box">
            <code>{`${typeof window !== 'undefined' ? window.location.origin : 'https://your-host'}/mcp`}</code>
            <CopyButton text={`${typeof window !== 'undefined' ? window.location.origin : 'https://your-host'}/mcp`} className="glass-btn glass-btn-sm" />
          </div>
          <p className="dim" style={{ textAlign: 'center', fontSize: '0.82rem', marginTop: 12 }}>
            Register this endpoint as a remote MCP server with OAuth, then authorize once. Prefer to run everything yourself?{' '}
            <Link to="/help">Self-host the stack →</Link>
          </p>

          <div className="codeblock" style={{ maxWidth: 640, margin: '22px auto 0' }}>{`# local MCP server (free, open source)
npx @zescode/zes-connect@latest

# remote device agent → pairs with this dashboard
npx @zescode/zes-connect@latest remote`}<CopyButton text={'npx @zescode/zes-connect@latest\nnpx @zescode/zes-connect@latest remote'} /></div>
        </div>
      </section>

      {/* ===== Features ===== */}
      <section className="section" id="features">
        <div className="container">
          <div className="section-head">
            <div className="kicker">Why zes-connect</div>
            <h2>Your real machine, in the loop</h2>
            <p className="sub">Not a sandbox. Not a cloud VM. Your files, your terminal, your call.</p>
          </div>
          <div className="feature-grid">
            {[
              { icon: 'laptop', title: 'Your real machine', body: 'Give AI assistants access to local files, terminal, previews, and running processes — the same libraries and credentials your team already uses.', tags: ['files', 'terminal', 'processes'] },
              { icon: 'zap', title: 'Works in web AI clients', body: 'Connect ChatGPT, Claude and other services directly to your computer. No screen-sharing, no copy-paste.', tags: ['ChatGPT', 'Claude', 'Codex'] },
              { icon: 'monitor', title: 'From any device', body: 'Ask from your phone, act on your PC. A laptop on the couch, a server in a rack — one dashboard to rule them.', tags: ['phone', 'tablet', 'ssh'] },
              { icon: 'shield', title: 'Same open core', body: 'Built on the MIT-licensed Desktop Commander MCP core: surgical block editing, PDF/Excel/DOCX support, process control, and ripgrep search.', tags: ['MIT', 'open source'] },
              { icon: 'serverStack', title: 'Self-hostable relay', body: 'This dashboard plus a tiny device agent is all you need. No third-party cloud required — your network, your rules.', tags: ['docker', 'one process'] },
              { icon: 'key', title: 'Scoped credentials', body: 'AI clients hold revocable OAuth tokens. MFA-encouraging account security, per-device revocation, full audit log of tool calls.', tags: ['oauth', 'audit log'] },
            ].map((f) => (
              <div className="glass-card feature-card" key={f.title}>
                <div className="feature-icon"><Icon name={f.icon} size={20} color="#93c5fd" /></div>
                <h3>{f.title}</h3>
                <p>{f.body}</p>
                <div>{f.tags.map((t) => <span className="tag-pill" key={t}>{t}</span>)}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== Use cases ===== */}
      <section className="section" id="use-cases" style={{ paddingTop: 0 }}>
        <div className="container">
          <div className="section-head">
            <div className="kicker">What people do</div>
            <h2>Files, code, servers, break-fix</h2>
          </div>
          <div className="usecase-grid">
            <div className="glass-frost-blue usecase-card">
              <Icon name="folder" size={26} color="#93c5fd" />
              <h3>Files &amp; documents</h3>
              <p>Finding things, comparing versions, renaming and sorting, searching large local archives — “put the October invoices in one folder”.</p>
            </div>
            <div className="glass-frost-blue usecase-card">
              <Icon name="code" size={26} color="#c4b5fd" />
              <h3>Code &amp; projects</h3>
              <p>Writing, running and fixing code on your own machine — with your uncommitted changes, your branches, your test suite.</p>
            </div>
            <div className="glass-frost-blue usecase-card">
              <Icon name="server" size={26} color="#6ee7b7" />
              <h3>Servers &amp; devices</h3>
              <p>Checking a VPS, deploying a change, reading logs, restarting services — from your phone while you are away from the desk.</p>
            </div>
            <div className="glass-frost-blue usecase-card">
              <Icon name="wrench" size={26} color="#fdba74" />
              <h3>Troubleshooting</h3>
              <p>Why a program will not start, a disk that filled up, a service that stopped — with real logs instead of guesses.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ===== How it works ===== */}
      <section className="section" id="how" style={{ background: 'rgba(2,6,14,0.45)', borderTop: '1px solid var(--line)', borderBottom: '1px solid var(--line)' }}>
        <div className="container">
          <div className="section-head">
            <div className="kicker">How it works</div>
            <h2>Four steps to a computer in every chat</h2>
          </div>
          <div className="steps">
            {[
              { n: '01 / 04', t: 'Sign up', d: 'Create an account in the dashboard — email + password, or the seeded demo account when self-hosting.' },
              { n: '02 / 04', t: 'Connect a device', d: 'Run zes-connect remote on any machine. It shows a code; confirm it in the dashboard. Revoke any time.' },
              { n: '03 / 04', t: 'Connect your AI client', d: 'ChatGPT plugin, Claude connector, or any MCP client pointed at your endpoint with OAuth.' },
              { n: '04 / 04', t: 'Start chatting', d: '“Put the October invoices in one folder.” Your assistant works on the machine and reports back.' },
            ].map((s) => (
              <div className="glass-card step-card" key={s.n}>
                <div className="step-num">{s.n}</div>
                <h3>{s.t}</h3>
                <p>{s.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== Prompt library preview ===== */}
      <section className="section" id="prompts">
        <div className="container">
          <div className="section-head">
            <div className="kicker">Prompt library</div>
            <h2>60+ battle-tested workflows</h2>
            <p className="sub">Across development, automation and optimization — click any of them into your next chat.</p>
          </div>
          <div className="prompt-grid">
            {prompts.map((p) => (
              <div className="glass-card prompt-card" key={p.id}>
                <h3>{p.title}</h3>
                <p>{p.description}</p>
                <code>{(p.categories || [])[0]}</code>
              </div>
            ))}
          </div>
          <div style={{ textAlign: 'center', marginTop: 28 }}>
            <button className="glass-btn-frost" onClick={() => navigate('/library')}>Browse all prompts <Icon name="arrowRight" size={15} /></button>
          </div>
        </div>
      </section>

      {/* ===== FAQ ===== */}
      <section className="section" id="faq" style={{ paddingTop: 0 }}>
        <div className="container">
          <div className="section-head">
            <div className="kicker">FAQ</div>
            <h2>Questions, answered</h2>
          </div>
          <div className="faq-list">
            {faqs.map((f, i) => (
              <div className="faq-item" key={i}>
                <button className="faq-q" onClick={() => setOpenFaq(openFaq === i ? -1 : i)} aria-expanded={openFaq === i}>
                  {f.q}
                  <Icon name={openFaq === i ? 'x' : 'plus'} size={16} />
                </button>
                {openFaq === i && <div className="faq-a">{f.a}</div>}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== Footer ===== */}
      <footer className="footer">
        <div className="container">
          <div className="footer-grid">
            <div>
              <Link to="/" className="brand" style={{ marginBottom: 12 }}><img src="/zes-logo.png" alt="zes-connect" style={{ width: 30, height: 30, borderRadius: 8 }} /> zes-connect</Link>
              <p className="dim" style={{ fontSize: '0.85rem', margin: '12px 0 0', maxWidth: 300 }}>Open-source MCP server and self-hostable dashboard. Your computer, in every chat.</p>
            </div>
            <div>
              <h5>Product</h5>
              <Link to="/app">Manage devices</Link>
              <Link to="/library">Prompt library</Link>
              <a href="#install">Install</a>
              <a href="#faq">FAQ</a>
            </div>
            <div>
              <h5>Resources</h5>
              <a href="https://github.com/ZESCODE/zes-connect" target="_blank" rel="noreferrer">GitHub</a>
              <Link to="/help">Help &amp; troubleshooting</Link>
              <a href="https://github.com/ZESCODE/zes-connect/blob/main/README.md" target="_blank" rel="noreferrer">Docs &amp; README</a>
              <a href="https://github.com/ZESCODE/zes-connect/issues" target="_blank" rel="noreferrer">Report an issue</a>
            </div>
            <div>
              <h5>Legal</h5>
              <a href="https://github.com/ZESCODE/zes-connect/blob/main/PRIVACY.md" target="_blank" rel="noreferrer">Privacy</a>
              <a href="https://github.com/ZESCODE/zes-connect/blob/main/SECURITY.md" target="_blank" rel="noreferrer">Security</a>
              <a href="https://github.com/ZESCODE/zes-connect/blob/main/LICENSE" target="_blank" rel="noreferrer">MIT License</a>
            </div>
          </div>
          <div className="footer-bottom">
            <span>© {new Date().getFullYear()} ZESCODE. zes-connect is a fork of <a href="https://github.com/wonderwhy-er/DesktopCommanderMCP" target="_blank" rel="noreferrer">Desktop Commander MCP</a> (MIT). Original copyright notice retained in LICENSE.</span>
            <span>Built with the Frost design system · <a href="https://github.com/ZESCODE/frost-cards" target="_blank" rel="noreferrer">frost-cards</a></span>
          </div>
        </div>
      </footer>
    </>
  );
}
