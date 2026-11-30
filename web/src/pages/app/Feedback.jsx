import React, { useState } from 'react';
import { api } from '../../api.js';
import { Icon, useToast } from '../../components.jsx';

export default function Feedback() {
  const toast = useToast();
  const [type, setType] = useState('bug');
  const [message, setMessage] = useState('');
  const [diagnostics, setDiagnostics] = useState(true);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (message.trim().length < 10) { toast('Please write at least a sentence or two', 'err'); return; }
    setBusy(true);
    try {
      await api('/feedback', { method: 'POST', body: { type, message, diagnostics } });
      setDone(true);
    } catch (err) {
      toast(err.message || 'Could not send feedback', 'err');
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div className="glass-card panel" style={{ maxWidth: 560, textAlign: 'center', padding: '48px 32px' }}>
        <div className="glass-frost-green" style={{ width: 72, height: 72, borderRadius: '50%', display: 'grid', placeItems: 'center', margin: '0 auto 16px' }}>
          <Icon name="check" size={32} color="#4ade80" />
        </div>
        <h2 style={{ color: '#fff', margin: '0 0 8px' }}>Thanks — feedback received</h2>
        <p className="dim" style={{ fontSize: '0.9rem' }}>Stored locally in your dashboard data directory under <code className="mono">feedback</code>. ZESCODE reviews these for every release.</p>
        <button className="glass-btn-frost" style={{ marginTop: 10 }} onClick={() => { setDone(false); setMessage(''); }}>Send another</button>
      </div>
    );
  }

  return (
    <form className="glass-card panel" style={{ maxWidth: 640 }} onSubmit={submit}>
      <div className="panel-head"><h2>Send feedback</h2><span className="glass-badge badge-faint">stored locally</span></div>
      <label className="field" htmlFor="ftype">Type</label>
      <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
        {['bug', 'idea', 'other'].map((t) => (
          <button key={t} type="button" className={type === t ? 'glass-btn-frost glass-btn-sm' : 'glass-btn glass-btn-sm'} onClick={() => setType(t)}>
            {t === 'bug' ? '🐞 Bug' : t === 'idea' ? '💡 Idea' : '💬 Other'}
          </button>
        ))}
      </div>
      <label className="field" htmlFor="fmsg">What happened?</label>
      <textarea id="fmsg" className="glass-input" rows={6} value={message} onChange={(e) => setMessage(e.target.value)}
        placeholder="e.g. The device agent disconnects whenever the laptop sleeps. Expected: it reconnects within a minute…" required />
      <label style={{ display: 'flex', gap: 10, alignItems: 'center', margin: '14px 2px', fontSize: '0.83rem', color: 'var(--text-dim)', cursor: 'pointer' }}>
        <input type="checkbox" checked={diagnostics} onChange={(e) => setDiagnostics(e.target.checked)} /> Include diagnostics (agent version, platform, last 5 tool call ids — never file contents)
      </label>
      <button className="glass-btn-frost" type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send feedback'} <Icon name="arrowRight" size={14} /></button>
    </form>
  );
}
