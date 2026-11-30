// Tiny API client for the zes-connect dashboard backend.
// The browser always talks to same-origin /api (proxied by Vite in dev).

const TOKEN_KEY = 'zes-connect.session';

export function getToken() {
  try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
}
export function setToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {}
}

export async function api(path, { method = 'GET', body, auth = true } = {}) {
  const headers = {};
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (auth) {
    const token = getToken();
    if (token) headers.authorization = `Bearer ${token}`;
  }
  const res = await fetch(`/api${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try { data = await res.json(); } catch { /* no body */ }
  if (!res.ok) {
    const message = data?.error || `Request failed (${res.status})`;
    const err = new Error(message);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

// Device-flow endpoints do not require a user session.
export const deviceFlow = {
  start: (clientName) => api('/auth/device/code', { method: 'POST', body: { client_name: clientName || 'remote-device' }, auth: false }),
  token: (deviceCode) => api('/auth/device/token', { method: 'POST', body: { device_code: deviceCode }, auth: false }),
};
