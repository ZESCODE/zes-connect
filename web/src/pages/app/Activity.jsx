import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../../api.js';
import { Icon, timeAgo, fmtDuration } from '../../components.jsx';

export default function Activity() {
  const [rows, setRows] = useState([]);
  const [tools, setTools] = useState([]);
  const [tool, setTool] = useState('all');
  const [status, setStatus] = useState('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const params = new URLSearchParams({ limit: '100' });
    if (tool !== 'all') params.set('tool', tool);
    if (status !== 'all') params.set('status', status);
    api(`/activity?${params}`).then((d) => {
      if (cancelled) return;
      setRows(d.activity || []);
      setTools(d.tools || []);
    }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [tool, status]);

  const toolCounts = useMemo(() => {
    const m = new Map();
    for (const r of rows) m.set(r.tool, (m.get(r.tool) || 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  }, [rows]);
  const maxTool = Math.max(...toolCounts.map(([, n]) => n), 1);

  return (
    <div className="grid-2" style={{ gridTemplateColumns: '1.9fr 1fr' }}>
      <div className="glass-card panel">
        <div className="panel-head">
          <h2>Tool call log</h2>
          <div style={{ display: 'flex', gap: 8 }}>
            <select className="glass-input" style={{ width: 'auto', padding: '7px 10px', fontSize: '0.82rem' }} value={tool} onChange={(e) => setTool(e.target.value)} aria-label="Filter by tool">
              <option value="all">All tools</option>
              {tools.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            <select className="glass-input" style={{ width: 'auto', padding: '7px 10px', fontSize: '0.82rem' }} value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
              <option value="all">All statuses</option>
              <option value="success">Success</option>
              <option value="error">Error</option>
            </select>
          </div>
        </div>
        {loading && <p className="dim">Loading activity…</p>}
        {!loading && rows.length === 0 && <p className="dim" style={{ fontSize: '0.88rem' }}>Nothing matches these filters yet.</p>}
        {rows.map((row) => (
          <div className="activity-row" key={row.id}>
            <span className={`bullet ${row.status === 'success' ? 'success' : 'destructive'}`} style={{ marginTop: 6 }} />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="activity-tool">{row.tool}</div>
              <div className="activity-meta">
                <span>{row.deviceName}</span>
                <span>{new Date(row.ts).toLocaleString()}</span>
                <span>{fmtDuration(row.durationMs)}</span>
                {row.summary && <span style={{ color: 'var(--text-dim)' }}>· {row.summary}</span>}
              </div>
            </div>
            <span className={`glass-badge ${row.status === 'success' ? 'badge-green' : 'badge-red'}`}>{row.status}</span>
          </div>
        ))}
      </div>

      <div className="glass-frost-blue panel" style={{ alignSelf: 'start' }}>
        <div className="panel-head"><h2>Most used tools</h2></div>
        {toolCounts.length === 0 && <p className="dim" style={{ fontSize: '0.85rem' }}>No calls yet.</p>}
        {toolCounts.map(([name, n]) => (
          <div key={name} style={{ margin: '10px 0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', marginBottom: 5 }}>
              <span className="mono" style={{ color: '#bfdbfe' }}>{name}</span>
              <span className="faint">{n}</span>
            </div>
            <div className="proc-bar" style={{ height: 8 }}><div style={{ width: `${(n / maxTool) * 100}%` }} /></div>
          </div>
        ))}
        <div className="demo-pane" style={{ padding: '16px 4px 0' }}>
          <h4>Retention</h4>
          <p className="dim" style={{ fontSize: '0.8rem', margin: 0 }}>Activity is stored locally in your dashboard data directory. Prune it any time by stopping the server and editing <code className="mono">data/db.json</code>, or set <code className="mono">ZES_CONNECT_ACTIVITY_KEEP=1000</code>.</p>
        </div>
      </div>
    </div>
  );
}
