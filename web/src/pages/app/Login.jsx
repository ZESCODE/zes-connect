import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { api, setToken, getToken } from '../../api.js';
import { useToast } from '../../components.jsx';

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const [mode, setMode] = useState('signin'); // signin | signup
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const dest = location.state?.from?.pathname || '/app';

  useEffect(() => { if (getToken()) navigate(dest, { replace: true }); }, [dest, navigate]);

  const submit = async (e) => {
    e?.preventDefault();
    setBusy(true);
    try {
      const res = await api(mode === 'signin' ? '/auth/login' : '/auth/signup', { method: 'POST', body: { email, password }, auth: false });
      setToken(res.token);
      toast(mode === 'signin' ? 'Welcome back' : 'Account created — welcome to zes-connect');
      navigate(dest, { replace: true });
    } catch (err) {
      toast(err.message || 'Authentication failed', 'err');
    } finally {
      setBusy(false);
    }
  };

  const loginDemo = async () => {
    setBusy(true);
    try {
      const res = await api('/auth/demo', { method: 'POST', auth: false });
      setToken(res.token);
      toast('Signed in with the demo account');
      navigate(dest, { replace: true });
    } catch (err) {
      toast(err.message || 'Demo login failed — seed data may be disabled', 'err');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-shell">
      <div className="glass-card auth-card">
        <img className="logo" src="/zes-logo.png" alt="zes-connect" />
        <h1>zes-connect<span className="beta-pill">BETA</span></h1>
        <p className="sub">Connect to use zes-connect Remote MCP</p>

        <form onSubmit={submit} style={{ textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <label className="field" htmlFor="email">Email</label>
            <input id="email" className="glass-input" type="email" required autoComplete="email" placeholder="you@company.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <label className="field" htmlFor="password">Password</label>
            <input id="password" className="glass-input" type="password" required minLength={6} autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} placeholder={mode === 'signin' ? 'Your password' : 'Choose a password (min 6 chars)'} value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <button className="glass-btn-frost" type="submit" disabled={busy} style={{ justifyContent: 'center' }}>
            {busy ? 'One moment…' : mode === 'signin' ? 'Sign in with email' : 'Create account'}
          </button>
        </form>

        <button className="glass-btn" onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')} disabled={busy} style={{ width: '100%', justifyContent: 'center', marginTop: 10 }}>
          {mode === 'signin' ? 'New here? Create an account' : 'Have an account? Sign in'}
        </button>

        <div className="divider">or</div>

        <button className="glass-btn" onClick={loginDemo} disabled={busy} style={{ width: '100%', justifyContent: 'center' }}>
          ⚡ Continue with demo account
        </button>
        <p className="faint" style={{ fontSize: '0.68rem', marginTop: 8 }}>Seeded demo data — two devices online, one offline, two weeks of activity.</p>

        <p className="auth-foot">
          <Link to="/help">Help</Link> · <a href="https://github.com/ZESCODE/zes-connect/blob/main/PRIVACY.md">Privacy</a> · <Link to="/app/verify">Have a pairing code?</Link>
        </p>
      </div>
    </div>
  );
}
