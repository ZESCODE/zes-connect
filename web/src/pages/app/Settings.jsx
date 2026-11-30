import React, { useEffect, useState } from 'react';
import { api, setToken } from '../../api.js';
import { Icon, ConfirmModal, CopyButton, useToast, timeAgo } from '../../components.jsx';

export default function Settings() {
  const toast = useToast();
  const [me, setMe] = useState(null);
  const [clients, setClients] = useState([]);
  const [config, setConfig] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [confirmRevokeAll, setConfirmRevokeAll] = useState(false);
  const [newToken, setNewToken] = useState(null);
  const [tokenName, setTokenName] = useState('Manual token');
  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  const load = () => {
    api('/auth/me').then(setMe).catch(() => {});
    api('/clients').then((d) => setClients(d.clients || [])).catch(() => {});
    api('/config').then((d) => setConfig(d.entries || [])).catch(() => {});
  };
  useEffect(load, []);

  const toggleMfa = async () => {
    const next = !me?.mfaEnabled;
    try {
      const res = await api('/auth/mfa', { method: 'POST', body: { enabled: next } });
      setMe(res.user);
      toast(next ? 'MFA enforcement enabled for this account' : 'MFA disabled — we strongly recommend keeping it on', next ? 'ok' : 'err');
    } catch (err) { toast(err.message, 'err'); }
  };

  const mintToken = async () => {
    try {
      const res = await api('/clients', { method: 'POST', body: { client: tokenName.trim() || 'Manual token' } });
      setNewToken(res.token);
      toast('Token generated — copy it now, it will not be shown again');
      load();
    } catch (err) { toast(err.message, 'err'); }
  };

  const revokeClient = async (client) => {
    try {
      await api(`/clients/${client.id}`, { method: 'DELETE' });
      toast(`${client.client} token revoked`);
      load();
    } catch (err) { toast(err.message, 'err'); }
  };

  const saveConfig = async (entry) => {
    const value = drafts[entry.key] ?? entry.value;
    try {
      await api('/config', { method: 'PUT', body: { key: entry.key, value } });
      toast(`${entry.key} saved`);
      load();
    } catch (err) { toast(err.message || `Could not save ${entry.key}`, 'err'); }
  };

  const revokeAllDevices = async () => {
    setConfirmRevokeAll(false);
    try {
      const res = await api('/devices/revoke-all', { method: 'POST' });
      toast(`Revoked ${res.revoked} ${res.revoked === 1 ? 'device' : 'devices'}`);
    } catch (err) { toast(err.message, 'err'); }
  };

  const clientIcon = (name = '') => {
    const n = name.toLowerCase();
    if (n.includes('chatgpt')) return 'zap';
    if (n.includes('claude')) return 'spark';
    if (n.includes('cursor') || n.includes('vscode')) return 'code';
    return 'key';
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 880 }}>

      {/* Account + MFA */}
      <section className="glass-card panel">
        <div className="panel-head"><h2>Account</h2><span className="glass-badge badge-blue">{me?.plan || 'community'} plan</span></div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div className="avatar" style={{ width: 52, height: 52, fontSize: '1.1rem', borderRadius: 14 }}>{(me?.email || '?').slice(0, 2).toUpperCase()}</div>
          <div>
            <div style={{ color: '#fff', fontWeight: 650 }}>{me?.email}</div>
            <div className="faint" style={{ fontSize: '0.78rem' }}>Signed in · user id {me?.id}</div>
          </div>
        </div>
        <div className="glass-frost-orange" style={{ marginTop: 16, padding: '14px 16px', borderRadius: 12, display: 'flex', alignItems: 'center', gap: 14 }}>
          <Icon name="shield" size={26} color="#fdba74" />
          <div style={{ flex: 1, fontSize: '0.85rem', color: '#ffedd5' }}>
            <strong>Enable multi-factor authentication.</strong>
            <div style={{ color: '#d6b19a', marginTop: 3 }}>Connected AI clients act with your permissions. Turning on MFA requires a second factor for dashboard sign-in and is strongly encouraged before adding agents.</div>
          </div>
          <button className="toggle" role="switch" aria-checked={!!me?.mfaEnabled} aria-label="Toggle MFA" onClick={toggleMfa} />
        </div>
      </section>

      {/* Connected AI clients */}
      <section className="glass-card panel">
        <div className="panel-head"><h2>Connected AI clients</h2><span className="faint" style={{ fontSize: '0.78rem' }}>Treat these like passwords</span></div>
        {clients.length === 0 && <p className="dim" style={{ fontSize: '0.88rem' }}>No AI client has been authorized yet.</p>}
        {clients.map((c) => (
          <div className="client-token-row" key={c.id}>
            <div className="glass-frost-blue" style={{ width: 40, height: 40, borderRadius: 12, display: 'grid', placeItems: 'center' }}>
              <Icon name={clientIcon(c.client)} size={19} color="#93c5fd" />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ color: '#fff', fontWeight: 600, fontSize: '0.9rem' }}>{c.client}</div>
              <div className="faint" style={{ fontSize: '0.72rem' }}>Authorized {timeAgo(c.createdAt)} · scopes: {(c.scopes || []).join(', ') || 'tools:execute'}{c.lastUsed ? ` · last used ${timeAgo(c.lastUsed)}` : ''}</div>
            </div>
            <button className="glass-btn-danger" onClick={() => revokeClient(c)}>Revoke</button>
          </div>
        ))}
        {newToken && (
          <div className="glass-frost-blue" style={{ marginTop: 12, padding: '12px 14px', borderRadius: 12 }}>
            <div style={{ fontSize: '0.78rem', color: '#bfdbfe', marginBottom: 8 }}><strong>One-time token for {tokenName}.</strong> Store it somewhere safe — it will never be shown again.</div>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <code className="mono" style={{ flex: 1, fontSize: '0.72rem', overflowX: 'auto', whiteSpace: 'nowrap', color: '#93c5fd' }}>{newToken}</code>
              <CopyButton text={newToken} className="glass-btn glass-btn-sm" />
            </div>
          </div>
        )}
        <div style={{ display: 'flex', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
          <input className="glass-input" style={{ maxWidth: 260 }} value={tokenName} onChange={(e) => setTokenName(e.target.value)} placeholder="Token label (e.g. ChatGPT laptop)" aria-label="Token label" />
          <button className="glass-btn" onClick={mintToken}><Icon name="key" size={14} /> Generate MCP token</button>
        </div>
        <p className="faint" style={{ fontSize: '0.72rem', marginTop: 10 }}>Use this bearer token for any MCP client that cannot run the OAuth flow, or to connect Claude/Cursor directly to <code className="mono">{origin}/mcp</code>.</p>
      </section>

      {/* Server configuration */}
      <section className="glass-card panel">
        <div className="panel-head"><h2>Server configuration</h2><span className="faint" style={{ fontSize: '0.78rem' }}>Applies to the zes-connect MCP server</span></div>
        {config.map((entry) => (
          <div className="config-row" key={entry.key}>
            <div>
              <div className="config-key">{entry.key}</div>
              <div className="config-desc">{entry.description}</div>
            </div>
            <div>
              {entry.valueType === 'boolean'
                ? <button className="toggle" role="switch" aria-checked={!!(drafts[entry.key] ?? entry.value)} aria-label={entry.key} onClick={() => setDrafts({ ...drafts, [entry.key]: !(drafts[entry.key] ?? entry.value) })} />
                : <input className="glass-input" style={{ fontFamily: entry.valueType === 'number' ? 'var(--mono)' : 'inherit' }}
                    type={entry.valueType === 'number' ? 'number' : 'text'}
                    value={Array.isArray(drafts[entry.key] ?? entry.value) ? (drafts[entry.key] ?? entry.value).join(', ') : (drafts[entry.key] ?? entry.value ?? '')}
                    onChange={(e) => setDrafts({ ...drafts, [entry.key]: e.target.value })}
                    aria-label={entry.key} />}
            </div>
            <button className="glass-btn glass-btn-sm" onClick={() => saveConfig(entry)}><Icon name="check" size={13} /> Save</button>
          </div>
        ))}
        <p className="faint" style={{ fontSize: '0.73rem', marginTop: 12 }}>Array values are comma-separated. Changes are validated server-side; the MCP server applies dynamic config without a restart where supported.</p>
      </section>

      {/* Remote endpoint */}
      <section className="glass-card panel">
        <div className="panel-head"><h2>Remote endpoint</h2></div>
        <p className="dim" style={{ fontSize: '0.85rem', marginTop: 0 }}>Point any MCP client at this URL. OAuth authorization is scoped per client and revocable above.</p>
        <div className="endpoint-box" style={{ margin: 0 }}>
          <code>{origin}/mcp</code>
          <CopyButton text={`${origin}/mcp`} />
        </div>
      </section>

      {/* Danger zone */}
      <section className="glass-frost-red panel">
        <div className="panel-head"><h2 style={{ color: '#fecaca' }}>Danger zone</h2></div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
          <div style={{ fontSize: '0.85rem', color: '#fecaca' }}><strong>Revoke all devices</strong><div style={{ color: '#e5a8a8' }}>Destroys every device token and AI-client grant. Nothing can call your machines until re-paired.</div></div>
          <button className="glass-btn-danger" onClick={() => setConfirmRevokeAll(true)}><Icon name="trash" size={13} /> Revoke everything</button>
        </div>
      </section>

      {confirmRevokeAll && (
        <ConfirmModal title="Revoke ALL devices and AI clients?" confirmLabel="Revoke everything" danger
          body="Every paired machine loses access immediately and every AI client token is destroyed. Your account and history stay; only credentials are rotated. You will need to re-pair each device."
          onConfirm={revokeAllDevices} onCancel={() => setConfirmRevokeAll(false)} />
      )}
    </div>
  );
}
