const UBUS_URL = '/ubus';
const ZERO_SID = '00000000000000000000000000000000';
const SID_KEY = 'kayos_ubus_sid';
const ROLE_KEY = 'kayos_role';

let rpcId = 1;
let sessionId = sessionStorage.getItem(SID_KEY) || ZERO_SID;
let currentRole = sessionStorage.getItem(ROLE_KEY) || 'admin';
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
  sessionStorage.setItem(ROLE_KEY, currentRole);
}

export function clearSession() {
  sessionId = ZERO_SID;
  currentRole = 'admin';
  sessionStorage.removeItem(SID_KEY);
  sessionStorage.removeItem(ROLE_KEY);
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
    if (data.error.code === -32002 && sid !== ZERO_SID) {
      clearSession();
      if (onAuthExpired) onAuthExpired();
    }
    throw new Error(data.error.message || `RPC error ${data.error.code}`);
  }
  const result = data.result;
  if (!Array.isArray(result) || result[0] !== 0) {
    const code = Array.isArray(result) ? result[0] : -1;
    if (code === 6 && sid !== ZERO_SID) {
      clearSession();
      if (onAuthExpired) onAuthExpired();
    }
    throw new Error(`ubus status ${code}`);
  }
  return result[1] || {};
}

export async function probe() {
  if (isDemoMode()) return (await getDemo()).demoProbe();
  return ubusRaw(ZERO_SID, 'kayos', 'probe', {});
}

export async function login(password = '', username = 'root') {
  if (isDemoMode()) {
    const res = await (await getDemo()).demoLogin(password, username);
    sessionId = res.ubus_rpc_session;
    sessionStorage.setItem(SID_KEY, sessionId);
    setRole(username === 'user' ? 'member' : 'admin');
    return res;
  }
  const res = await ubusRaw(ZERO_SID, 'session', 'login', {
    username: username || 'root',
    password
  });
  if (!res.ubus_rpc_session) throw new Error('Login failed');
  sessionId = res.ubus_rpc_session;
  sessionStorage.setItem(SID_KEY, sessionId);
  setRole(username === 'user' ? 'member' : 'admin');
  return res;
}

// timeoutMs suits quick reads; leave it out for work that may take minutes
export async function call(method, params = {}, timeoutMs = 0) {
  if (isDemoMode()) return (await getDemo()).demoCall(method, params, currentRole);
  return ubusRaw(sessionId, 'kayos', method, params, timeoutMs);
}
