import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { Icon, useToast } from '../components.jsx';

export default function PromptLibrary() {
  const navigate = useNavigate();
  const toast = useToast();
  const [prompts, setPrompts] = useState([]);
  const [total, setTotal] = useState(0);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (category !== 'all') params.set('category', category);
    api(`/prompts?${params}`, { auth: false })
      .then((d) => { if (!cancelled) { setPrompts(d.prompts || []); setTotal(d.total ?? (d.prompts || []).length); } })
      .catch(() => { if (!cancelled) setPrompts([]); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [query, category]);

  const categories = useMemo(() => ['all', ...new Set(prompts.map((p) => (p.categories || [])[0]).filter(Boolean))], [prompts]);

  const copyPrompt = (p) => {
    const text = p.prompt || p.title;
    navigator.clipboard?.writeText(text).then(() => toast('Prompt copied to clipboard')).catch(() => toast('Copy failed', 'err'));
  };

  return (
    <>
      <header className="nav">
        <div className="container nav-inner">
          <Link to="/" className="brand"><img src="/zes-logo.png" alt="zes-connect" /> zes-connect</Link>
          <nav className="nav-links">
            <Link to="/">Home</Link>
            <Link to="/help">Help</Link>
            <Link to="/app" className="glass-btn-frost glass-btn-sm">Manage devices <Icon name="arrowRight" size={14} /></Link>
          </nav>
        </div>
      </header>

      <main className="container" style={{ padding: '56px 24px 80px' }}>
        <div className="section-head" style={{ marginBottom: 34 }}>
          <div className="kicker">Prompt library</div>
          <h2 style={{ fontSize: '2.2rem' }}>Battle-tested workflows</h2>
          <p className="sub">{total} prompts across development, automation, optimization and troubleshooting. Copy one, paste it into your chat, watch zes-connect work.</p>
        </div>

        <div style={{ display: 'flex', gap: 12, marginBottom: 22, flexWrap: 'wrap' }}>
          <input className="glass-input" style={{ maxWidth: 420 }} placeholder="Search prompts… (e.g. deploy, folder, tests)" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search prompts" />
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {categories.map((c) => (
              <button key={c} className={c === category ? 'glass-btn-frost glass-btn-sm' : 'glass-btn glass-btn-sm'} onClick={() => setCategory(c)}>
                {c === 'all' ? 'All' : c[0].toUpperCase() + c.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {loading && <p className="dim">Loading prompts…</p>}
        {!loading && prompts.length === 0 && (
          <div className="empty"><Icon name="book" size={40} color="#3b82f6" /><h3>No prompts match “{query}”</h3><p>Try a different search, or clear the category filter.</p></div>
        )}
        <div className="prompt-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
          {prompts.map((p) => (
            <div className="glass-card prompt-card" key={p.id}>
              <h3>{p.title}</h3>
              <p>{p.description}</p>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <code>{(p.categories || []).join(' · ') || 'general'}</code>
                <button className="glass-btn glass-btn-sm" onClick={() => copyPrompt(p)}><Icon name="copy" size={13} /> Copy</button>
              </div>
            </div>
          ))}
        </div>
      </main>

      <footer className="footer">
        <div className="container"><div className="footer-bottom" style={{ marginTop: 0, paddingTop: 0, border: 'none' }}>
          <span>© {new Date().getFullYear()} ZESCODE · zes-connect</span>
          <span><Link to="/">Home</Link> · <Link to="/help">Help</Link> · <Link to="/app">Dashboard</Link></span>
        </div></div>
      </footer>
    </>
  );
}
