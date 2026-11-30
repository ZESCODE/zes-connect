import React, { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { api, getToken } from '../../api.js';
import { Icon, useToast } from '../../components.jsx';

export default function Verify() {
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const normalize = (v) => String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  const [code, setCode] = useState(() => normalize(searchParams.get('code')));
  const [busy, setBusy] = useState(false);
  const [authorized, setAuthorized] = useState(null); // device name when done

  const loggedIn = !!getToken();

  const authorize = async (e) => {
    e?.preventDefault();
    if (!loggedIn) {
      navigate('/app/login', { state: { from: location } });
      return;
    }
    setBusy(true);
    try {
      const res = await api('/auth/device/authorize', { method: 'POST', body: { user_code: code } });
      setAuthorized(res.device_name || 'device');
      toast('Device authorized — return to your terminal');
    } catch (err) {
      toast(err.message || 'That code did not match — check and retry', 'err');
    } finally {
      setBusy(false);
    }
  };

  if (authorized) {
    return (
      <div className="auth-shell">
        <div className="glass-card auth-card">
          <div style={{ display: 'grid', placeItems: 'center', marginBottom: 14 }}>
            <div className="glass-frost-green" style={{ width: 84, height: 84, borderRadius: '50%', display: 'grid', placeItems: 'center' }}>
              <Icon name="check" size={38} color="#4ade80" />
            </div>
          </div>
          <h1>Device linked</h1>
          <p className="sub"><strong style={{ color: '#fff' }}>{authorized}</strong> is now paired with your zes-connect account. Your terminal agent will reconnect within a few seconds.</p>
          <Link to="/app/devices" className="glass-btn-frost" style={{ justifyContent: 'center' }}>Go to devices <Icon name="arrowRight" size={14} /></Link>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-shell">
      <div className="glass-card auth-card">
        <img className="logo" src="/zes-logo.png" alt="zes-connect" />
        <h1>Link a device</h1>
        <p className="sub">Run <code className="mono" style={{ color: '#93c5fd' }}>zes-connect remote</code> on the machine you want to reach, then enter the code it shows.</p>
        <form onSubmit={authorize} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <input
            className="user-code"
            value={code.length > 4 ? `${code.slice(0, 4)}-${code.slice(4)}` : code}
            onChange={(e) => setCode(normalize(e.target.value))}
            placeholder="ABCD-EFGH"
            autoFocus
            aria-label="Verification code"
            required
          />
          <button className="glass-btn-frost" type="submit" disabled={busy || code.length < 8} style={{ justifyContent: 'center' }}>
            {busy ? 'Authorizing…' : 'Authorize this device'}
          </button>
        </form>
        <p className="auth-foot">
          {loggedIn
            ? <>Signed in — <Link to="/app">back to dashboard</Link></>
            : <>You will be asked to <Link to="/app/login" state={{ from: location }}>sign in first</Link>.</>}
        </p>
      </div>
    </div>
  );
}
