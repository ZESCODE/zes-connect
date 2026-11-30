import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate, useLocation, Link } from 'react-router-dom';
import { api, setToken } from '../../api.js';
import { Icon } from '../../components.jsx';

export default function Layout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [user, setUser] = useState(null);

  useEffect(() => {
    api('/auth/me').then(setUser).catch(() => { setToken(null); navigate('/app/login', { replace: true }); });
  }, [navigate]);

  const pageTitle = {
    '/app': ['Overview', 'Your remote compute at a glance'],
    '/app/devices': ['Devices', 'Paired machines, their status, and revocation'],
    '/app/activity': ['Activity', 'Recent tool calls and usage across your devices'],
    '/app/settings': ['Settings', 'Account, connected AI clients, and server configuration'],
    '/app/feedback': ['Feedback', 'Tell us what is broken, slow, or missing'],
  }[location.pathname] || ['zes-connect', ''];

  const nav = [
    { to: '/app', end: true, icon: 'grid', label: 'Overview' },
    { to: '/app/devices', icon: 'laptop', label: 'Devices' },
    { to: '/app/activity', icon: 'pulse', label: 'Activity' },
  ];
  const navSecondary = [
    { to: '/library', icon: 'book', label: 'Prompt Library' },
    { to: '/app/settings', icon: 'settings', label: 'Settings' },
    { to: '/app/feedback', icon: 'message', label: 'Feedback' },
    { to: '/help', icon: 'shield', label: 'Help' },
  ];

  const initials = (user?.email || '?').slice(0, 2).toUpperCase();

  return (
    <div className="dash-shell">
      <aside className="sidebar">
        <Link to="/" className="brand"><img src="/zes-logo.png" alt="zes-connect" /> zes-connect</Link>
        {nav.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => `side-link${isActive ? ' active' : ''}`}>
            <Icon name={n.icon} size={17} /> {n.label}
          </NavLink>
        ))}
        <div className="side-section">Workspace</div>
        {navSecondary.map((n) => (
          <NavLink key={n.to} to={n.to} className={({ isActive }) => `side-link${isActive ? ' active' : ''}`}>
            <Icon name={n.icon} size={17} /> {n.label}
          </NavLink>
        ))}
        <div className="side-foot">
          <div className="user-chip">
            <div className="avatar">{initials}</div>
            <div style={{ minWidth: 0 }}>
              <div className="email">{user?.email || '…'}</div>
              <div className="plan">{user?.plan || 'community'} plan</div>
            </div>
          </div>
          <button className="side-link" style={{ width: '100%', border: 'none', background: 'none', cursor: 'pointer', textAlign: 'left' }}
            onClick={() => { setToken(null); navigate('/app/login', { replace: true }); }}>
            <Icon name="logout" size={17} /> Sign out
          </button>
        </div>
      </aside>
      <main className="dash-main">
        <div className="dash-top">
          <div>
            <h1>{pageTitle[0]}</h1>
            <div className="sub">{pageTitle[1]}</div>
          </div>
          <span className="glass-badge badge-blue"><span className="bullet info" style={{ width: 7, height: 7 }} /> Self-hosted</span>
        </div>
        <Outlet context={{ user }} />
      </main>
    </div>
  );
}
