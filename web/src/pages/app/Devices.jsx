import React, { useEffect, useRef, useState } from 'react';
import { api } from '../../api.js';
import { Icon, ConfirmModal, useToast, timeAgo, fmtDuration, deviceIcon } from '../../components.jsx';

export default function Devices() {
  const toast = useToast();
  const [devices, setDevices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [confirm, setConfirm] = useState(null); // {type, device}
  const [addOpen, setAddOpen] = useState(false);

  const load = () => api('/devices').then((d) => setDevices(d.devices || [])).catch(() => toast('Could not load devices', 'err')).finally(() => setLoading(false));
  useEffect(() => { load(); }, []); // eslint-disable-line

  // Poll while the add-device modal is open so a freshly paired machine appears live.
  useEffect(() => {
    if (!addOpen) return;
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, [addOpen]); // eslint-disable-line

  const exec = async (device, tool) => {
    setBusyId(device.id);
    try {
      const res = await api(`/devices/${device.id}/exec`, { method: 'POST', body: { tool } });
      toast(`${tool === 'ping' ? 'Ping' : 'Shutdown'} → ${device.name}: ${res.result?.output || 'done'}${res.result?.durationMs != null ? ` (${fmtDuration(res.result.durationMs)})` : ''}`);
      load();
    } catch (err) {
      toast(err.message || 'Command failed', 'err');
    } finally {
      setBusyId(null);
    }
  };

  const revoke = async (device) => {
    setConfirm(null);
    try {
      await api(`/devices/${device.id}`, { method: 'DELETE' });
      toast(`${device.name} revoked — its token was destroyed`);
      load();
    } catch (err) {
      toast(err.message || 'Revoke failed', 'err');
    }
  };

  const shutdown = (device) => {
    setConfirm(null);
    exec(device, 'shutdown_agent');
  };

  return (
    <>
      <div className="panel-head" style={{ marginBottom: 14 }}>
        <div className="dim" style={{ fontSize: '0.85rem' }}>{devices.length} paired {devices.length === 1 ? 'device' : 'devices'} · revoke takes effect immediately</div>
        <button className="glass-btn-frost" onClick={() => setAddOpen(true)}><Icon name="plus" size={15} /> Add device</button>
      </div>

      <div className="glass-card panel">
        {loading && <p className="dim">Loading devices…</p>}
        {!loading && devices.length === 0 && (
          <div className="empty">
            <Icon name="laptop" size={42} color="#3b82f6" />
            <h3>No devices yet</h3>
            <p>Pair your first machine with <code className="mono">zes-connect remote</code>, or keep the demo environment to explore.</p>
            <button className="glass-btn-frost" style={{ marginTop: 8 }} onClick={() => setAddOpen(true)}><Icon name="plus" size={14} /> Add device</button>
          </div>
        )}
        {devices.length > 0 && (
          <table className="table">
            <thead>
              <tr><th>Device</th><th>Status</th><th>Platform</th><th>Agent</th><th>Last seen</th><th>Calls</th><th style={{ textAlign: 'right' }}>Actions</th></tr>
            </thead>
            <tbody>
              {devices.map((d) => (
                <tr key={d.id}>
                  <td>
                    <div className="device-name">
                      <span className="glass-frost-blue" style={{ width: 34, height: 34, borderRadius: 10, display: 'grid', placeItems: 'center' }}>
                        <Icon name={deviceIcon(d.platform)} size={17} color="#93c5fd" />
                      </span>
                      <span>{d.name}<div className="device-meta">{d.id.slice(0, 12)}</div></span>
                    </div>
                  </td>
                  <td>{d.online
                    ? <span className="glass-badge badge-green"><span className="bullet success" />Online</span>
                    : <span className="glass-badge badge-faint"><span className="bullet" />Offline</span>}</td>
                  <td className="mono" style={{ fontSize: '0.78rem' }}>{d.platform || 'unknown'}</td>
                  <td className="mono" style={{ fontSize: '0.78rem' }}>{d.agentVersion || '—'}</td>
                  <td className="dim" style={{ fontSize: '0.82rem' }}>{timeAgo(d.lastSeen)}</td>
                  <td className="mono" style={{ fontSize: '0.82rem' }}>{d.calls ?? 0}</td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <button className="glass-btn glass-btn-sm" disabled={busyId === d.id || !d.online} title={d.online ? 'Round-trip ping through the agent' : 'Device is offline'} onClick={() => exec(d, 'ping')}>
                      <Icon name="pulse" size={13} /> Ping
                    </button>{' '}
                    <button className="glass-btn glass-btn-sm" disabled={busyId === d.id || !d.online} title="Ask the agent to shut down cleanly" onClick={() => setConfirm({ type: 'shutdown', device: d })}>
                      <Icon name="power" size={13} />
                    </button>{' '}
                    <button className="glass-btn-danger" title="Destroy this device token" onClick={() => setConfirm({ type: 'revoke', device: d })}>
                      <Icon name="trash" size={13} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Add-device modal */}
      {addOpen && <AddDeviceModal onClose={() => { setAddOpen(false); load(); }} />}

      {/* Confirmations */}
      {confirm?.type === 'revoke' && (
        <ConfirmModal title={`Revoke ${confirm.device.name}?`} danger confirmLabel="Revoke device"
          body="The device token is destroyed immediately. The machine stops receiving tool calls and must re-pair to reconnect. This cannot be undone."
          onConfirm={() => revoke(confirm.device)} onCancel={() => setConfirm(null)} />
      )}
      {confirm?.type === 'shutdown' && (
        <ConfirmModal title={`Shut down the agent on ${confirm.device.name}?`} danger={false} confirmLabel="Send shutdown"
          body="A shutdown command is queued for the device agent. The agent exits cleanly and the device shows as offline until it is started again. Paired credentials are NOT revoked."
          onConfirm={() => shutdown(confirm.device)} onCancel={() => setConfirm(null)} />
      )}
    </>
  );
}

function AddDeviceModal({ onClose }) {
  const [copied, setCopied] = useState(false);
  const cmd = 'npx @zescode/zes-connect@latest remote';
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal glass-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Add a device">
        <h2><Icon name="laptop" size={18} color="#93c5fd" style={{ verticalAlign: '-3px', marginRight: 8 }} />Add a device</h2>
        <p className="dim" style={{ fontSize: '0.88rem', margin: '8px 0 16px' }}>Run the agent on the machine you want to reach. It prints a one-time code — confirm it on the verification page and the device appears here automatically.</p>
        <label className="field">1 · On the target machine, run</label>
        <div className="codeblock" style={{ marginBottom: 14 }}>{cmd}
          <button className="glass-btn glass-btn-sm copy-btn" onClick={() => { navigator.clipboard?.writeText(cmd); setCopied(true); }}>{copied ? 'Copied ✓' : 'Copy'}</button>
        </div>
        <label className="field">2 · Then confirm the code it shows</label>
        <a href="/app/verify" className="glass-btn" style={{ width: '100%', justifyContent: 'center', marginBottom: 14 }}>Open verification page <Icon name="arrowRight" size={14} /></a>
        <div className="glass-frost-blue" style={{ padding: '12px 14px', borderRadius: 12, fontSize: '0.78rem', color: '#bfdbfe' }}>
          <strong>Listening…</strong> this panel polls for new devices. As soon as the agent completes the device-code flow, it will appear in the list behind this dialog.
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
          <button className="glass-btn-frost" onClick={onClose}>Done</button>
        </div>
      </div>
    </div>
  );
}
