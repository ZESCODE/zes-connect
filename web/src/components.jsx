import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

/* ---------- Toast system ---------- */
const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const push = useCallback((message, kind = 'ok') => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t, { id, message, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toast-wrap">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.kind}`}>{t.message}</div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

/* ---------- Inline SVG icon set (stroke style, no deps) ---------- */
export function Icon({ name, size = 18, color = 'currentColor' }) {
  const common = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: color, strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };
  const paths = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
    monitor: <><rect x="2" y="3" width="20" height="14" rx="2" /><path d="M8 21h8M12 17v4" /></>,
    laptop: <><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M2 20h20" /></>,
    server: <><rect x="2" y="2" width="20" height="8" rx="2" /><rect x="2" y="14" width="20" height="8" rx="2" /><path d="M6 6h.01M6 18h.01" /></>,
    activity: <path d="M22 12h-4l-3 9L9 3l-3 9H2" />,
    pulse: <path d="M3 12h4l2-7 4 14 2-7h6" />,
    settings: <><circle cx="12" cy="12" r="3.2" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h0a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h0a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v0a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></>,
    message: <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />,
    book: <><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" /></>,
    shield: <><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></>,
    check: <path d="M20 6 9 17l-5-5" />,
    x: <><path d="M18 6 6 18M6 6l12 12" /></>,
    copy: <><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></>,
    plus: <path d="M12 5v14M5 12h14" />,
    power: <><path d="M18.36 6.64a9 9 0 1 1-12.73 0" /><path d="M12 2v10" /></>,
    trash: <><path d="M3 6h18" /><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6h14z" /></>,
    logout: <><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="M16 17l5-5-5-5M21 12H9" /></>,
    github: <path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.9c0-1.1-.4-1.9-.9-2.3 2.9-.3 6-1.4 6-6.2A5.1 5.1 0 0 0 19.9 3 4.7 4.7 0 0 0 19.8 0S18.8-.3 16.2 1.4a12.3 12.3 0 0 0-7 0C6.6-.3 5.6 0 5.6 0a4.7 4.7 0 0 0-.1 3 5.1 5.1 0 0 0-1.4 3.6c0 4.8 3.1 5.9 6 6.2-.4.4-.7 1-.8 2V20" />,
    zap: <path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z" />,
    terminal: <><path d="m4 17 6-6-6-6M12 19h8" /></>,
    folder: <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />,
    code: <><path d="m16 18 6-6-6-6M8 6l-6 6 6 6" /></>,
    serverStack: <><path d="M2 12h20M2 6h20M2 18h20" /></>,
    wrench: <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />,
    arrowRight: <><path d="M5 12h14M12 5l7 7-7 7" /></>,
    external: <><path d="M18 13v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /><path d="M15 3h6v6M10 14 21 3" /></>,
    key: <><circle cx="7.5" cy="15.5" r="5.5" /><path d="m21 2-9.6 9.6M15.5 7.5l3 3L22 7l-3-3" /></>,
    spark: <path d="M12 3l1.9 5.7L20 10l-6.1 1.3L12 17l-1.9-5.7L4 10l6.1-1.3L12 3z" />,
  };
  return <svg {...common}>{paths[name] || paths.spark}</svg>;
}

/* ---------- Stat card ---------- */
export function StatCard({ label, value, foot, icon, tone }) {
  return (
    <div className="glass-frost-blue stat-card">
      <div className="label">{icon && <Icon name={icon} size={14} color="#93c5fd" />}{label}</div>
      <div className="value">{value}</div>
      {foot && <div className="foot">{foot}</div>}
    </div>
  );
}

/* ---------- CSS bar chart ---------- */
export function BarChart({ data, formatLabel }) {
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <div className="chart" role="img" aria-label="Tool calls per day">
      {data.map((d) => (
        <div className="chart-col" key={d.label} title={`${d.label}: ${d.value} calls`}>
          <div className="chart-bar" style={{ height: `${Math.max(4, (d.value / max) * 118)}px` }} />
          <div className="chart-label">{formatLabel ? formatLabel(d.label) : d.label}</div>
        </div>
      ))}
    </div>
  );
}

/* ---------- Confirm modal ---------- */
export function ConfirmModal({ title, body, confirmLabel = 'Confirm', danger = true, onConfirm, onCancel }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onCancel(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);
  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div className="modal glass-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={title}>
        <h2>{title}</h2>
        <p className="dim" style={{ fontSize: '0.9rem', margin: '6px 0 20px' }}>{body}</p>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
          <button className="glass-btn" onClick={onCancel}>Cancel</button>
          <button className={danger ? 'glass-btn-danger' : 'glass-btn-frost'} onClick={onConfirm}>{confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}

/* ---------- Copy button ---------- */
export function CopyButton({ text, className = 'glass-btn glass-btn-sm' }) {
  const toast = useToast();
  return (
    <button className={className} onClick={async () => {
      try { await navigator.clipboard.writeText(text); toast('Copied to clipboard'); }
      catch { toast('Copy failed', 'err'); }
    }}>
      <Icon name="copy" size={14} /> Copy
    </button>
  );
}

/* ---------- Small helpers ---------- */
export function timeAgo(iso) {
  const then = new Date(iso).getTime();
  const diff = Math.max(0, Date.now() - then);
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}
export function fmtDuration(ms) {
  if (ms == null) return '—';
  return ms < 1000 ? `${ms}ms` : `${(ms / 1000).toFixed(1)}s`;
}
export function deviceIcon(platform = '') {
  const p = platform.toLowerCase();
  if (p.includes('darwin') || p.includes('mac')) return 'laptop';
  if (p.includes('linux') || p.includes('vps') || p.includes('server')) return 'server';
  return 'monitor';
}
