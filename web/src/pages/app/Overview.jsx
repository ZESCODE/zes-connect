import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../api.js';
import { StatCard, BarChart, Icon, timeAgo, fmtDuration, useToast } from '../../components.jsx';

export default function Overview() {
  const navigate = useNavigate();
  const toast = useToast();
  const [stats, setStats] = useState(null);
  const [activity, setActivity] = useState([]);
  const [usage, setUsage] = useState([]);
  const [devices, setDevices] = useState([]);
  const [pinging, setPinging] = useState(null);

  const load = () => {
    api('/usage/stats').then((d) => { setStats(d); setUsage(d.callsByDay || []); }).catch(() => {});
    api('/activity?limit=6').then((d) => setActivity(d.activity || [])).catch(() => {});
    api('/devices').then((d) => setDevices(d.devices || [])).catch(() => {});
  };
  useEffect(load, []);

  const quickPing = async (device) => {
    setPinging(device.id);
    try {
      const res = await api(`/devices/${device.id}/exec`, { method: 'POST', body: { tool: 'ping' } });
      toast(`Ping → ${device.name}: ${res.result?.output || 'pong'} (${fmtDuration(res.result?.durationMs)})`);
      load();
    } catch (err) {
      toast(err.message || 'Ping failed', 'err');
    } finally {
      setPinging(null);
    }
  };

  const onlineDevices = devices.filter((d) => d.online);

  return (
    <>
      <div className="stat-grid">
        <StatCard label="Devices online" value={stats ? `${stats.devicesOnline}/${stats.devicesTotal}` : '…'} icon="laptop"
          foot={stats?.devicesOnline ? 'All reachable agents healthy' : 'No device reachable'} />
        <StatCard label="Tool calls · 24h" value={stats?.calls24h ?? '…'} icon="pulse"
          foot={<span>{stats?.calls24hDelta != null && <span className={stats.calls24hDelta >= 0 ? 'trend-up' : 'trend-down'}>{stats.calls24hDelta >= 0 ? '▲' : '▼'} {Math.abs(stats.calls24hDelta)}%</span>} vs previous day</span>} />
        <StatCard label="Success rate · 7d" value={stats ? `${stats.successRate7d}%` : '…'} icon="check"
          foot="Across all paired devices" />
        <StatCard label="AI clients" value={stats?.aiClients ?? '…'} icon="key"
          foot="Scoped OAuth tokens issued" />
      </div>

      <div className="grid-2">
        <div className="glass-frost-blue panel">
          <div className="panel-head">
            <h2>Tool calls · last 14 days</h2>
            <Link to="/app/activity" style={{ fontSize: '0.8rem' }}>View all →</Link>
          </div>
          <BarChart data={usage.map((d) => ({ label: d.date.slice(5), value: d.calls }))} />
          <div style={{ display: 'flex', gap: 18, marginTop: 14, flexWrap: 'wrap' }}>
            {(stats?.topTools || []).map((t) => (
              <div key={t.tool} style={{ fontSize: '0.75rem' }}>
                <span className="mono" style={{ color: '#93c5fd' }}>{t.tool}</span>
                <span className="faint"> · {t.calls}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-card panel">
          <div className="panel-head">
            <h2>Quick actions</h2>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {onlineDevices[0] && (
              <button className="glass-btn" style={{ justifyContent: 'flex-start' }} onClick={() => quickPing(onlineDevices[0])} disabled={pinging === onlineDevices[0].id}>
                <Icon name="pulse" size={16} color="#93c5fd" /> {pinging === onlineDevices[0].id ? 'Pinging…' : `Ping ${onlineDevices[0].name}`}
              </button>
            )}
            <button className="glass-btn" style={{ justifyContent: 'flex-start' }} onClick={() => navigate('/app/devices')}>
              <Icon name="plus" size={16} color="#93c5fd" /> Pair a new device
            </button>
            <button className="glass-btn" style={{ justifyContent: 'flex-start' }} onClick={() => navigate('/app/devices')}>
              <Icon name="laptop" size={16} color="#93c5fd" /> Manage devices &amp; revocation
            </button>
            <button className="glass-btn" style={{ justifyContent: 'flex-start' }} onClick={() => navigate('/app/settings')}>
              <Icon name="settings" size={16} color="#93c5fd" /> Server configuration
            </button>
            <Link className="glass-btn" style={{ justifyContent: 'flex-start' }} to="/library">
              <Icon name="book" size={16} color="#93c5fd" /> Browse the prompt library
            </Link>
          </div>
        </div>
      </div>

      <div className="glass-card panel">
        <div className="panel-head">
          <h2>Recent activity</h2>
          <Link to="/app/activity" style={{ fontSize: '0.8rem' }}>Full feed →</Link>
        </div>
        {activity.length === 0 && <p className="dim" style={{ fontSize: '0.88rem' }}>No tool calls recorded yet. Once an AI client talks to your devices, every call lands here.</p>}
        {activity.map((row) => (
          <div className="activity-row" key={row.id}>
            <span className={`bullet ${row.status === 'success' ? 'success' : 'destructive'}`} style={{ marginTop: 6 }} />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="activity-tool">{row.tool}</div>
              <div className="activity-meta">
                <span>{row.deviceName}</span><span>{timeAgo(row.ts)}</span><span>{fmtDuration(row.durationMs)}</span>
                {row.summary && <span style={{ color: 'var(--text-dim)' }}>· {row.summary}</span>}
              </div>
            </div>
            <span className={`glass-badge ${row.status === 'success' ? 'badge-green' : 'badge-red'}`}>{row.status}</span>
          </div>
        ))}
      </div>
    </>
  );
}
