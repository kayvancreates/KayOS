const UBUS_URL = '/ubus';
const ZERO_SID = '00000000000000000000000000000000';
const SID_KEY = 'kayos_ubus_sid';
const ROLE_KEY = 'kayos_role';

let rpcId = 1;
// "Stay signed in" keeps the session id, never the password, in localStorage.
// 14 days: older rpcd versions break on timeouts above about 24 days.
const REMEMBER_SECONDS = 14 * 24 * 3600;
const saved = (key) => sessionStorage.getItem(key) || localStorage.getItem(key);
let sessionId = saved(SID_KEY) || ZERO_SID;
let currentRole = saved(ROLE_KEY) || 'admin';
let onAuthExpired = null;
let demoModPromise = null;

export function isDemoMode() {
  if (typeof window === 'undefined') return false;
  if (window.KAYOS_DEMO === true) return true;
  const h = window.location.hostname || '';
  if (h.endsWith('.github.io')) return true;
  return new URLSearchParams(window.location.search).get('demo') === '1';
}

function getDemo() {
  if (!demoModPromise) demoModPromise = import('./demo-api.js');
  return demoModPromise;
}

export function setAuthExpiredHandler(fn) {
  onAuthExpired = fn;
}

export function getSessionId() {
  return sessionId;
}

export function getRole() {
  return currentRole;
}

export function setRole(role) {
  currentRole = role === 'member' ? 'member' : 'admin';
}

function storeSession(sid, role, remember) {
  sessionId = sid;
  setRole(role);
  for (const store of [sessionStorage, localStorage]) {
    store.removeItem(SID_KEY);
    store.removeItem(ROLE_KEY);
  }
  const store = remember ? localStorage : sessionStorage;
  store.setItem(SID_KEY, sessionId);
  store.setItem(ROLE_KEY, currentRole);
}

export function clearSession() {
  sessionId = ZERO_SID;
  currentRole = 'admin';
  for (const store of [sessionStorage, localStorage]) {
    store.removeItem(SID_KEY);
    store.removeItem(ROLE_KEY);
  }
}

// Ends the session on the router too, so a copied session id stops working
export async function logout() {
  const sid = sessionId;
  clearSession();
  if (isDemoMode() || sid === ZERO_SID) return;
  try { await ubusRaw(sid, 'session', 'destroy', {}, 4000); } catch {}
}

function deniedError(message) {
  const err = new Error(message);
  err.denied = true;
  return err;
}

async function ubusRaw(sid, object, method, params = {}, timeoutMs = 0) {
  const ctrl = timeoutMs ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : 0;
  try {
    return await ubusSend(sid, object, method, params, ctrl?.signal);
  } finally {
    clearTimeout(timer);
  }
}

async function ubusSend(sid, object, method, params, signal) {
  const res = await fetch(UBUS_URL, {
    signal,
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: rpcId++,
      method: 'call',
      params: [sid, object, method, params]
    })
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  if (data.error) {
    if (data.error.code === -32002) throw deniedError(data.error.message || 'Access denied');
    throw new Error(data.error.message || `RPC error ${data.error.code}`);
  }
  const result = data.result;
  if (!Array.isArray(result) || result[0] !== 0) {
    const code = Array.isArray(result) ? result[0] : -1;
    if (code === 6) throw deniedError('Access denied');
    throw new Error(`ubus status ${code}`);
  }
  return result[1] || {};
}

export async function probe() {
  if (isDemoMode()) return (await getDemo()).demoProbe();
  return ubusRaw(ZERO_SID, 'kayos', 'probe', {});
}

export async function login(password = '', username = 'root', remember = false) {
  if (isDemoMode()) {
    const res = await (await getDemo()).demoLogin(password, username);
    storeSession(res.ubus_rpc_session, username === 'user' ? 'member' : 'admin', remember);
    return res;
  }
  const res = await ubusRaw(ZERO_SID, 'session', 'login', {
    username: username || 'root',
    password,
    ...(remember ? { timeout: REMEMBER_SECONDS } : {})
  });
  if (!res.ubus_rpc_session) throw new Error('Login failed');
  storeSession(res.ubus_rpc_session, username === 'user' ? 'member' : 'admin', remember);
  return res;
}

// timeoutMs suits quick reads; leave it out for work that may take minutes
export async function call(method, params = {}, timeoutMs = 0) {
  if (isDemoMode()) return (await getDemo()).demoCall(method, params, currentRole);
  const sid = sessionId;
  try {
    return await ubusRaw(sid, 'kayos', method, params, timeoutMs);
  } catch (err) {
    if (!err.denied || sid === ZERO_SID) throw err;
  }
  // The router also answers "denied" for a moment while its services restart.
  // A denied call never ran, so trying it once more is safe.
  await new Promise(r => setTimeout(r, 2000));
  try {
    return await ubusRaw(sid, 'kayos', method, params, timeoutMs);
  } catch (err) {
    if (err.denied && sid === sessionId) {
      clearSession();
      if (onAuthExpired) onAuthExpired();
    }
    throw err;
  }
}
