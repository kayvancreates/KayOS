import { STRINGS, AVAILABLE_LOCALES, loadLocalePack } from './i18n.js';
import * as api from './api.js';
import { renderQrSvg, wifiQrString } from './qr.js';
import {
  DEFAULT_LAYOUT,
  DEFAULT_MEMBER_LAYOUT,
  ALL_TILES,
  ALL_WIDGETS,
  MEMBER_WIDGETS,
  normalizeLayout,
  normalizeMemberLayout,
  getClockParts,
  wmoInfo,
  fetchWeather,
  searchWeatherCity,
  fetchRates
} from './widgets.js';

const DONATE_URL = '';
const CREATOR_URL = 'https://github.com/Kayvancreates';
const BUG_EMAIL = 'kayvancreates@gmail.com';
const BYPASS_PRESETS = [
  { label: 'Chocolate4U (Iran IPs)', url: 'https://raw.githubusercontent.com/Chocolate4U/Iran-clash-rules/release/ircidr.txt' },
  { label: 'bootmortis (Iran Domains)', url: 'https://github.com/bootmortis/iran-hosted-domains/releases/latest/download/clash_rules_other.txt' },
  { label: 'ipverse (Iran IPs)', url: 'https://raw.githubusercontent.com/ipverse/rir-ip/master/country/ir/ipv4-aggregated.txt' }
];

const appEl = document.getElementById('app');
const toastRoot = document.getElementById('toast-root');
const tipEl = document.getElementById('kayos-tooltip');
let activeTipBtn = null;

const LED_SWATCHES = ['#ffffff', '#007aff', '#34c759', '#af52de', '#ff9500', '#ff3b30'];
const ACCENT_SWATCHES = [
  { id: 'blue', color: '#007AFF', key: 'accentBlue' },
  { id: 'purple', color: '#AF52DE', key: 'accentPurple' },
  { id: 'green', color: '#34C759', key: 'accentGreen' },
  { id: 'orange', color: '#FF9500', key: 'accentOrange' },
  { id: 'rose', color: '#FF2D55', key: 'accentRose' }
];
const DNS_PROFILES = [
  { id: 'auto', key: 'dnsAuto' },
  { id: 'cloudflare', key: 'dnsCloudflare' },
  { id: 'google', key: 'dnsGoogle' },
  { id: 'quad9', key: 'dnsQuad9' },
  { id: 'shecan', key: 'dnsShecan' },
  { id: 'electro', key: 'dnsElectro' },
  { id: '403', key: 'dns403' },
  { id: 'radar', key: 'dnsRadar' },
  { id: 'custom', key: 'dnsCustom' }
];
const BYPASS_CATEGORIES = [
  { id: 'banking', key: 'bypassCatBanking' },
  { id: 'streaming', key: 'bypassCatStreaming' },
  { id: 'gaming', key: 'bypassCatGaming' }
];
const WEEK_DAYS = [
  { id: 0, key: 'daySun' },
  { id: 1, key: 'dayMon' },
  { id: 2, key: 'dayTue' },
  { id: 3, key: 'dayWed' },
  { id: 4, key: 'dayThu' },
  { id: 5, key: 'dayFri' },
  { id: 6, key: 'daySat' }
];

const state = {
  lang: localStorage.getItem('kayos_lang') || 'fa',
  theme: localStorage.getItem('kayos_theme') || 'dark',
  accent: localStorage.getItem('kayos_accent') || 'blue',
  tab: 'home',
  vpnEngineTab: 'openvpn',
  authed: false,
  role: api.getRole(),
  loginRole: 'admin',
  memberCfg: { enabled: false, allow_vpn: true, allow_wifi_qr: false, has_password: false },
  memberVpnProfiles: [],
  memberLayout: (() => {
    try { return normalizeMemberLayout(JSON.parse(localStorage.getItem('kayos_member_layout') || 'null'), true, true); }
    catch { return normalizeMemberLayout(DEFAULT_MEMBER_LAYOUT, true, true); }
  })(),
  probe: null,
  overview: null,
  uplink: null,
  uplinkViewMode: null,
  scanResults: [],
  scanning: false,
  selectedWifi: { ssid: '', band: '2g', encryption: 'psk2', password: '' },
  vpn: { status: {}, profiles: [] },
  wg: { installed: false, profiles: [] },
  sb: { installed: false, profiles: [], logs: [] },
  sbPings: {},
  bypass: null,
  dns: { profile: 'auto', servers: [], vpn_override: false },
  schedules: { devices: {}, led_night: { enabled: false, start: '23:00', end: '07:00' } },
  schedModal: null,
  watchdog: { enabled: false, auto_failover: true, fails: 0, last_ok: 0, logs: [] },
  updateInfo: null,
  led: { mode: 'auto', color: '#007aff', brightness: 80, has_rgb: true },
  netInfo: null,
  netChecking: false,
  wifi: null,
  devices: [],
  wan: null,
  speeds: { downMbps: 0, upMbps: 0, lastRx: 0, lastTx: 0, lastTs: 0, history: [] },
  draftOvpn: { name: '', content: '', fileName: '', username: '', password: '' },
  draftWg: { name: '', content: '', fileName: '' },
  editAuthModal: null,
  renameModal: null,
  timerModal: null,
  qrModal: null,
  bugModal: { open: false, title: '', desc: '', file: null, previewUrl: '' },
  donateModal: false,
  wizard: { open: false, step: 1 },
  layout: (() => {
    try { return normalizeLayout(JSON.parse(localStorage.getItem('kayos_layout') || 'null')); }
    catch { return normalizeLayout(DEFAULT_LAYOUT); }
  })(),
  layoutLoaded: false,
  editHome: false,
  widgetGalleryOpen: false,
  weatherEditOpen: false,
  weatherSearchQuery: '',
  weatherSearchResults: [],
  weatherData: null,
  weatherLoading: false,
  ratesData: null,
  ratesLoading: false,
  pendingSwitches: 0,
  busy: false
};

function t(key) {
  return (STRINGS[state.lang] && STRINGS[state.lang][key]) || STRINGS.en[key] || key;
}

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function toast(msg, kind = 'ok') {
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.textContent = msg;
  toastRoot.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

function applyThemeAndLang() {
  const loc = AVAILABLE_LOCALES.find(l => l.code === state.lang);
  document.documentElement.lang = state.lang;
  document.documentElement.dir = (loc && loc.dir) ? loc.dir : (state.lang === 'fa' ? 'rtl' : 'ltr');
  document.documentElement.setAttribute('data-theme', state.theme);
  document.documentElement.setAttribute('data-accent', state.accent || 'blue');
  const bgCol = state.theme === 'light' ? '#e7ebf2' : '#0b0f18';
  document.documentElement.style.backgroundColor = bgCol;
  const metaTc = document.getElementById('meta-theme-color');
  if (metaTc) metaTc.setAttribute('content', bgCol);
  localStorage.setItem('kayos_lang', state.lang);
  localStorage.setItem('kayos_theme', state.theme);
  localStorage.setItem('kayos_accent', state.accent || 'blue');
}

function fmtBytes(n) {
  const num = Number(n || 0);
  if (num < 1024) return `${num} B`;
  if (num < 1048576) return `${(num / 1024).toFixed(1)} KB`;
  if (num < 1073741824) return `${(num / 1048576).toFixed(1)} MB`;
  return `${(num / 1073741824).toFixed(2)} GB`;
}

function fmtUptime(sec) {
  const s = Math.max(0, Number(sec || 0));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

function iconSvg(name) {
  const m = {
    home: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/></svg>',
    globe: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>',
    wifi: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M5 12.55a11 11 0 0 1 14.08 0M1.42 9a16 16 0 0 1 21.16 0M8.53 16.11a6 6 0 0 1 6.95 0M12 20h.01"/></svg>',
    shield: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
    guest: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/></svg>',
    lock: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
    upload: '<svg width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>',
    device: '<svg width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M2 20h20"/></svg>',
    sliders: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg>',
    qr: '<svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="3" height="3" rx="0.6" fill="currentColor" stroke="none"/><rect x="18.5" y="14" width="2.5" height="2.5" rx="0.5" fill="currentColor" stroke="none"/><rect x="14" y="18.5" width="2.5" height="2.5" rx="0.5" fill="currentColor" stroke="none"/><rect x="18.5" y="18.5" width="2.5" height="2.5" rx="0.5" fill="currentColor" stroke="none"/></svg>',
    sun: '<svg width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>',
    moon: '<svg width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>'
  };
  return m[name] || '';
}

function renderSwitch(on, action, extraClass = 'on') {
  return `<button type="button" class="ios-switch ${on ? extraClass : ''}" data-action="${action}" data-on-class="${extraClass}" aria-pressed="${on}"><span class="knob"></span></button>`;
}

function infoTip(key) {
  return `<button type="button" class="info-btn" aria-label="Info" data-tip-key="${esc(key)}">i</button>`;
}

function showTooltip(btn) {
  if (!btn || !tipEl) return;
  const key = btn.dataset.tipKey;
  if (!key) return;
  if (activeTipBtn && activeTipBtn !== btn) activeTipBtn.classList.remove('active');
  activeTipBtn = btn;
  btn.classList.add('active');

  tipEl.textContent = t(key);
  tipEl.dir = state.lang === 'fa' ? 'rtl' : 'ltr';
  tipEl.setAttribute('aria-hidden', 'false');
  tipEl.classList.add('visible');

  const rect = btn.getBoundingClientRect();
  const tw = tipEl.offsetWidth;
  const th = tipEl.offsetHeight;
  const pad = 12;

  let top = rect.top - th - 10;
  if (top < pad) top = rect.bottom + 10;
  let left = rect.left + (rect.width / 2) - (tw / 2);
  if (left < pad) left = pad;
  if (left + tw > window.innerWidth - pad) left = Math.max(pad, window.innerWidth - tw - pad);

  tipEl.style.top = `${Math.round(top)}px`;
  tipEl.style.left = `${Math.round(left)}px`;
}

function hideTooltip() {
  if (activeTipBtn) {
    activeTipBtn.classList.remove('active');
    activeTipBtn = null;
  }
  if (tipEl) {
    tipEl.classList.remove('visible');
    tipEl.setAttribute('aria-hidden', 'true');
  }
}

function buildDiagnosticsText() {
  const sys = state.overview?.system || state.probe || {};
  const up = state.overview?.uplink || {};
  const vpn = state.overview?.vpn || {};
  return [
    `--- KayOS Diagnostics ---`,
    `KayOS: v${sys.version || '1.2.1'}`,
    `OpenWrt: ${sys.release || '?'} (${sys.kernel || '?'})`,
    `Model: ${sys.model || '?'}`,
    `Uplink: ${up.mode || 'wired'} | Active VPN: ${vpn.engine || 'none'}`,
    `UI: lang=${state.lang}, theme=${state.theme}, screen=${window.innerWidth}x${window.innerHeight}`
  ].join('\n');
}

function btnHint(key, level = 'ok') {
  return `<div class="btn-hint"><span class="btn-hint-dot ${level}"></span><span>${esc(t(key))}</span></div>`;
}

async function withBtnLoading(btn, fn) {
  if (!btn || btn.classList.contains('is-loading')) return await fn();
  btn.classList.add('is-loading');
  const wasDisabled = btn.disabled;
  btn.disabled = true;
  const minDelay = new Promise(r => setTimeout(r, 260));
  try {
    const res = await fn();
    await minDelay;
    return res;
  } catch (err) {
    await new Promise(r => setTimeout(r, 180));
    throw err;
  } finally {
    btn.classList.remove('is-loading');
    btn.disabled = wasDisabled;
  }
}

async function runSwitchToggle(el, asyncWork) {
  if (el.classList.contains('is-pending')) return;
  const onClass = el.dataset.onClass || 'on';
  const wasOn = el.getAttribute('aria-pressed') === 'true';
  const wantOn = !wasOn;
  const tileIcon = el.closest('.tile')?.querySelector('.tile-icon-btn[data-icon-on]');
  const iconOnClass = tileIcon?.dataset.iconOn;

  // 1. Immediate native iOS slide animation on the live DOM node
  el.classList.toggle(onClass, wantOn);
  el.setAttribute('aria-pressed', String(wantOn));
  el.classList.add('is-pending');
  if (tileIcon && iconOnClass) tileIcon.classList.toggle(iconOnClass, wantOn);

  state.pendingSwitches++;
  const minAnim = new Promise(r => setTimeout(r, 280));
  let outcome = { ok: true };
  try {
    const res = await asyncWork(wantOn);
    if (res && typeof res === 'object') outcome = res;
  } catch (err) {
    outcome = { ok: false, errorMsg: err?.message || t('actionFailed') };
  }
  await minAnim;

  if (!outcome.ok) {
    // 2. Smooth animated rollback back to previous state
    el.classList.remove('is-pending');
    el.classList.toggle(onClass, wasOn);
    el.setAttribute('aria-pressed', String(wasOn));
    el.classList.add('is-rollback');
    if (tileIcon && iconOnClass) tileIcon.classList.toggle(iconOnClass, wasOn);
    toast(outcome.errorMsg || t('actionFailed'), 'err');
    await new Promise(r => setTimeout(r, 360));
    el.classList.remove('is-rollback');
  } else {
    el.classList.remove('is-pending');
  }

  state.pendingSwitches = Math.max(0, state.pendingSwitches - 1);
  await refreshData(true);
}

function getActiveLayout() {
  if (state.role === 'member') {
    const m = state.overview?.member || { allow_vpn: true, allow_wifi_qr: false };
    state.memberLayout = normalizeMemberLayout(state.memberLayout, !!m.allow_vpn, !!m.allow_wifi_qr);
    return state.memberLayout;
  }
  return state.layout;
}

async function saveLayout() {
  if (state.role === 'member') {
    const m = state.overview?.member || { allow_vpn: true, allow_wifi_qr: false };
    state.memberLayout = normalizeMemberLayout(state.memberLayout, !!m.allow_vpn, !!m.allow_wifi_qr);
    try { localStorage.setItem('kayos_member_layout', JSON.stringify(state.memberLayout)); } catch {}
    return;
  }
  state.layout = normalizeLayout(state.layout);
  state.layout.accent = state.accent || 'blue';
  try { localStorage.setItem('kayos_layout', JSON.stringify(state.layout)); } catch {}
  try {
    await api.call('uiLayoutSave', { layout: JSON.stringify(state.layout) });
  } catch {}
}

async function syncLayoutFromRouter() {
  if (state.role === 'member' || state.layoutLoaded) return;
  state.layoutLoaded = true;
  try {
    const res = await api.call('uiLayoutGet');
    if (res && res.layout) {
      if (res.layout.accent && ACCENT_SWATCHES.some(a => a.id === res.layout.accent)) {
        state.accent = res.layout.accent;
      }
      state.layout = normalizeLayout(res.layout);
      state.layout.accent = state.accent;
      try { localStorage.setItem('kayos_layout', JSON.stringify(state.layout)); } catch {}
    }
  } catch {}
}

async function loadExternalWidgets(force = false) {
  const lay = getActiveLayout();
  const widgets = lay?.widgets || [];
  let changed = false;
  if (widgets.includes('weather') && !state.weatherLoading) {
    state.weatherLoading = true;
    try {
      const w = await fetchWeather(lay.weather, force);
      state.weatherData = w;
      changed = true;
    } finally {
      state.weatherLoading = false;
    }
  }
  if (widgets.includes('rates') && !state.ratesLoading) {
    state.ratesLoading = true;
    try {
      const r = await fetchRates(force);
      state.ratesData = r;
      changed = true;
    } finally {
      state.ratesLoading = false;
    }
  }
  if (changed && state.tab === 'home' && state.pendingSwitches === 0 && !state.editHome && !state.weatherEditOpen) {
    render();
  }
}

async function refreshData(full = false) {
  if (!state.authed) return;
  if (!full && state.pendingSwitches > 0) return;
  try {
    if (state.role === 'member') {
      const ov = await api.call('memberOverview');
      const now = Date.now();
      const rx = (ov.vpn && ov.vpn.connected) ? (ov.vpn.rx_bytes || 0) : (ov.wan?.rx_bytes || 0);
      const tx = (ov.vpn && ov.vpn.connected) ? (ov.vpn.tx_bytes || 0) : (ov.wan?.tx_bytes || 0);
      if (state.speeds.lastTs > 0 && now > state.speeds.lastTs) {
        const dt = (now - state.speeds.lastTs) / 1000;
        const dRx = Math.max(0, rx - state.speeds.lastRx);
        const dTx = Math.max(0, tx - state.speeds.lastTx);
        state.speeds.downMbps = ((dRx * 8) / (dt * 1e6));
        state.speeds.upMbps = ((dTx * 8) / (dt * 1e6));
      }
      state.speeds.lastRx = rx;
      state.speeds.lastTx = tx;
      state.speeds.lastTs = now;
      state.speeds.history.push({ d: state.speeds.downMbps, u: state.speeds.upMbps });
      if (state.speeds.history.length > 24) state.speeds.history.shift();
      state.overview = ov;
      if (ov.member?.allow_vpn) {
        const vp = await api.call('memberVpnList');
        state.memberVpnProfiles = vp.profiles || [];
      } else {
        state.memberVpnProfiles = [];
      }
      render();
      loadExternalWidgets(false);
      return;
    }

    await syncLayoutFromRouter();
    const ov = await api.call('overview');
    const now = Date.now();
    const rx = (ov.vpn && ov.vpn.connected) ? (ov.vpn.rx_bytes || 0) : (ov.wan?.rx_bytes || 0);
    const tx = (ov.vpn && ov.vpn.connected) ? (ov.vpn.tx_bytes || 0) : (ov.wan?.tx_bytes || 0);
    if (state.speeds.lastTs > 0 && now > state.speeds.lastTs) {
      const dt = (now - state.speeds.lastTs) / 1000;
      const dRx = Math.max(0, rx - state.speeds.lastRx);
      const dTx = Math.max(0, tx - state.speeds.lastTx);
      state.speeds.downMbps = ((dRx * 8) / (dt * 1e6));
      state.speeds.upMbps = ((dTx * 8) / (dt * 1e6));
    }
    state.speeds.lastRx = rx;
    state.speeds.lastTx = tx;
    state.speeds.lastTs = now;
    state.speeds.history.push({ d: state.speeds.downMbps, u: state.speeds.upMbps });
    if (state.speeds.history.length > 24) state.speeds.history.shift();
    state.overview = ov;
    if (ov.led) state.led = ov.led;

    const activeWidgets = state.layout?.widgets || [];
    if (full || state.tab === 'vpn' || (state.tab === 'home' && activeWidgets.includes('vpn_switcher'))) {
      state.vpn = await api.call('vpnList');
      state.wg = await api.call('wgList');
      state.sb = await api.call('sbList');
      state.bypass = await api.call('bypassGet');
      const wd = await api.call('watchdogGet').catch(() => null);
      if (wd && wd.watchdog) state.watchdog = wd.watchdog;
    }
    if (full || state.tab === 'uplink') {
      state.uplink = await api.call('uplinkGet');
      if (!state.uplinkViewMode) state.uplinkViewMode = state.uplink.mode || 'wired';
      if (!state.selectedWifi.ssid && state.uplink.wwan?.ssid) {
        state.selectedWifi.ssid = state.uplink.wwan.ssid;
        state.selectedWifi.band = state.uplink.wwan.band || '2g';
        state.selectedWifi.encryption = state.uplink.wwan.encryption || 'psk2';
      }
      state.wan = await api.call('wanGet');
      const dn = await api.call('dnsGet').catch(() => null);
      if (dn && dn.dns) state.dns = dn.dns;
    }
    if (full || state.tab === 'wifi' || state.tab === 'home') {
      state.wifi = await api.call('wifiGet');
    }
    if (full || state.tab === 'devices' || (state.tab === 'home' && (activeWidgets.includes('devices') || activeWidgets.includes('led')))) {
      if (full || state.tab === 'devices' || activeWidgets.includes('devices')) {
        const d = await api.call('devicesList');
        state.devices = d.devices || [];
      }
      const sc = await api.call('schedulesGet').catch(() => null);
      if (sc && sc.schedules) state.schedules = sc.schedules;
    }
    if (full || state.tab === 'system' || state.wizard.open) {
      state.wan = await api.call('wanGet');
      const mc = await api.call('memberConfigGet').catch(() => null);
      if (mc && mc.member) state.memberCfg = mc.member;
    }
    render();
    if (state.tab === 'home') loadExternalWidgets(false);
  } catch (err) {
    console.error('refresh error:', err);
  }
}

/* ---------------- RENDERERS ---------------- */
function renderLogin() {
  const hw = state.probe ? `${state.probe.model} • OpenWrt ${state.probe.release}` : 'OpenWrt';
  const hasMember = !!state.probe?.member_enabled;
  const isMemberSel = hasMember && state.loginRole === 'member';
  return `
  <div class="login-wrap">
    <form id="login-form" class="glass login-card">
      <div class="topbar">
        <div class="brand-wrap">
          <div class="brand-icon">${iconSvg('wifi')}</div>
          <div>
            <div class="brand-title">${t('brand')}</div>
            <div class="brand-sub">${esc(hw)}</div>
          </div>
        </div>
        <div class="row-gap">
          <div class="pill-group">
            <button type="button" class="pill-btn ${state.lang === 'fa' ? 'active' : ''}" data-lang="fa">فارسی</button>
            <button type="button" class="pill-btn ${state.lang === 'en' ? 'active' : ''}" data-lang="en">EN</button>
          </div>
          <button type="button" class="icon-circle-btn" data-action="toggle-theme" title="${esc(t('switchThemeTip'))}">${iconSvg(state.theme === 'dark' ? 'sun' : 'moon')}</button>
        </div>
      </div>

      ${hasMember ? `
      <div class="pill-group" style="width:100%;justify-content:center;">
        <button type="button" class="pill-btn ${!isMemberSel ? 'active' : ''}" style="flex:1;" data-login-role="admin">🛡️ ${t('roleAdmin')}</button>
        <button type="button" class="pill-btn ${isMemberSel ? 'active' : ''}" style="flex:1;" data-login-role="member">👤 ${t('roleMember')}</button>
      </div>` : ''}

      <div>
        <div class="card-title">${t('loginTitle')}</div>
        <div class="card-sub">${isMemberSel ? t('loginMemberSub') : t('loginSub')}</div>
      </div>

      <div class="field">
        <input id="login-pass" class="input" type="password" autocomplete="current-password" placeholder="${isMemberSel ? t('memberPassPh') : t('passwordPlaceholder')}" autofocus />
      </div>

      <button type="submit" class="btn btn-primary" style="width:100%;padding:11px;">${t('loginBtn')}</button>
    </form>
  </div>`;
}

function countryFlag(code) {
  if (!code || code.length !== 2) return '🌐';
  return String.fromCodePoint(...code.toUpperCase().split('').map(c => 127397 + c.charCodeAt(0)));
}

function renderSparkline() {
  const hist = state.speeds.history;
  const pts = hist.length >= 2 ? hist : [{ d: 0, u: 0 }, { d: 0, u: 0 }];
  const maxVal = Math.max(1, ...pts.map(p => Math.max(p.d, p.u)));
  const w = 400, h = 48;
  const step = w / Math.max(1, pts.length - 1);
  const dLine = pts.map((p, i) => `${(i * step).toFixed(1)},${(h - (p.d / maxVal) * (h - 6) - 3).toFixed(1)}`).join(' ');
  const uLine = pts.map((p, i) => `${(i * step).toFixed(1)},${(h - (p.u / maxVal) * (h - 6) - 3).toFixed(1)}`).join(' ');
  const dArea = `0,${h} ${dLine} ${w},${h}`;
  return `
  <div class="spark-wrap">
    <div class="row-gap" style="justify-content:space-between;margin-bottom:4px;font-size:11.5px;">
      <span class="muted">${t('sparkLabel')}</span>
      <span class="muted mono">Peak: ${maxVal.toFixed(1)} Mbps</span>
    </div>
    <svg class="spark-svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">
      <defs>
        <linearGradient id="spFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#007AFF" stop-opacity="0.34"/>
          <stop offset="100%" stop-color="#007AFF" stop-opacity="0.0"/>
        </linearGradient>
      </defs>
      <polygon points="${dArea}" fill="url(#spFill)"/>
      <polyline points="${dLine}" fill="none" stroke="#007AFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
      <polyline points="${uLine}" fill="none" stroke="#34C759" stroke-width="1.6" stroke-dasharray="4 3" stroke-linecap="round"/>
    </svg>
  </div>`;
}

function fmtNum(n) {
  if (n === null || n === undefined || !Number.isFinite(Number(n))) return '—';
  return Number(n).toLocaleString('en-US');
}

function fmtChangePill(pct) {
  if (pct === null || pct === undefined || !Number.isFinite(Number(pct))) return '';
  const v = Number(pct);
  const cls = v >= 0 ? 'badge-green' : 'badge-red';
  const sign = v > 0 ? '+' : '';
  return `<span class="badge ${cls}" style="padding:1px 6px;font-size:10px;direction:ltr;">${sign}${v.toFixed(1)}%</span>`;
}

function editControlsHtml(kind, id, idx, total) {
  if (!state.editHome) return '';
  return `
    <button type="button" class="edit-remove-btn" data-action="edit-remove-${kind}:${id}" title="${esc(t('removeBtn'))}">−</button>
    <div class="edit-move-bar">
      ${idx > 0 ? `<button type="button" class="edit-move-btn" data-action="edit-move-${kind}:${id}:-1" title="Move back">‹</button>` : ''}
      ${idx < total - 1 ? `<button type="button" class="edit-move-btn" data-action="edit-move-${kind}:${id}:1" title="Move forward">›</button>` : ''}
    </div>`;
}

function renderControlTile(id, idx, total, ctx) {
  const { vpn, wifi, bypass, isNight, vpnTileSub } = ctx;
  const editAttrs = state.editHome ? `draggable="true" data-drag-kind="tile" data-drag-id="${id}"` : '';
  const ctrl = editControlsHtml('tile', id, idx, total);

  if (id === 'vpn') {
    return `
    <div class="glass tile editable-item" ${editAttrs}>
      ${ctrl}
      <div class="tile-top">
        <button type="button" class="tile-icon tile-icon-btn ${vpn.enabled ? 'on-blue' : ''}" data-tile-nav="vpn" data-icon-on="on-blue" title="${esc(t('openSectionTip'))}">${iconSvg('shield')}</button>
        ${renderSwitch(!!vpn.enabled, 'toggle-vpn-quick', 'on-blue')}
      </div>
      <div>
        <div class="tile-title">${t('tileVpn')} ${infoTip('tipOvpn')}</div>
        <div class="tile-sub">${esc(vpnTileSub)}</div>
      </div>
    </div>`;
  }
  if (id === 'wifi') {
    return `
    <div class="glass tile editable-item" ${editAttrs}>
      ${ctrl}
      <div class="tile-top">
        <button type="button" class="tile-icon tile-icon-btn ${wifi.enabled ? 'on-green' : ''}" data-tile-nav="wifi" data-icon-on="on-green" title="${esc(t('openSectionTip'))}">${iconSvg('wifi')}</button>
        ${renderSwitch(!!wifi.enabled, 'toggle-wifi-quick', 'on')}
      </div>
      <div>
        <div class="tile-title">${t('tileWifi')}</div>
        <div class="tile-sub">${wifi.enabled ? esc(wifi.ssid) : t('off')}</div>
      </div>
    </div>`;
  }
  if (id === 'guest') {
    return `
    <div class="glass tile editable-item" ${editAttrs}>
      ${ctrl}
      <div class="tile-top">
        <button type="button" class="tile-icon tile-icon-btn ${wifi.guest_enabled ? 'on-orange' : ''}" data-tile-nav="wifi" data-icon-on="on-orange" title="${esc(t('openSectionTip'))}">${iconSvg('guest')}</button>
        ${renderSwitch(!!wifi.guest_enabled, 'toggle-guest-quick', 'on-orange')}
      </div>
      <div>
        <div class="tile-title">${t('tileGuest')} ${infoTip('tipGuestWifi')}</div>
        <div class="tile-sub">${wifi.guest_enabled ? esc(wifi.guest_ssid) : t('off')}</div>
      </div>
    </div>`;
  }
  if (id === 'bypass') {
    return `
    <div class="glass tile editable-item" ${editAttrs}>
      ${ctrl}
      <div class="tile-top">
        <button type="button" class="tile-icon tile-icon-btn ${bypass.enabled ? 'on-green' : ''}" data-tile-nav="vpn" data-icon-on="on-green" title="${esc(t('openSectionTip'))}">${iconSvg('globe')}</button>
        ${renderSwitch(!!bypass.enabled, 'toggle-bypass-quick', 'on')}
      </div>
      <div>
        <div class="tile-title">${t('tileBypass')} ${infoTip('tipBypass')}</div>
        <div class="tile-sub">${bypass.enabled ? `${bypass.git_count || 0} ${t('bypassRulesCount')}` : t('off')}</div>
      </div>
    </div>`;
  }
  if (id === 'night') {
    return `
    <div class="glass tile editable-item" ${editAttrs}>
      ${ctrl}
      <div class="tile-top">
        <button type="button" class="tile-icon tile-icon-btn ${isNight ? 'on-purple' : ''}" data-tile-nav="led" data-icon-on="on-purple" title="${esc(t('openSectionTip'))}">${iconSvg('lock')}</button>
        ${renderSwitch(isNight, 'toggle-night-quick', 'on-blue')}
      </div>
      <div>
        <div class="tile-title">${t('tileNight')} ${infoTip('tipLed')}</div>
        <div class="tile-sub">${isNight ? t('tileNightOn') : t('tileNightOff')}</div>
      </div>
    </div>`;
  }
  if (id === 'killswitch') {
    return `
    <div class="glass tile editable-item" ${editAttrs}>
      ${ctrl}
      <div class="tile-top">
        <button type="button" class="tile-icon tile-icon-btn ${vpn.kill_switch ? 'on-red' : ''}" data-tile-nav="vpn" data-icon-on="on-red" title="${esc(t('openSectionTip'))}">${iconSvg('lock')}</button>
        ${renderSwitch(!!vpn.kill_switch, 'toggle-killswitch', 'on-red')}
      </div>
      <div>
        <div class="tile-title">${t('tileKillSwitch')} ${infoTip('tipKillSwitch')}</div>
        <div class="tile-sub">${vpn.kill_switch ? t('on') : t('off')}</div>
      </div>
    </div>`;
  }
  if (id === 'reboot') {
    return `
    <div class="glass tile editable-item" ${editAttrs}>
      ${ctrl}
      <div class="tile-top">
        <button type="button" class="tile-icon tile-icon-btn on-red" data-action="reboot" title="${esc(t('rebootBtn'))}">↻</button>
        <button type="button" class="btn btn-danger" style="padding:5px 11px;font-size:12px;" data-action="reboot">${t('rebootBtn')}</button>
      </div>
      <div>
        <div class="tile-title">${t('tileReboot')}</div>
        <div class="tile-sub">${t('tileRebootSub')}</div>
      </div>
    </div>`;
  }
  return '';
}

function renderHomeWidget(id, idx, total, ctx) {
  const { sys, vpn, led, memUsed, memPct, stUsed, stPct, ni } = ctx;
  const editAttrs = state.editHome ? `draggable="true" data-drag-kind="widget" data-drag-id="${id}"` : '';
  const ctrl = editControlsHtml('widget', id, idx, total);

  if (id === 'clock') {
    const ck = getClockParts(state.lang);
    return `
    <section class="glass widget-card editable-item" ${editAttrs}>
      ${ctrl}
      <div class="card-head">
        <div class="card-title">${t(ck.greetingKey)}</div>
        <span class="badge badge-muted">${esc(ck.weekday)}</span>
      </div>
      <div class="clock-time">
        <span id="kayos-live-clock">${esc(ck.time)}</span><span id="kayos-live-sec" class="clock-sec">:${esc(ck.seconds)}</span>
      </div>
      <div class="row-gap" style="justify-content:space-between;">
        <span style="font-size:13px;font-weight:600;">${esc(ck.dateStr)}</span>
        <span class="badge badge-muted" dir="${state.lang === 'fa' ? 'ltr' : 'rtl'}">${esc(ck.altDateStr)}</span>
      </div>
    </section>`;
  }

  if (id === 'weather') {
    const w = state.weatherData;
    const wCfg = getActiveLayout().weather || DEFAULT_LAYOUT.weather;
    const info = w && w.ok ? wmoInfo(w.code, state.lang) : null;
    return `
    <section class="glass widget-card editable-item" ${editAttrs}>
      ${ctrl}
      <div class="card-head">
        <div>
          <div class="card-title">🌤 ${t('wWeather')} • ${esc(wCfg.city)}</div>
          <div class="card-sub">${info ? esc(info.label) : (state.weatherLoading ? '...' : t('weatherOffline'))}</div>
        </div>
        <div class="row-gap">
          <button type="button" class="btn" style="padding:4px 9px;font-size:11px;" data-action="weather-city-toggle">✎ ${t('weatherChangeCity')}</button>
          <button type="button" class="btn" style="padding:4px 9px;font-size:11px;" data-action="weather-refresh" title="Refresh">↻</button>
        </div>
      </div>
      ${state.weatherEditOpen ? `
        <form id="weather-city-form" class="row-gap">
          <input id="weather-city-input" class="input" style="flex:1;padding:7px 10px;font-size:12px;" placeholder="${esc(t('weatherCityPh'))}" value="${esc(state.weatherSearchQuery)}" />
          <button type="submit" class="btn btn-primary" style="padding:7px 12px;font-size:12px;">🔍</button>
        </form>
        ${state.weatherSearchResults.length ? `
          <div class="weather-city-list">
            ${state.weatherSearchResults.map((c, i) => `
              <button type="button" class="weather-city-opt" data-action="weather-pick-city:${i}">
                ${esc(c.name)}${c.admin1 ? `, ${esc(c.admin1)}` : ''} • ${esc(c.country)}
              </button>`).join('')}
          </div>` : ''}
      ` : (w && w.ok ? `
        <div class="weather-main">
          <div class="weather-temp">${w.temp}°</div>
          <div class="weather-emoji">${info.icon}</div>
        </div>
        <div class="row-gap" style="justify-content:space-between;font-size:12px;">
          <span class="muted">${t('weatherFeels')}: <b class="mono">${w.feels}°</b></span>
          <span class="muted">${t('weatherHum')}: <b class="mono">${w.humidity}%</b></span>
          <span class="muted">${t('weatherWind')}: <b class="mono">${w.wind} km/h</b></span>
          ${w.stale ? `<span class="badge badge-muted">${t('ratesCached')}</span>` : ''}
        </div>` : `
        <div class="card-sub" style="padding:12px 0;">${state.weatherLoading ? '...' : t('weatherOffline')}</div>`)}
    </section>`;
  }

  if (id === 'rates') {
    const r = state.ratesData;
    return `
    <section class="glass widget-card editable-item" ${editAttrs}>
      ${ctrl}
      <div class="card-head">
        <div>
          <div class="card-title">💱 ${t('wRates')}</div>
          <div class="card-sub">${r && r.stale ? t('ratesCached') : t('ratesSourceNote')}</div>
        </div>
        <button type="button" class="btn" style="padding:4px 9px;font-size:11px;" data-action="rates-refresh" ${state.ratesLoading ? 'disabled' : ''}>↻</button>
      </div>
      ${r && r.ok ? `
        <div class="rate-grid">
          <div class="rate-box">
            <div class="rate-label"><span>${t('rateUsd')}</span>${fmtChangePill(r.usdt_change)}</div>
            <div class="rate-val">${fmtNum(r.usdt_toman)}<span class="rate-unit">${t('tomanUnit')}</span></div>
          </div>
          <div class="rate-box">
            <div class="rate-label"><span>${t('rateGold18')}</span>${fmtChangePill(r.gold_change)}</div>
            <div class="rate-val">${fmtNum(r.gold18_toman)}<span class="rate-unit">${t('tomanUnit')}</span></div>
          </div>
          <div class="rate-box">
            <div class="rate-label"><span>${t('rateBtc')}</span>${fmtChangePill(r.btc_change)}</div>
            <div class="rate-val">$${fmtNum(r.btc_usd)}</div>
          </div>
          <div class="rate-box">
            <div class="rate-label"><span>${t('rateEth')}</span>${fmtChangePill(r.eth_change)}</div>
            <div class="rate-val">$${fmtNum(r.eth_usd)}</div>
          </div>
        </div>` : `
        <div class="card-sub" style="padding:12px 0;">${state.ratesLoading ? '...' : t('ratesOffline')}</div>`}
    </section>`;
  }

  if (id === 'vpn_switcher') {
    const isMember = state.role === 'member';
    const allProfs = isMember
      ? (state.memberVpnProfiles || [])
      : [
        ...(state.vpn?.profiles || []).map(p => ({ engine: 'openvpn', tag: 'OVPN', id: p.id, name: p.name || p.id })),
        ...(state.wg?.profiles || []).map(p => ({ engine: 'wireguard', tag: 'WG', id: p.id, name: p.name || p.id })),
        ...(state.sb?.profiles || []).slice(0, 8).map(p => ({ engine: 'singbox', tag: 'V2Ray', id: p.id, name: p.name || p.id }))
      ];
    return `
    <section class="glass widget-card editable-item" ${editAttrs}>
      ${ctrl}
      <div class="card-head">
        <div>
          <div class="card-title">⚡ ${t('wVpnSwitch')}</div>
          <div class="card-sub">${vpn.connected ? `${t('wVpnActiveNow')}: ${esc(vpn.active_name || vpn.active_id)}` : t('wVpnSwitchDesc')}</div>
        </div>
        ${!isMember ? `<button type="button" class="btn" style="padding:4px 10px;font-size:11px;" data-tile-nav="vpn">+ ${t('navVpn')}</button>` : ''}
      </div>
      ${allProfs.length ? `
        <div class="vpn-chip-list">
          ${allProfs.map(p => {
            const isAct = vpn.enabled && vpn.engine === p.engine && vpn.active_id === p.id;
            return `<button type="button" class="vpn-quick-chip ${isAct ? 'active' : ''}" data-action="quick-vpn-switch:${p.engine}:${esc(p.id)}">
              <span class="vpn-eng-tag">${p.tag}</span>
              <span>${esc(p.name)}</span>
            </button>`;
          }).join('')}
        </div>` : `
        <div class="row-gap" style="justify-content:space-between;padding:8px 0;">
          <span class="card-sub">${t('wVpnEmpty')}</span>
          ${!isMember ? `<button type="button" class="btn btn-primary" style="padding:6px 12px;font-size:12px;" data-tile-nav="vpn">${t('wVpnAddBtn')}</button>` : ''}
        </div>`}
    </section>`;
  }

  if (id === 'devices') {
    const devs = (state.devices || []).slice(0, 5);
    return `
    <section class="glass widget-card widget-wide editable-item" ${editAttrs}>
      ${ctrl}
      <div class="card-head">
        <div>
          <div class="card-title">📱 ${t('wDevices')}</div>
          <div class="card-sub">${t('wDevicesDesc')}</div>
        </div>
        <button type="button" class="btn" style="padding:4px 10px;font-size:11px;" data-tile-nav="devices">${t('wDevicesAll')} ›</button>
      </div>
      ${devs.length ? `
        <div class="list">
          ${devs.map(d => `
            <div class="list-item" style="padding:9px 12px;">
              <div>
                <div style="font-weight:600;font-size:13px;">${esc(d.nickname || d.hostname || d.ip || d.mac)}</div>
                <div class="card-sub mono">${esc(d.ip || d.mac)}</div>
              </div>
              ${renderSwitch(!d.paused, `toggle-device:${esc(d.mac)}:${esc(d.nickname || '')}`, 'on')}
            </div>`).join('')}
        </div>` : `<div class="card-sub">${t('wDevicesEmpty')}</div>`}
    </section>`;
  }

  if (id === 'ping') {
    return `
    <section class="glass widget-card editable-item" ${editAttrs}>
      ${ctrl}
      <div class="card-head">
        <div class="card-title">🏁 ${t('wPing')}</div>
        <button type="button" class="btn" style="padding:4px 10px;font-size:11px;" data-action="net-check" ${state.netChecking ? 'disabled' : ''}>
          ${state.netChecking ? '...' : '⚡'}
        </button>
      </div>
      ${ni ? (ni.reachable ? `
        <div class="row-gap" style="justify-content:space-between;align-items:baseline;">
          <div class="weather-temp" style="font-size:32px;">${ni.ping_ms !== null ? `${ni.ping_ms} ms` : 'Online'}</div>
          <span class="badge badge-blue" style="font-size:13px;">${countryFlag(ni.country_code)} ${esc(ni.country || '')}</span>
        </div>
        <div class="card-sub mono">${esc(ni.ip || '')}</div>` : `
        <div class="badge badge-muted">${t('netOffline')}</div>`) : `
        <div class="row-gap" style="justify-content:space-between;">
          <span class="card-sub">${t('wPingDesc')}</span>
          <button type="button" class="btn btn-primary" style="padding:6px 12px;font-size:12px;" data-action="net-check">${t('netCheckBtn')}</button>
        </div>`}
    </section>`;
  }

  if (id === 'qr_mini') {
    const w = state.role === 'member'
      ? (state.overview?.wifi_qr || { ssid: 'KayOS-WiFi', password: '' })
      : (state.wifi?.home || { ssid: 'KayOS-WiFi', password: '' });
    const qrSvg = renderQrSvg(wifiQrString(w.ssid, w.password || '', w.encryption || 'psk2'), 92);
    return `
    <section class="glass widget-card editable-item" ${editAttrs}>
      ${ctrl}
      <div class="card-head">
        <div class="card-title">${iconSvg('qr')} ${t('wQrMini')}</div>
        <button type="button" class="btn" style="padding:4px 10px;font-size:11px;" data-action="show-qr-home">${t('wQrEnlarge')}</button>
      </div>
      <div class="qr-mini-wrap">
        <div class="qr-mini-box" data-action="show-qr-home">${qrSvg}</div>
        <div style="min-width:0;">
          <div style="font-weight:700;font-size:14px;">${esc(w.ssid || 'KayOS-WiFi')}</div>
          <div class="card-sub" style="margin-top:4px;">${t('qrFunSub')}</div>
        </div>
      </div>
    </section>`;
  }

  if (id === 'led') {
    return `
    <section id="led-card" class="glass widget-card widget-wide editable-item" ${editAttrs}>
      ${ctrl}
      <div class="card-head">
        <div>
          <div class="card-title">🎨 ${t('ledTitle')} ${infoTip('tipLed')}</div>
          <div class="card-sub">${t('ledSub')}</div>
        </div>
        <div class="pill-group">
          <button type="button" class="pill-btn ${led.mode === 'auto' ? 'active' : ''}" data-led-mode="auto">${t('ledAuto')}</button>
          <button type="button" class="pill-btn ${led.mode === 'night' ? 'active' : ''}" data-led-mode="night">${t('ledNight')}</button>
          <button type="button" class="pill-btn ${led.mode === 'custom' ? 'active' : ''}" data-led-mode="custom">${t('ledCustom')}</button>
        </div>
      </div>
      <div class="grid-2" style="align-items:center;">
        <div class="swatch-row">
          ${LED_SWATCHES.map(c => `<button type="button" class="swatch ${led.mode === 'custom' && led.color === c ? 'active' : ''}" style="background:${c};" data-led-color="${c}" aria-label="${c}"></button>`).join('')}
        </div>
        <div class="field">
          <label>${t('ledBrightness')}: <span class="mono">${led.brightness}%</span></label>
          <input id="led-bright" class="range-slider" type="range" min="0" max="100" step="5" value="${led.brightness}" />
        </div>
      </div>
      ${state.role !== 'member' ? `
      <form id="led-sched-form" style="border-top:1px solid var(--border);margin-top:10px;padding-top:10px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;">
        <label class="row-gap" style="cursor:pointer;font-size:12px;">
          <input id="led-sched-en" type="checkbox" ${state.schedules?.led_night?.enabled ? 'checked' : ''} style="accent-color:var(--blue);" />
          <span>🌙 ${t('ledSchedTitle')}</span>
        </label>
        <div class="row-gap" style="gap:6px;">
          <input id="led-sched-start" class="input mono" type="time" value="${esc(state.schedules?.led_night?.start || '23:00')}" style="width:98px;padding:5px 8px;font-size:12px;" />
          <span class="muted">→</span>
          <input id="led-sched-end" class="input mono" type="time" value="${esc(state.schedules?.led_night?.end || '07:00')}" style="width:98px;padding:5px 8px;font-size:12px;" />
          <button type="submit" class="btn" style="padding:5px 10px;font-size:12px;">${t('ledSchedSave')}</button>
        </div>
      </form>` : ''}
    </section>`;
  }

  if (id === 'health') {
    return `
    <section class="glass widget-card widget-wide editable-item" ${editAttrs}>
      ${ctrl}
      <div class="card-head">
        <div>
          <div class="card-title">${t('systemHealth')}</div>
          <div class="card-sub">${esc(sys.model || '')} • ${esc(sys.kernel || '')}</div>
        </div>
        <span class="badge badge-muted">${t('uptime')}: ${fmtUptime(sys.uptime)}</span>
      </div>
      <div class="grid-3">
        <div>
          <div class="row-gap" style="justify-content:space-between;margin-bottom:6px;font-size:12px;">
            <span class="muted">${t('ram')}</span>
            <span class="mono">${fmtBytes(memUsed)} / ${fmtBytes(sys.mem_total)} (${memPct}%)</span>
          </div>
          <div class="bar-track"><div class="bar-fill" style="width:${memPct}%"></div></div>
        </div>
        <div>
          <div class="row-gap" style="justify-content:space-between;margin-bottom:6px;font-size:12px;">
            <span class="muted">${t('storage')}</span>
            <span class="mono">${fmtBytes(stUsed)} / ${fmtBytes(sys.storage_total)} (${stPct}%)</span>
          </div>
          <div class="bar-track"><div class="bar-fill" style="width:${stPct}%"></div></div>
        </div>
        <div>
          <div class="row-gap" style="justify-content:space-between;margin-bottom:6px;font-size:12px;">
            <span class="muted">${t('openwrtVer')}</span>
            <span class="mono">${esc(sys.release || '25.12.7')}</span>
          </div>
          <div class="card-sub">KayOS v${esc(sys.version || '1.2.0')}</div>
        </div>
      </div>
    </section>`;
  }

  return '';
}

function renderMemberHome() {
  const ov = state.overview;
  if (!ov) return `<div class="glass card">${t('refresh')}...</div>`;
  const sys = ov.system || {};
  const wan = ov.wan || {};
  const vpn = ov.vpn || {};
  const m = ov.member || { allow_vpn: true, allow_wifi_qr: false };
  const ni = state.netInfo;

  const enginePretty = (e) => e === 'singbox' ? 'V2Ray' : (e === 'wireguard' ? 'WireGuard' : (e === 'openvpn' ? 'OpenVPN' : ''));
  const activeEngineName = enginePretty(vpn.engine);
  const lastEngineName = enginePretty(vpn.last_engine);
  const hasVpnProfiles = (vpn.total_profiles || 0) > 0;
  const heroHeadline = wan.up ? t('internetOnline') : t('internetOffline');
  const vpnTileSub = vpn.enabled
    ? `${vpn.active_name || vpn.active_id} • ${activeEngineName}`
    : (hasVpnProfiles ? `${vpn.last_name || vpn.last_id} • ${lastEngineName}` : t('vpnNotConfigured'));

  const lay = getActiveLayout();
  const activeWidgets = lay.widgets || [];
  const ctx = { sys, wan, vpn, wifi: {}, bypass: {}, led: {}, isNight: false, vpnTileSub, memUsed: 0, memPct: 0, stUsed: 0, stPct: 0, ni };

  return `
  <div class="${state.editHome ? 'home-editing' : ''}" style="display:flex;flex-direction:column;gap:16px;">
  <section class="glass hero" style="flex-direction:column;align-items:stretch;">
    <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:16px;">
      <div>
        <div class="row-gap" style="margin-bottom:6px;">
          <span class="badge ${wan.up ? 'badge-green' : 'badge-muted'}">${wan.up ? t('online') : t('internetOffline')}</span>
          ${vpn.connected ? `<span class="badge badge-blue">🛡️ ${t('vpnActiveBadge')} • ${esc(activeEngineName)}${vpn.tun_ip ? ` (${esc(vpn.tun_ip)})` : ''}</span>` : ''}
          ${!vpn.connected && vpn.running ? `<span class="badge badge-blue">${t('connectingBadge')} • ${esc(activeEngineName)}</span>` : ''}
        </div>
        <div style="font-size:21px;font-weight:700;letter-spacing:-0.02em;">${esc(heroHeadline)}</div>
        <div class="row-gap" style="margin-top:10px;">
          <button type="button" class="btn" data-action="net-check" ${state.netChecking ? 'disabled' : ''}>
            ${state.netChecking ? t('netChecking') : `⚡ ${t('netCheckBtn')}`}
          </button>
          ${m.allow_wifi_qr && ov.wifi_qr ? `<button type="button" class="btn" data-action="show-qr-member">${iconSvg('qr')} ${t('homeQrBtn')}</button>` : ''}
          ${ni ? (ni.reachable
            ? `<span class="badge badge-blue">${countryFlag(ni.country_code)} ${esc(ni.country || 'Online')} ${ni.ping_ms !== null ? `• ${ni.ping_ms} ms` : ''} ${ni.ip ? `• ${esc(ni.ip)}` : ''}</span>`
            : `<span class="badge badge-muted">${t('netOffline')}</span>`) : ''}
        </div>
      </div>
      <div class="hero-metrics">
        <div>
          <div class="metric-val">${state.speeds.downMbps.toFixed(1)} <span class="metric-unit">Mbps</span></div>
          <div class="metric-lbl">${t('download')}</div>
        </div>
        <div>
          <div class="metric-val">${state.speeds.upMbps.toFixed(1)} <span class="metric-unit">Mbps</span></div>
          <div class="metric-lbl">${t('upload')}</div>
        </div>
        <div>
          <div class="metric-val">${ov.devices_online || 0}</div>
          <div class="metric-lbl">${t('navDevices')}</div>
        </div>
      </div>
    </div>
    ${renderSparkline()}
  </section>

  ${state.editHome ? `
  <section class="edit-bar">
    <span style="font-size:13px;font-weight:600;">✨ ${t('editModeBanner')}</span>
    <div class="row-gap">
      <button type="button" class="btn btn-primary" data-action="open-widget-gallery">+ ${t('addWidgetBtn')}</button>
      <button type="button" class="btn" data-action="home-layout-reset">↺ ${t('resetLayout')}</button>
      <button type="button" class="btn btn-success" data-action="home-edit-done">✓ ${t('doneEditing')}</button>
    </div>
  </section>` : ''}

  ${m.allow_vpn ? `
  <section class="glass tile" style="min-height:auto;flex-direction:row;align-items:center;justify-content:space-between;">
    <div class="row-gap" style="gap:12px;">
      <div class="tile-icon ${vpn.enabled ? 'on-blue' : ''}">${iconSvg('shield')}</div>
      <div>
        <div class="tile-title">${t('tileVpn')}</div>
        <div class="tile-sub">${esc(vpnTileSub)}</div>
      </div>
    </div>
    ${renderSwitch(!!vpn.enabled, 'member-toggle-vpn', 'on-blue')}
  </section>` : ''}

  <div class="section-bar">
    <div class="section-bar-title">${t('myWidgetsTitle')}</div>
    <button type="button" class="btn ${state.editHome ? 'btn-primary' : ''}" style="padding:5px 12px;font-size:12px;" data-action="home-edit-toggle">
      ${state.editHome ? `✓ ${t('doneEditing')}` : `✎ ${t('customizeHome')}`}
    </button>
  </div>

  ${activeWidgets.length ? `
  <section class="widget-grid">
    ${activeWidgets.map((id, i) => renderHomeWidget(id, i, activeWidgets.length, ctx)).join('')}
  </section>` : ''}
  </div>`;
}

function renderHome() {
  const ov = state.overview;
  if (!ov) return `<div class="glass card">${t('refresh')}...</div>`;
  const sys = ov.system || {};
  const vpn = ov.vpn || {};
  const wifi = ov.wifi || {};
  const wan = ov.wan || {};
  const led = state.led || { mode: 'auto', color: '#007aff', brightness: 80, has_rgb: true };

  const memUsed = Math.max(0, (sys.mem_total || 0) - (sys.mem_available || 0));
  const memPct = sys.mem_total ? Math.round((memUsed / sys.mem_total) * 100) : 0;
  const stUsed = Math.max(0, (sys.storage_total || 0) - (sys.storage_free || 0));
  const stPct = sys.storage_total ? Math.round((stUsed / sys.storage_total) * 100) : 0;

  const enginePretty = (e) => e === 'singbox' ? 'V2Ray' : (e === 'wireguard' ? 'WireGuard' : (e === 'openvpn' ? 'OpenVPN' : ''));
  const activeEngineName = enginePretty(vpn.engine);
  const lastEngineName = enginePretty(vpn.last_engine);
  const hasVpnProfiles = (vpn.total_profiles || 0) > 0;
  const heroHeadline = wan.up ? t('internetOnline') : t('internetOffline');

  const bypass = ov.bypass || {};
  const uplink = ov.uplink || {};
  const uplinkTag = uplink.mode === 'wifi'
    ? `Wi-Fi: ${uplink.wwan?.ssid || 'WWAN'}`
    : 'Ethernet WAN';
  const ni = state.netInfo;

  const vpnTileSub = vpn.enabled
    ? `${vpn.active_name || vpn.active_id} • ${activeEngineName}`
    : (hasVpnProfiles ? `${vpn.last_name || vpn.last_id} • ${lastEngineName}` : t('vpnNotConfigured'));

  const isNight = led.mode === 'night';
  const ctx = { sys, wan, vpn, wifi, bypass, led, isNight, vpnTileSub, memUsed, memPct, stUsed, stPct, ni };
  const activeTiles = state.layout?.tiles || DEFAULT_LAYOUT.tiles;
  const activeWidgets = state.layout?.widgets || DEFAULT_LAYOUT.widgets;

  return `
  <div class="${state.editHome ? 'home-editing' : ''}" style="display:flex;flex-direction:column;gap:16px;">
  <section class="glass hero" style="flex-direction:column;align-items:stretch;">
    <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:16px;">
      <div>
        <div class="row-gap" style="margin-bottom:6px;">
          <span class="badge ${wan.up ? 'badge-green' : 'badge-muted'}">${esc(uplinkTag)}</span>
          ${vpn.connected ? `<span class="badge badge-blue">🛡️ ${t('vpnActiveBadge')} • ${esc(activeEngineName)}${vpn.tun_ip ? ` (${esc(vpn.tun_ip)})` : ''}</span>` : ''}
          ${!vpn.connected && vpn.running ? `<span class="badge badge-blue">${t('connectingBadge')} • ${esc(activeEngineName)}</span>` : ''}
          ${hasVpnProfiles && bypass.enabled ? `<span class="badge badge-green">${t('tileBypass')}: ${bypass.git_count || 0}</span>` : ''}
        </div>
        <div style="font-size:21px;font-weight:700;letter-spacing:-0.02em;">${esc(heroHeadline)}</div>
        <div class="row-gap" style="margin-top:10px;">
          ${!wan.up ? `<button type="button" class="btn btn-primary" data-action="goto-uplink">${t('setupInternetBtn')}</button>` : ''}
          <button type="button" class="btn" data-action="net-check" ${state.netChecking ? 'disabled' : ''}>
            ${state.netChecking ? t('netChecking') : `⚡ ${t('netCheckBtn')}`}
          </button>
          <button type="button" class="btn" data-action="show-qr-home">${iconSvg('qr')} ${t('homeQrBtn')}</button>
          ${ni ? (ni.reachable
            ? `<span class="badge badge-blue">${countryFlag(ni.country_code)} ${esc(ni.country || 'Online')} ${ni.ping_ms !== null ? `• ${ni.ping_ms} ms` : ''} ${ni.ip ? `• ${esc(ni.ip)}` : ''}</span>`
            : `<span class="badge badge-muted">${t('netOffline')}</span>`) : ''}
        </div>
      </div>
      <div class="hero-metrics">
        <div>
          <div class="metric-val">${state.speeds.downMbps.toFixed(1)} <span class="metric-unit">Mbps</span></div>
          <div class="metric-lbl">${t('download')}</div>
        </div>
        <div>
          <div class="metric-val">${state.speeds.upMbps.toFixed(1)} <span class="metric-unit">Mbps</span></div>
          <div class="metric-lbl">${t('upload')}</div>
        </div>
        <div>
          <div class="metric-val">${ov.devices_online || 0}</div>
          <div class="metric-lbl">${t('navDevices')}</div>
        </div>
      </div>
    </div>
    ${renderSparkline()}
  </section>

  ${state.editHome ? `
  <section class="edit-bar">
    <span style="font-size:13px;font-weight:600;">✨ ${t('editModeBanner')}</span>
    <div class="row-gap">
      <button type="button" class="btn btn-primary" data-action="open-widget-gallery">+ ${t('addWidgetBtn')}</button>
      <button type="button" class="btn" data-action="home-layout-reset">↺ ${t('resetLayout')}</button>
      <button type="button" class="btn btn-success" data-action="home-edit-done">✓ ${t('doneEditing')}</button>
    </div>
  </section>` : ''}

  <div class="section-bar">
    <div class="section-bar-title">${t('quickControlsTitle')}</div>
    <button type="button" class="btn ${state.editHome ? 'btn-primary' : ''}" style="padding:5px 12px;font-size:12px;" data-action="home-edit-toggle">
      ${state.editHome ? `✓ ${t('doneEditing')}` : `✎ ${t('customizeHome')}`}
    </button>
  </div>

  ${activeTiles.length ? `
  <section class="grid-4">
    ${activeTiles.map((id, i) => renderControlTile(id, i, activeTiles.length, ctx)).join('')}
  </section>` : ''}

  ${activeWidgets.length ? `
  <section class="widget-grid">
    ${activeWidgets.map((id, i) => renderHomeWidget(id, i, activeWidgets.length, ctx)).join('')}
  </section>` : ''}
  </div>`;
}

function renderUplink() {
  const up = state.uplink || { mode: 'wired', wan: {}, wwan: {} };
  const viewMode = state.uplinkViewMode || up.mode || 'wired';
  const wan = state.wan || { proto: 'dhcp' };
  const sel = state.selectedWifi;

  return `
  <section class="glass card">
    <div class="card-head">
      <div>
        <div class="card-title">${t('uplinkTitle')} ${infoTip('tipWan')}</div>
        <div class="card-sub">${t('uplinkSub')}</div>
      </div>
      <span class="badge ${(up.mode === 'wifi' ? up.wwan?.up : up.wan?.up) ? 'badge-green' : 'badge-muted'}">
        ${up.mode === 'wifi'
          ? (up.wwan?.up ? `${t('wifiUplinkConnected')} ${esc(up.wwan.ssid)} (${esc(up.wwan.ip)})` : t('wifiUplinkConnecting'))
          : (up.wan?.up ? `${t('modeWired')} • ${esc(up.wan.ip)}` : t('internetOffline'))}
      </span>
    </div>

    <div class="grid-2">
      <button type="button" class="mode-card ${viewMode === 'wired' ? 'active' : ''}" data-uplink-mode="wired">
        <div>
          <div style="font-weight:700;font-size:14px;">${t('modeWired')}</div>
          <div class="card-sub" style="margin-top:2px;">${t('modeWiredSub')}</div>
        </div>
        <span class="badge ${up.mode === 'wired' ? 'badge-blue' : 'badge-muted'}">${up.mode === 'wired' ? t('on') : ''}</span>
      </button>

      <button type="button" class="mode-card ${viewMode === 'wifi' ? 'active' : ''}" data-uplink-mode="wifi">
        <div>
          <div style="font-weight:700;font-size:14px;">${t('modeWifi')}</div>
          <div class="card-sub" style="margin-top:2px;">${t('modeWifiSub')}</div>
        </div>
        <span class="badge ${up.mode === 'wifi' ? 'badge-blue' : 'badge-muted'}">${up.mode === 'wifi' ? t('on') : ''}</span>
      </button>
    </div>
  </section>

  ${viewMode === 'wifi' ? `
    <div class="grid-2">
      <section class="glass card">
        <div class="card-head">
          <div class="card-title">${t('modeWifi')}</div>
          <button type="button" class="btn btn-primary" data-action="uplink-scan" ${state.scanning ? 'disabled' : ''}>
            ${state.scanning ? t('scanning') : t('scanBtn')}
          </button>
        </div>

        ${state.scanResults.length === 0 ? `<div class="muted" style="padding:14px 0;">${t('scanEmpty')}</div>` : `
          <div style="display:flex;flex-direction:column;gap:8px;max-height:300px;overflow-y:auto;">
            ${state.scanResults.map(n => `
              <button type="button" class="scan-row ${sel.ssid === n.ssid && sel.band === n.band ? 'selected' : ''}"
                data-action="pick-wifi" data-ssid="${esc(n.ssid)}" data-band="${esc(n.band)}" data-enc="${esc(n.encryption)}">
                <div style="min-width:0;">
                  <div style="font-weight:600;font-size:13px;">${esc(n.ssid)}</div>
                  <div class="card-sub">${n.band === '5g' ? '5 GHz' : '2.4 GHz'} • ${n.encryption === 'none' ? t('secOpen') : 'WPA2/WPA3'}</div>
                </div>
                <span class="badge badge-muted mono">${n.signal} dBm</span>
              </button>
            `).join('')}
          </div>
        `}
      </section>

      <form id="uplink-wifi-form" class="glass card">
        <div class="card-title">${t('connectWifiBtn')} ${infoTip('tipWifiUplink')}</div>
        <div class="field">
          <label>${t('wifiSsid')}</label>
          <input id="up-wifi-ssid" class="input" value="${esc(sel.ssid)}" placeholder="iPhone / Hotspot / Wi-Fi" required />
        </div>
        <div class="grid-2">
          <div class="field">
            <label>${t('bandLabel')} ${infoTip('tipBand')}</label>
            <select id="up-wifi-band" class="select">
              <option value="2g" ${sel.band === '2g' ? 'selected' : ''}>2.4 GHz</option>
              <option value="5g" ${sel.band === '5g' ? 'selected' : ''}>5 GHz</option>
            </select>
          </div>
          <div class="field">
            <label>${t('wifiSecurity')} ${infoTip('tipWifiSec')}</label>
            <select id="up-wifi-enc" class="select">
              <option value="psk2" ${sel.encryption === 'psk2' ? 'selected' : ''}>WPA2</option>
              <option value="sae-mixed" ${sel.encryption === 'sae-mixed' ? 'selected' : ''}>WPA2 / WPA3</option>
              <option value="none" ${sel.encryption === 'none' ? 'selected' : ''}>${t('secOpen')}</option>
            </select>
          </div>
        </div>
        <div class="field">
          <label>${t('password')}</label>
          <input id="up-wifi-pass" class="input" type="password" value="${esc(sel.password)}" placeholder="${t('wifiUplinkPassPh')}" />
        </div>
        <button type="submit" class="btn btn-primary">${t('connectWifiBtn')}</button>
        ${btnHint('hintWifiUplink', 'warn')}
      </form>
    </div>
  ` : `
    <form id="uplink-wired-form" class="glass card">
      <div class="card-title">${t('wanTitle')} ${infoTip('tipWan')}</div>
      <div class="field">
        <label>${t('wanProto')} ${infoTip('tipWanProto')}</label>
        <select id="up-wan-proto" class="select">
          <option value="dhcp" ${wan.proto === 'dhcp' ? 'selected' : ''}>${t('wanDhcp')}</option>
          <option value="pppoe" ${wan.proto === 'pppoe' ? 'selected' : ''}>${t('wanPppoe')}</option>
          <option value="static" ${wan.proto === 'static' ? 'selected' : ''}>${t('wanStatic')}</option>
        </select>
      </div>
      <div id="up-wan-pppoe" class="grid-2" style="display:${wan.proto === 'pppoe' ? 'grid' : 'none'};">
        <div class="field"><label>${t('username')}</label><input id="up-wan-user" class="input" value="${esc(wan.username || '')}" /></div>
        <div class="field"><label>${t('password')}</label><input id="up-wan-pass" class="input" type="password" placeholder="••••••" /></div>
      </div>
      <div id="up-wan-static" class="grid-3" style="display:${wan.proto === 'static' ? 'grid' : 'none'};">
        <div class="field"><label>IP</label><input id="up-wan-ip" class="input" value="${esc(wan.ipaddr || '')}" /></div>
        <div class="field"><label>Netmask</label><input id="up-wan-mask" class="input" value="${esc(wan.netmask || '255.255.255.0')}" /></div>
        <div class="field"><label>Gateway</label><input id="up-wan-gw" class="input" value="${esc(wan.gateway || '')}" /></div>
      </div>
      <div class="field">
        <label>${t('dnsLabel')} ${infoTip('tipDns')}</label>
        <input id="up-wan-dns" class="input mono" value="${esc(Array.isArray(wan.dns) ? wan.dns.join(' ') : (wan.dns || ''))}" placeholder="1.1.1.1 8.8.8.8" />
      </div>
      <button type="submit" class="btn btn-primary">${t('saveWan')}</button>
      ${btnHint('hintWan', 'warn')}
    </form>
  `}

  <form id="dns-profile-form" class="glass card" style="margin-top:14px;">
    <div class="card-head">
      <div>
        <div class="card-title">🌐 ${t('dnsCardTitle')}</div>
        <div class="card-sub">${t('dnsCardSub')}</div>
      </div>
      <span class="badge badge-blue mono">${esc((state.dns?.profile || 'auto').toUpperCase())}</span>
    </div>
    ${state.dns?.vpn_override ? `<div class="banner" style="padding:8px 12px;font-size:12px;"><span>🛡️ ${t('dnsVpnOverride')}</span></div>` : ''}
    <div class="field">
      <label>${t('dnsProfileLabel')}</label>
      <select id="dns-profile-select" class="select">
        ${DNS_PROFILES.map(p => `<option value="${p.id}" ${(state.dns?.profile || 'auto') === p.id ? 'selected' : ''}>${t(p.key)}</option>`).join('')}
      </select>
    </div>
    <div id="dns-custom-wrap" class="field" style="display:${state.dns?.profile === 'custom' ? 'block' : 'none'};">
      <label>DNS Servers (IPv4)</label>
      <input id="dns-custom-servers" class="input mono" value="${esc((state.dns?.servers || []).join(' '))}" placeholder="${t('dnsCustomPh')}" />
    </div>
    <div>
      <button type="submit" class="btn btn-primary">${t('dnsSaveBtn')}</button>
    </div>
  </form>`;
}

function renderVpn() {
  const st = state.vpn.status || {};
  const profiles = state.vpn.profiles || [];
  const d = state.draftOvpn;
  const wg = state.wg || { installed: false, profiles: [] };
  const dwg = state.draftWg;
  const sb = state.sb || { installed: false, profiles: [] };
  const bp = state.bypass || { enabled: false, url: BYPASS_PRESETS[0].url, git_count: 0, custom_text: '', active_in_nft: false };
  const eng = state.vpnEngineTab || 'openvpn';

  const engineSwitcher = `
  <section class="glass card" style="padding:14px 18px;">
    <div class="card-head">
      <div class="pill-group">
        <button type="button" class="pill-btn ${eng === 'openvpn' ? 'active' : ''}" data-vpn-engine="openvpn">OpenVPN</button>
        <button type="button" class="pill-btn ${eng === 'wireguard' ? 'active' : ''}" data-vpn-engine="wireguard">WireGuard</button>
        <button type="button" class="pill-btn ${eng === 'singbox' ? 'active' : ''}" data-vpn-engine="singbox">V2Ray (VMess / VLESS)</button>
      </div>
      <span class="card-sub">${t('vpnSwitchNote')}</span>
    </div>
  </section>`;

  let engineBody = '';
  if (eng === 'wireguard') {
    engineBody = `
    ${!wg.installed ? `<div class="banner"><span>${t('wgNotInstalled')}</span></div>` : ''}
    <div class="grid-2">
      <form id="wg-upload-form" class="glass card">
        <div>
          <div class="card-title">${t('wgUploadTitle')} ${infoTip('tipWireguard')}</div>
          <div class="card-sub">${t('wgUploadSub')}</div>
        </div>
        <div id="wg-dropzone" class="dropzone ${dwg.content ? 'has-file' : ''}">
          ${iconSvg('upload')}
          <div style="font-weight:600;font-size:14px;">${dwg.fileName ? `${t('dropReady')} ${esc(dwg.fileName)}` : t('wgDropHint')}</div>
          <div class="card-sub">.conf</div>
          <input id="wg-file-input" type="file" accept=".conf,text/plain" style="display:none;" />
        </div>
        <div class="field">
          <label>${t('profileName')}</label>
          <input id="wg-name" class="input" type="text" value="${esc(dwg.name)}" placeholder="WireGuard Server" required />
        </div>
        <button type="submit" class="btn btn-primary" ${!dwg.content ? 'disabled' : ''}>${t('saveProfile')}</button>
        ${btnHint('hintOvpnSave', 'ok')}
      </form>

      <div class="glass card">
        <div class="card-head">
          <div>
            <div class="card-title">${t('savedProfiles')} (WireGuard)</div>
            <div class="card-sub">RX: ${fmtBytes(wg.rx_bytes)} • TX: ${fmtBytes(wg.tx_bytes)}</div>
          </div>
          <span class="badge ${wg.connected ? 'badge-green' : (wg.enabled ? 'badge-blue' : 'badge-muted')}">${wg.connected ? t('connectedBadge') : (wg.enabled ? t('connectingBadge') : t('off'))}</span>
        </div>
        ${(wg.profiles || []).length === 0 ? `<div class="muted" style="padding:16px 0;">${t('noProfiles')}</div>` : `
          <div class="list-group">
            ${wg.profiles.map(p => {
              const act = wg.enabled && wg.active_id === p.id;
              return `<div class="list-row">
                <div>
                  <strong>${esc(p.name)}</strong>
                  <div class="card-sub mono">${esc(p.endpoint)} • ${esc(p.address)}</div>
                </div>
                <div class="row-gap">
                  ${act
                    ? `<button type="button" class="btn btn-danger" data-action="wg-disconnect">${t('disconnect')}</button>`
                    : `<button type="button" class="btn btn-primary" data-action="wg-connect" data-id="${esc(p.id)}">${t('connect')}</button>`}
                  <button type="button" class="btn btn-danger" data-action="wg-delete" data-id="${esc(p.id)}">${t('delete')}</button>
                </div>
              </div>`;
            }).join('')}
          </div>`}
      </div>
    </div>`;
  } else if (eng === 'singbox') {
    engineBody = `
    ${!sb.installed ? `<div class="banner"><span>${t('sbNotInstalled')}</span></div>` : ''}
    <div class="grid-2">
      <form id="sb-import-form" class="glass card">
        <div>
          <div class="card-title">${t('sbImportTitle')} ${infoTip('tipSingbox')}</div>
          <div class="card-sub">${t('sbImportSub')}</div>
        </div>
        <div class="field">
          <label>${t('profileName')}</label>
          <input id="sb-name" class="input" type="text" placeholder="${t('profileNamePh')}" />
        </div>
        <div class="field">
          <label>${t('sbUriLabel')}</label>
          <textarea id="sb-uri" class="textarea" placeholder="${t('sbUriPh')}" required></textarea>
        </div>
        <button type="submit" class="btn btn-primary">${t('sbImportBtn')}</button>
        ${btnHint('hintOvpnSave', 'ok')}
      </form>

      <div class="glass card">
        <div class="card-head">
          <div>
            <div class="card-title">${t('savedProfiles')} (V2Ray / Sing-box ${esc(sb.version || '')})</div>
            <div class="card-sub">RX: ${fmtBytes(sb.rx_bytes)} • TX: ${fmtBytes(sb.tx_bytes)}</div>
          </div>
          <span class="badge ${sb.connected ? 'badge-green' : (sb.running ? 'badge-blue' : 'badge-muted')}">${sb.connected ? t('connectedBadge') : (sb.running ? t('connectingBadge') : t('off'))}</span>
        </div>
        ${(sb.profiles || []).length === 0 ? `<div class="muted" style="padding:16px 0;">${t('noProfiles')}</div>` : `
          <div class="list-group">
            ${sb.profiles.map(p => {
              const act = sb.enabled && sb.active_id === p.id;
              const pm = state.sbPings[p.id];
              return `<div class="list-row">
                <div>
                  <div class="row-gap">
                    <strong>${esc(p.name)}</strong>
                    <span class="badge badge-blue">${esc(p.protocol)}</span>
                    ${pm !== undefined ? `<span class="badge ${pm !== null ? 'badge-green' : 'badge-red'} mono">${pm !== null ? `${pm} ms` : 'Timeout'}</span>` : ''}
                  </div>
                  <div class="card-sub mono">${esc(p.server)}:${esc(p.port)}</div>
                </div>
                <div class="row-gap">
                  <button type="button" class="btn" data-action="sb-ping" data-id="${esc(p.id)}">⚡ ${t('pingBtn')}</button>
                  ${act
                    ? `<button type="button" class="btn btn-danger" data-action="sb-disconnect">${t('disconnect')}</button>`
                    : `<button type="button" class="btn btn-primary" data-action="sb-connect" data-id="${esc(p.id)}">${t('connect')}</button>`}
                  <button type="button" class="btn btn-danger" data-action="sb-delete" data-id="${esc(p.id)}">${t('delete')}</button>
                </div>
              </div>`;
            }).join('')}
          </div>`}
      </div>
    </div>
    <section class="glass card">
      <div class="card-head">
        <div class="card-title">${t('sbLogsTitle')}</div>
        <button type="button" class="btn" data-action="refresh-now">${t('refresh')}</button>
      </div>
      <div class="log-box">${esc((sb.logs && sb.logs.length) ? sb.logs.join('\n') : 'No V2Ray logs yet.')}</div>
    </section>`;
  } else {
    engineBody = `
    ${!st.installed ? `<div class="banner"><span>${t('vpnNotInstalled')}</span></div>` : ''}
    <div class="grid-2">
      <!-- Drag & Drop .ovpn Upload Card -->
      <form id="ovpn-upload-form" class="glass card">
        <div>
          <div class="card-title">${t('vpnUploadTitle')} ${infoTip('tipOvpn')}</div>
          <div class="card-sub">${t('vpnUploadSub')}</div>
        </div>

        <div id="ovpn-dropzone" class="dropzone ${d.content ? 'has-file' : ''}">
          ${iconSvg('upload')}
          <div style="font-weight:600;font-size:14px;">${d.fileName ? `${t('dropReady')} ${esc(d.fileName)}` : t('dropHint')}</div>
          <div class="card-sub">.ovpn</div>
          <input id="ovpn-file-input" type="file" accept=".ovpn,.conf,text/plain" style="display:none;" />
        </div>

        <div class="field">
          <label>${t('profileName')}</label>
          <input id="ovpn-name" class="input" type="text" value="${esc(d.name)}" placeholder="${t('profileNamePh')}" required />
        </div>

        <div class="grid-2">
          <div class="field">
            <label>${t('username')}</label>
            <input id="ovpn-user" class="input" type="text" value="${esc(d.username)}" placeholder="${t('usernamePh')}" autocomplete="off" />
          </div>
          <div class="field">
            <label>${t('password')}</label>
            <input id="ovpn-pass" class="input" type="password" value="${esc(d.password)}" placeholder="${t('passwordPh')}" autocomplete="new-password" />
          </div>
        </div>

        <button type="submit" class="btn btn-primary" ${!d.content ? 'disabled' : ''}>${t('saveProfile')}</button>
        ${btnHint('hintOvpnSave', 'ok')}
      </form>

      <!-- Saved Profiles & Status -->
      <div class="glass card">
        <div class="card-head">
          <div>
            <div class="card-title">${t('savedProfiles')}</div>
            <div class="card-sub">OpenVPN ${esc(st.version || '')} ${st.tun_ip ? `• ${t('vpnIp')}: ${esc(st.tun_ip)}` : ''}</div>
          </div>
          <div class="row-gap">
            <span class="badge ${st.connected ? 'badge-green' : (st.running ? 'badge-blue' : 'badge-muted')}">
              ${st.connected ? t('connectedBadge') : (st.running ? t('connectingBadge') : t('off'))}
            </span>
          </div>
        </div>

        ${profiles.length === 0 ? `<div class="muted" style="padding:18px 0;">${t('noProfiles')}</div>` : `
          <div class="list-group">
            ${profiles.map(p => {
              const isActive = st.enabled && st.active_id === p.id;
              return `
              <div class="list-row">
                <div style="min-width:0;">
                  <div class="row-gap">
                    <strong style="font-size:14px;">${esc(p.name)}</strong>
                    ${p.has_auth ? `<span class="badge badge-blue">${t('authBadge')}</span>` : ''}
                    ${isActive ? `<span class="badge badge-green">${st.connected ? t('connectedBadge') : t('connectingBadge')}</span>` : ''}
                  </div>
                  <div class="card-sub mono" style="margin-top:2px;">${esc(p.remote || '')}${p.port ? `:${esc(p.port)}` : ''} (${esc(p.proto || 'udp')})</div>
                </div>
                <div class="row-gap">
                  ${isActive
                    ? `<button type="button" class="btn btn-danger" data-action="vpn-disconnect">${t('disconnect')}</button>`
                    : `<button type="button" class="btn btn-primary" data-action="vpn-connect" data-id="${esc(p.id)}">${t('connect')}</button>`}
                  <button type="button" class="btn" data-action="vpn-edit-auth" data-id="${esc(p.id)}" data-user="${esc(p.username || '')}" data-name="${esc(p.name)}">${t('editAuth')}</button>
                  <button type="button" class="btn btn-danger" data-action="vpn-delete" data-id="${esc(p.id)}">${t('delete')}</button>
                </div>
              </div>`;
            }).join('')}
          </div>
        `}

        <div class="list-row" style="padding-top:12px;border-top:1px solid var(--border);">
          <div>
            <div style="font-weight:600;font-size:13px;display:inline-flex;align-items:center;gap:6px;">${t('tileKill')} ${infoTip('tipKillSwitch')}</div>
            <div class="card-sub">${st.kill_switch ? t('tileKillSubOn') : t('tileKillSubOff')}</div>
          </div>
          ${renderSwitch(!!st.kill_switch, 'toggle-killswitch', 'on-red')}
        </div>
      </div>
    </div>`;
  }

  return `
  ${engineSwitcher}
  ${engineBody}

  <!-- Smart VPN Bypass (Iran / Custom GitHub Split Routing) -->
  <form id="bypass-form" class="glass card">
    <div class="card-head">
      <div>
        <div class="card-title">${t('bypassTitle')} ${infoTip('tipBypass')}</div>
        <div class="card-sub">${t('bypassSub')}</div>
      </div>
      <div class="row-gap">
        <span class="badge ${bp.active_in_nft ? 'badge-green' : 'badge-muted'}">${bp.git_count || 0} ${t('bypassRulesCount')}</span>
        ${bp.domain_count > 0 ? `<span class="badge ${bp.has_nftset ? 'badge-blue' : 'badge-muted'}">+${bp.domain_count.toLocaleString()} ${t('bypassDomainsCount')}</span>` : ''}
        <label class="row-gap" style="cursor:pointer;">
          <input id="bypass-enabled" type="checkbox" ${bp.enabled ? 'checked' : ''} />
          <span style="font-size:13px;font-weight:600;">${t('bypassEnabled')}</span>
        </label>
      </div>
    </div>

    ${bp.domain_count > 0 && !bp.has_nftset ? `
      <div class="banner" style="padding:9px 12px;font-size:12px;">
        <span>⚠️ ${t('bypassNeedDnsmasqFull')}</span>
      </div>` : ''}

    <div class="field">
      <label>${t('bypassCatsLabel')}</label>
      <div class="pill-group" id="bypass-cats-group">
        ${BYPASS_CATEGORIES.map(c => {
          const active = (bp.categories || []).includes(c.id);
          return `<button type="button" class="pill-toggle ${active ? 'active' : ''}" data-bypass-cat="${c.id}">${t(c.key)}</button>`;
        }).join('')}
      </div>
    </div>

    <div class="row-gap">
      ${BYPASS_PRESETS.map(p => `<button type="button" class="btn" data-bypass-preset="${esc(p.url)}">${esc(p.label)}</button>`).join('')}
    </div>

    <div class="field">
      <label>${t('bypassUrlLabel')} ${infoTip('tipBypassUrl')}</label>
      <input id="bypass-url" class="input mono" type="url" value="${esc(bp.url || BYPASS_PRESETS[0].url)}" />
    </div>

    <div class="field">
      <label>${t('bypassCustomLabel')}</label>
      <textarea id="bypass-custom" class="textarea" placeholder="${t('bypassCustomPh')}">${esc(bp.custom_text || '')}</textarea>
    </div>

    <div class="row-gap">
      <button type="submit" class="btn btn-primary">${t('bypassSaveBtn')}</button>
      <button type="button" class="btn" data-action="bypass-update">${t('bypassUpdateBtn')}</button>
    </div>
    ${btnHint('hintBypass', 'ok')}
  </form>

  <!-- Toggleable Smart VPN Watchdog & Auto-Failover -->
  <form id="watchdog-form" class="glass card">
    <div class="card-head">
      <div>
        <div class="card-title">🩺 ${t('watchdogTitle')}</div>
        <div class="card-sub">${t('watchdogSub')}</div>
      </div>
      <div class="row-gap">
        <span class="badge ${state.watchdog?.enabled ? 'badge-green' : 'badge-muted'}">
          ${state.watchdog?.enabled ? t('watchdogOnBadge') : t('watchdogOffBadge')}
        </span>
        ${renderSwitch(!!state.watchdog?.enabled, 'toggle-watchdog', 'on')}
      </div>
    </div>
    <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:13px;">
      <input id="watchdog-failover" type="checkbox" ${state.watchdog?.auto_failover !== false ? 'checked' : ''} style="width:16px;height:16px;accent-color:var(--blue);" />
      <span>${t('watchdogFailover')}</span>
    </label>
    ${(state.watchdog?.logs || []).length ? `<div class="log-box" style="max-height:110px;">${esc(state.watchdog.logs.join('\n'))}</div>` : ''}
    <div>
      <button type="submit" class="btn btn-primary">${t('watchdogSaveBtn')}</button>
    </div>
  </form>

  <!-- Live Logs -->
  <section class="glass card">
    <div class="card-head">
      <div>
        <div class="card-title">${t('vpnLogsTitle')}</div>
        <div class="card-sub">RX: ${fmtBytes(st.rx_bytes)} • TX: ${fmtBytes(st.tx_bytes)}</div>
      </div>
      <button type="button" class="btn" data-action="refresh-now">${t('refresh')}</button>
    </div>
    <div class="log-box">${esc((st.logs && st.logs.length) ? st.logs.join('\n') : 'No OpenVPN logs yet.')}</div>
  </section>`;
}

function renderWifi() {
  const w = state.wifi || { home: {}, guest: {}, radios: [] };
  const h = w.home || {};
  const g = w.guest || {};

  return `
  <form id="wifi-form" class="grid-2">
    <div class="glass card">
      <div class="card-head">
        <div>
          <div class="card-title">${t('wifiHomeTitle')}</div>
          <div class="card-sub">${t('wifiHomeSub')}</div>
        </div>
        <label class="row-gap" style="cursor:pointer;">
          <input id="wifi-enabled" type="checkbox" ${h.enabled ? 'checked' : ''} />
          <span style="font-size:13px;font-weight:600;">${t('wifiEnabled')}</span>
        </label>
      </div>

      <div class="field">
        <label>${t('wifiSsid')}</label>
        <input id="wifi-ssid" class="input" type="text" value="${esc(h.ssid || 'KayOS-WiFi')}" required />
      </div>

      <div class="field">
        <label>${t('wifiSecurity')} ${infoTip('tipWifiSec')}</label>
        <select id="wifi-enc" class="select">
          <option value="psk2" ${h.encryption === 'psk2' ? 'selected' : ''}>${t('secWpa2')}</option>
          <option value="sae-mixed" ${h.encryption === 'sae-mixed' ? 'selected' : ''}>${t('secWpa3')}</option>
          <option value="none" ${h.encryption === 'none' ? 'selected' : ''}>${t('secOpen')}</option>
        </select>
      </div>

      <div class="field">
        <label>${t('wifiPass')}</label>
        <input id="wifi-pass" class="input" type="text" value="${esc(h.password || '')}" />
      </div>

      <div class="row-gap">
        <button type="submit" class="btn btn-primary">${t('saveWifi')}</button>
        <button type="button" class="btn" data-action="show-qr-home">${iconSvg('qr')} ${t('showQr')}</button>
        <button type="button" class="btn" data-action="copy-wifi">${t('copyWifi')}</button>
      </div>
      ${btnHint('hintWifi', 'warn')}
    </div>

    <div class="glass card">
      <div class="card-head">
        <div>
          <div class="card-title">${t('guestTitle')} ${infoTip('tipGuestWifi')}</div>
          <div class="card-sub">${(w.radios || []).map(r => r.band).join(' + ')}</div>
        </div>
        <label class="row-gap" style="cursor:pointer;">
          <input id="guest-enabled" type="checkbox" ${g.enabled ? 'checked' : ''} />
          <span style="font-size:13px;font-weight:600;">${t('guestEnabled')}</span>
        </label>
      </div>

      <div class="field">
        <label>${t('guestSsid')}</label>
        <input id="guest-ssid" class="input" type="text" value="${esc(g.ssid || 'KayOS-Guest')}" />
      </div>

      <div class="field">
        <label>${t('guestPass')}</label>
        <input id="guest-pass" class="input" type="text" value="${esc(g.password || '')}" />
      </div>

      <div class="row-gap">
        <button type="button" class="btn" data-action="show-qr-guest">${iconSvg('qr')} ${t('showQr')}</button>
      </div>
    </div>
  </form>`;
}

function renderDevices() {
  return `
  <section class="glass card">
    <div class="card-head">
      <div>
        <div class="card-title">${t('devicesTitle')} ${infoTip('tipDevices')}</div>
        <div class="card-sub">${t('devicesSub')}</div>
      </div>
      <div class="row-gap">
        <button type="button" class="btn" data-action="traffic-reset">↺ ${t('trafficResetBtn')}</button>
        <button type="button" class="btn" data-action="refresh-now">${t('refresh')}</button>
      </div>
    </div>

    ${state.devices.length === 0 ? `<div class="muted" style="padding:18px 0;">${t('noDevices')}</div>` : `
      <div class="list-group">
        ${state.devices.map(d => {
          const mode = d.vpn_mode || (d.paused ? 'paused' : (d.direct_bypass ? 'direct' : 'vpn'));
          const totalTraffic = (d.rx_bytes || 0) + (d.tx_bytes || 0);
          const devSched = (state.schedules?.devices || {})[d.mac];
          return `
          <div class="list-row">
            <div class="row-gap" style="min-width:0;">
              <div class="tile-icon ${mode === 'paused' ? '' : (mode === 'direct' ? 'on-green' : 'on-blue')}" style="width:34px;height:34px;">${iconSvg('device')}</div>
              <div style="min-width:0;">
                <div class="row-gap">
                  <strong>${esc(d.display_name)}</strong>
                  <span class="badge ${mode === 'paused' ? 'badge-red' : (mode === 'direct' ? 'badge-green' : 'badge-blue')}">
                    ${mode === 'paused' ? t('routePaused') : (mode === 'direct' ? `🌐 ${t('routeDirect')}` : `🛡️ ${t('routeVpn')}`)}
                  </span>
                  ${totalTraffic > 0 ? `<span class="badge badge-muted mono">↓ ${fmtBytes(d.rx_bytes)} • ↑ ${fmtBytes(d.tx_bytes)}</span>` : ''}
                  ${d.pause_until ? `<span class="badge badge-muted mono">⏱ ${Math.max(1, Math.ceil((d.pause_until - Math.floor(Date.now()/1000)) / 60))}m</span>` : ''}
                  ${devSched && devSched.enabled ? `<span class="badge badge-blue mono">📅 ${esc(devSched.start)}–${esc(devSched.end)}</span>` : ''}
                </div>
                <div class="card-sub mono">${esc(d.ip || '-')} • ${esc(d.mac)} • ${esc(d.band)}${d.signal !== null ? ` (${d.signal} dBm)` : ''}</div>
              </div>
            </div>
            <div class="row-gap">
              <div class="pill-group">
                <button type="button" class="pill-btn ${mode === 'vpn' ? 'active' : ''}" data-action="device-route:${esc(d.mac)}:vpn">🛡️ ${t('routeVpn')}</button>
                <button type="button" class="pill-btn ${mode === 'direct' ? 'active' : ''}" data-action="device-route:${esc(d.mac)}:direct">🌐 ${t('routeDirect')}</button>
                <button type="button" class="pill-btn ${mode === 'paused' ? 'active' : ''}" data-action="device-route:${esc(d.mac)}:paused">⏸ ${t('routePaused')}</button>
              </div>
              <button type="button" class="btn" data-action="device-timer" data-mac="${esc(d.mac)}" data-name="${esc(d.display_name)}">⏱ ${t('timerBtn')}</button>
              <button type="button" class="btn" data-action="device-sched" data-mac="${esc(d.mac)}" data-name="${esc(d.display_name)}">📅 ${t('schedBtn')}</button>
              <button type="button" class="btn" data-action="device-rename" data-mac="${esc(d.mac)}" data-nick="${esc(d.nickname || d.display_name)}" data-paused="${d.paused ? '1' : '0'}">${t('rename')}</button>
              <button type="button" class="btn" data-action="device-wake:${esc(d.mac)}" title="Wake-on-LAN">⚡ ${t('wakeBtn')}</button>
            </div>
          </div>`;
        }).join('')}
      </div>
    `}
  </section>`;
}

function renderSystem() {
  const sys = state.overview?.system || {};
  const wan = state.wan || { proto: 'dhcp' };

  return `
  <div class="grid-2">
    <div class="glass card">
      <div class="card-title">${t('systemTitle')}</div>
      <form id="hostname-form" class="field">
        <label>${t('hostname')} ${infoTip('tipHostname')}</label>
        <div class="row-gap">
          <input id="sys-hostname" class="input" style="flex:1;" value="${esc(sys.hostname || 'KayOS')}" required />
          <button type="submit" class="btn btn-primary">${t('saveHostname')}</button>
        </div>
        ${btnHint('hintInstant', 'ok')}
      </form>

      <form id="pass-form" class="field">
        <label>${t('adminPassTitle')} ${infoTip('tipAdminPass')}</label>
        <div class="row-gap">
          <input id="sys-pass" class="input" style="flex:1;" type="password" placeholder="${t('newPasswordPh')}" minlength="4" required />
          <button type="submit" class="btn btn-primary">${t('savePassword')}</button>
        </div>
        ${btnHint('hintPass', 'ok')}
      </form>

      <div style="border-top:1px solid var(--border);padding-top:14px;display:flex;flex-direction:column;gap:10px;">
        <div class="card-title" style="font-size:14px;">${t('appearanceTitle')}</div>
        <div class="row-gap" style="justify-content:space-between;">
          <span class="muted" style="font-size:12px;">${t('languageLabel')}</span>
          <div class="pill-group">
            ${AVAILABLE_LOCALES.map(loc => `<button type="button" class="pill-btn ${state.lang === loc.code ? 'active' : ''}" data-lang="${loc.code}">${esc(loc.name)}</button>`).join('')}
          </div>
        </div>
        <div class="card-sub" style="font-size:11px;margin-top:-4px;">${t('localeContribHint')}</div>
        <div class="row-gap" style="justify-content:space-between;">
          <span class="muted" style="font-size:12px;">${t('themeLabel')}</span>
          <button type="button" class="btn" data-action="toggle-theme">
            ${iconSvg(state.theme === 'dark' ? 'sun' : 'moon')}
            <span>${state.theme === 'dark' ? t('light') : t('dark')}</span>
          </button>
        </div>
        <div>
          <div class="muted" style="font-size:12px;">${t('accentLabel')}</div>
          <div class="accent-swatches">
            ${ACCENT_SWATCHES.map(a => `<button type="button" class="accent-swatch ${state.accent === a.id ? 'active' : ''}" style="background:${a.color};" data-accent="${a.id}" title="${t(a.key)}" aria-label="${t(a.key)}"></button>`).join('')}
          </div>
        </div>
      </div>

      <div style="border-top:1px solid var(--border);padding-top:14px;display:flex;flex-direction:column;gap:8px;">
        <div class="row-gap">
          <span class="badge badge-blue mono">http://kayos.local</span>
          <span class="badge badge-muted mono">http://kayos/</span>
          <span class="badge badge-muted mono">http://kayos.lan</span>
        </div>
        <div class="card-sub">${t('pwaHint')}</div>
        <div class="row-gap" style="margin-top:4px;">
          ${api.isDemoMode()
            ? `<button type="button" class="btn" data-action="demo-luci-info">${t('openLuci')} ↗</button>`
            : `<a class="btn" href="/cgi-bin/luci/" target="_blank" rel="noopener">${t('openLuci')} ↗</a>`}
          ${infoTip('tipLuci')}
          <button type="button" class="btn btn-danger" data-action="reboot">${t('rebootBtn')}</button>
        </div>
        ${btnHint('hintReboot', 'danger')}
      </div>
    </div>

    <form id="wan-form" class="glass card">
      <div class="card-title">${t('wanTitle')} ${infoTip('tipWan')}</div>
      <div class="field">
        <label>${t('wanProto')} ${infoTip('tipWanProto')}</label>
        <select id="wan-proto" class="select">
          <option value="dhcp" ${wan.proto === 'dhcp' ? 'selected' : ''}>${t('wanDhcp')}</option>
          <option value="pppoe" ${wan.proto === 'pppoe' ? 'selected' : ''}>${t('wanPppoe')}</option>
          <option value="static" ${wan.proto === 'static' ? 'selected' : ''}>${t('wanStatic')}</option>
        </select>
      </div>

      <div id="wan-pppoe-fields" class="grid-2" style="display:${wan.proto === 'pppoe' ? 'grid' : 'none'};">
        <div class="field">
          <label>${t('username')}</label>
          <input id="wan-user" class="input" value="${esc(wan.username || '')}" />
        </div>
        <div class="field">
          <label>${t('password')}</label>
          <input id="wan-pass" class="input" type="password" placeholder="••••••" />
        </div>
      </div>

      <div id="wan-static-fields" class="grid-3" style="display:${wan.proto === 'static' ? 'grid' : 'none'};">
        <div class="field"><label>IP</label><input id="wan-ip" class="input" value="${esc(wan.ipaddr || '')}" /></div>
        <div class="field"><label>Netmask</label><input id="wan-mask" class="input" value="${esc(wan.netmask || '255.255.255.0')}" /></div>
        <div class="field"><label>Gateway</label><input id="wan-gw" class="input" value="${esc(wan.gateway || '')}" /></div>
      </div>

      <div class="field">
        <label>${t('dnsLabel')} ${infoTip('tipDns')}</label>
        <input id="wan-dns" class="input mono" value="${esc(Array.isArray(wan.dns) ? wan.dns.join(' ') : (wan.dns || ''))}" placeholder="1.1.1.1 8.8.8.8" />
      </div>

      <button type="submit" class="btn btn-primary">${t('saveWan')}</button>
      ${btnHint('hintWan', 'warn')}
    </form>

    <form id="member-form" class="glass card" style="grid-column:1 / -1;">
      <div class="card-head">
        <div>
          <div class="card-title">👤 ${t('memberCardTitle')}</div>
          <div class="card-sub">${t('memberCardSub')}</div>
        </div>
        <span class="badge ${state.memberCfg?.enabled ? 'badge-green' : 'badge-muted'}">
          ${state.memberCfg?.enabled ? t('memberActiveBadge') : t('memberOffBadge')}
        </span>
      </div>

      <div class="grid-2">
        <div class="field">
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:13px;color:var(--text);">
            <input id="member-enabled" type="checkbox" ${state.memberCfg?.enabled ? 'checked' : ''} style="width:16px;height:16px;accent-color:var(--blue);" />
            <span>${t('memberEnableLbl')}</span>
          </label>
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:13px;color:var(--text);margin-top:6px;">
            <input id="member-allow-vpn" type="checkbox" ${state.memberCfg?.allow_vpn !== false ? 'checked' : ''} style="width:16px;height:16px;accent-color:var(--blue);" />
            <span>${t('memberAllowVpn')}</span>
          </label>
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:13px;color:var(--text);margin-top:6px;">
            <input id="member-allow-qr" type="checkbox" ${state.memberCfg?.allow_wifi_qr ? 'checked' : ''} style="width:16px;height:16px;accent-color:var(--blue);" />
            <span>${t('memberAllowQr')}</span>
          </label>
        </div>

        <div class="field">
          <label>${t('memberPassLbl')}</label>
          <input id="member-pass" class="input" type="password" autocomplete="new-password" placeholder="${state.memberCfg?.has_password ? t('memberPassKeepPh') : '••••••'}" />
          <div style="margin-top:8px;">
            <button type="submit" class="btn btn-primary">${t('memberSaveBtn')}</button>
          </div>
          ${btnHint('hintInstant', 'ok')}
        </div>
      </div>
    </form>

    <div class="glass card">
      <div>
        <div class="card-title">💾 ${t('backupTitle')}</div>
        <div class="card-sub">${t('backupSub')}</div>
      </div>
      <div class="row-gap">
        <button type="button" class="btn btn-primary" data-action="backup-export">⬇ ${t('backupExportBtn')}</button>
        <button type="button" class="btn" data-action="backup-restore-pick">⬆ ${t('backupRestoreBtn')}</button>
        <input id="backup-restore-input" type="file" accept=".tar.gz,.tgz,application/gzip" style="display:none;" />
      </div>
    </div>

    <div class="glass card">
      <div class="card-head">
        <div>
          <div class="card-title">🚀 ${t('updateTitle')}</div>
          <div class="card-sub">${t('updateSub')}</div>
        </div>
        <span class="badge badge-blue mono">v${esc(sys.version || '1.3.0')}</span>
      </div>
      ${state.updateInfo ? (state.updateInfo.ok ? `
        <div class="row-gap">
          <span class="badge ${state.updateInfo.update_available ? 'badge-blue' : 'badge-green'}">
            ${state.updateInfo.update_available ? t('updateAvailable') : t('updateUpToDate')}
          </span>
          <span class="badge badge-muted mono">${esc(state.updateInfo.local_commit)} → ${esc(state.updateInfo.remote_commit)}</span>
        </div>
        ${state.updateInfo.remote_msg ? `<div class="card-sub mono">${esc(state.updateInfo.remote_msg)}</div>` : ''}
      ` : `<div class="badge badge-red">${esc(state.updateInfo.error || 'Error')}</div>`) : ''}
      <div class="row-gap">
        <button type="button" class="btn" data-action="check-update">↻ ${t('updateCheckBtn')}</button>
        ${state.updateInfo?.ok && state.updateInfo.update_available ? `<button type="button" class="btn btn-primary" data-action="do-update">⬇ ${t('updateInstallBtn')}</button>` : ''}
      </div>
    </div>
  </div>`;
}

function renderModals() {
  let html = '';

  if (state.editAuthModal) {
    const m = state.editAuthModal;
    html += `
    <div class="modal-backdrop">
      <form id="edit-auth-form" class="modal-box">
        <div class="card-title">${t('editAuth')} — ${esc(m.name)}</div>
        <div class="field">
          <label>${t('username')}</label>
          <input id="edit-auth-user" class="input" value="${esc(m.username || '')}" autocomplete="off" />
        </div>
        <div class="field">
          <label>${t('password')}</label>
          <input id="edit-auth-pass" class="input" type="password" placeholder="${t('passwordPh')}" autocomplete="new-password" />
        </div>
        <div class="row-gap" style="justify-content:flex-end;">
          <button type="button" class="btn" data-action="close-modal">${t('cancel')}</button>
          <button type="submit" class="btn btn-primary">${t('save')}</button>
        </div>
      </form>
    </div>`;
  }

  if (state.schedModal) {
    const sm = state.schedModal;
    const days = Array.isArray(sm.days) ? sm.days : [0, 1, 2, 3, 4, 5, 6];
    html += `
    <div class="modal-backdrop">
      <form id="sched-device-form" class="modal-box">
        <div>
          <div class="card-title">📅 ${t('schedModalTitle')}</div>
          <div class="card-sub">${esc(sm.name)} (${esc(sm.mac)}) — ${t('schedModalSub')}</div>
        </div>
        <label class="row-gap" style="cursor:pointer;font-size:13px;">
          <input id="sched-dev-en" type="checkbox" ${sm.enabled ? 'checked' : ''} style="width:16px;height:16px;accent-color:var(--blue);" />
          <span>${t('schedEnableLbl')}</span>
        </label>
        <div class="grid-2">
          <div class="field">
            <label>${t('schedStartLbl')}</label>
            <input id="sched-dev-start" class="input mono" type="time" value="${esc(sm.start || '23:00')}" required />
          </div>
          <div class="field">
            <label>${t('schedEndLbl')}</label>
            <input id="sched-dev-end" class="input mono" type="time" value="${esc(sm.end || '07:00')}" required />
          </div>
        </div>
        <div class="field">
          <label>${t('schedDaysLbl')}</label>
          <div class="pill-group" id="sched-days-group">
            ${WEEK_DAYS.map(wd => `<button type="button" class="pill-toggle day-pill ${days.includes(wd.id) ? 'active' : ''}" data-sched-day="${wd.id}">${t(wd.key)}</button>`).join('')}
          </div>
        </div>
        <div class="row-gap" style="justify-content:space-between;">
          <button type="button" class="btn btn-danger" data-action="sched-delete-device">${t('schedDeleteBtn')}</button>
          <div class="row-gap">
            <button type="button" class="btn" data-action="close-modal">${t('cancel')}</button>
            <button type="submit" class="btn btn-primary">${t('schedSaveBtn')}</button>
          </div>
        </div>
      </form>
    </div>`;
  }

  if (state.renameModal) {
    const m = state.renameModal;
    html += `
    <div class="modal-backdrop">
      <form id="rename-form" class="modal-box">
        <div class="card-title">${t('rename')}</div>
        <div class="card-sub mono">${esc(m.mac)}</div>
        <div class="field">
          <input id="rename-input" class="input" value="${esc(m.nickname || '')}" placeholder="${t('nicknamePh')}" />
        </div>
        <div class="row-gap" style="justify-content:flex-end;">
          <button type="button" class="btn" data-action="close-modal">${t('cancel')}</button>
          <button type="submit" class="btn btn-primary">${t('save')}</button>
        </div>
      </form>
    </div>`;
  }

  if (state.schedModal) {
    const sm = state.schedModal;
    const days = Array.isArray(sm.days) ? sm.days : [0, 1, 2, 3, 4, 5, 6];
    html += `
    <div class="modal-backdrop">
      <form id="sched-device-form" class="modal-box">
        <div>
          <div class="card-title">📅 ${t('schedModalTitle')}</div>
          <div class="card-sub">${esc(sm.name)} (${esc(sm.mac)}) — ${t('schedModalSub')}</div>
        </div>
        <label class="row-gap" style="cursor:pointer;font-size:13px;">
          <input id="sched-dev-en" type="checkbox" ${sm.enabled ? 'checked' : ''} style="width:16px;height:16px;accent-color:var(--blue);" />
          <span>${t('schedEnableLbl')}</span>
        </label>
        <div class="grid-2">
          <div class="field">
            <label>${t('schedStartLbl')}</label>
            <input id="sched-dev-start" class="input mono" type="time" value="${esc(sm.start || '23:00')}" required />
          </div>
          <div class="field">
            <label>${t('schedEndLbl')}</label>
            <input id="sched-dev-end" class="input mono" type="time" value="${esc(sm.end || '07:00')}" required />
          </div>
        </div>
        <div class="field">
          <label>${t('schedDaysLbl')}</label>
          <div class="pill-group" id="sched-days-group">
            ${WEEK_DAYS.map(wd => `<button type="button" class="pill-toggle day-pill ${days.includes(wd.id) ? 'active' : ''}" data-sched-day="${wd.id}">${t(wd.key)}</button>`).join('')}
          </div>
        </div>
        <div class="row-gap" style="justify-content:space-between;">
          <button type="button" class="btn btn-danger" data-action="sched-delete-device">${t('schedDeleteBtn')}</button>
          <div class="row-gap">
            <button type="button" class="btn" data-action="close-modal">${t('cancel')}</button>
            <button type="submit" class="btn btn-primary">${t('schedSaveBtn')}</button>
          </div>
        </div>
      </form>
    </div>`;
  }

  if (state.wizard.open) {
    const step = state.wizard.step;
    const steps = [t('wizStep1'), t('wizStep2'), t('wizStep3'), t('wizStep4')];
    let body = '';
    if (step === 1) {
      body = `<div class="field"><label>${t('adminPassTitle')}</label><input id="wiz-pass" class="input" type="password" placeholder="${t('newPasswordPh')}" /></div>`;
    } else if (step === 2) {
      const wan = state.wan || { proto: 'dhcp' };
      body = `<div class="field"><label>${t('wanProto')}</label><select id="wiz-wan-proto" class="select"><option value="dhcp" ${wan.proto === 'dhcp' ? 'selected' : ''}>${t('wanDhcp')}</option><option value="pppoe" ${wan.proto === 'pppoe' ? 'selected' : ''}>${t('wanPppoe')}</option></select></div>`;
    } else if (step === 3) {
      const h = state.wifi?.home || {};
      body = `<div class="field"><label>${t('wifiSsid')}</label><input id="wiz-ssid" class="input" value="${esc(h.ssid || 'KayOS-WiFi')}" /></div>
              <div class="field"><label>${t('wifiPass')}</label><input id="wiz-wpass" class="input" value="${esc(h.password || '')}" placeholder="12345678" /></div>`;
    } else {
      body = `<div class="card-sub">${t('vpnUploadSub')}</div><button type="button" class="btn btn-primary" data-action="wizard-goto-vpn">${t('navVpn')} →</button>`;
    }
    html += `
    <div class="modal-backdrop">
      <div class="modal-box">
        <div>
          <div class="card-title">${t('wizardTitle')}</div>
          <div class="card-sub">${t('wizardSub')}</div>
        </div>
        <div class="row-gap">
          ${steps.map((lbl, i) => `<span class="badge ${step === i + 1 ? 'badge-blue' : 'badge-muted'}">${lbl}</span>`).join('')}
        </div>
        ${body}
        <div class="row-gap" style="justify-content:space-between;">
          <button type="button" class="btn" data-action="close-wizard">${t('cancel')}</button>
          <div class="row-gap">
            ${step > 1 ? `<button type="button" class="btn" data-action="wiz-prev">${t('prev')}</button>` : ''}
            <button type="button" class="btn btn-primary" data-action="wiz-next">${step < 4 ? t('next') : t('finish')}</button>
          </div>
        </div>
      </div>
    </div>`;
  }

  if (state.qrModal) {
    const q = state.qrModal;
    const isGuest = q.which === 'guest';
    const wHome = state.wifi?.home || {};
    const wGuest = state.wifi?.guest || {};
    const ssid = q.ssid !== undefined ? q.ssid : (isGuest ? (wGuest.ssid || 'KayOS-Guest') : (wHome.ssid || 'KayOS-WiFi'));
    const pass = q.password !== undefined ? q.password : (isGuest ? (wGuest.password || '') : (wHome.password || ''));
    const enc = q.encryption !== undefined ? q.encryption : (isGuest ? (pass.length >= 8 ? 'psk2' : 'none') : (wHome.encryption || 'psk2'));
    let svg = '';
    try { svg = renderQrSvg(wifiQrString(ssid, pass, enc), 250); } catch (e) { svg = esc(e.message); }
    html += `
    <div class="modal-backdrop">
      <div class="modal-box" style="text-align:center;max-width:420px;">
        <div>
          <div style="font-size:19px;font-weight:800;letter-spacing:-0.01em;">${t('qrFunTitle')}</div>
          <div class="card-sub" style="margin-top:4px;">${t('qrFunSub')}</div>
        </div>
        ${state.role !== 'member' ? `
        <div class="pill-group" style="margin:0 auto;">
          <button type="button" class="pill-btn ${!isGuest ? 'active' : ''}" data-qr-which="home">${t('qrTabHome')}</button>
          <button type="button" class="pill-btn ${isGuest ? 'active' : ''}" data-qr-which="guest">${t('qrTabGuest')}</button>
        </div>` : ''}
        <div class="qr-card">${svg}</div>
        <div>
          <div style="font-size:16px;font-weight:700;">${esc(ssid)}</div>
          ${q.showPass
            ? `<div class="badge badge-blue mono" style="margin-top:6px;font-size:13px;">${pass ? esc(pass) : t('qrNoPass')}</div>`
            : ''}
        </div>
        <div class="row-gap" style="justify-content:center;">
          <button type="button" class="btn" data-action="qr-toggle-pass">${q.showPass ? t('qrHidePass') : t('qrShowPass')}</button>
          <button type="button" class="btn btn-primary" data-action="close-modal">${t('cancel')}</button>
        </div>
      </div>
    </div>`;
  }

  if (state.timerModal) {
    const tm = state.timerModal;
    html += `
    <div class="modal-backdrop">
      <div class="modal-box">
        <div class="card-title">⏱ ${t('timerTitle')} ${infoTip('tipTimer')}</div>
        <div class="card-sub">${esc(tm.name)} (<span class="mono">${esc(tm.mac)}</span>)</div>
        <div class="grid-2">
          <button type="button" class="btn" data-timer-min="30">${t('timer30m')}</button>
          <button type="button" class="btn" data-timer-min="60">${t('timer1h')}</button>
          <button type="button" class="btn" data-timer-min="120">${t('timer2h')}</button>
          <button type="button" class="btn" data-timer-morning="1">${t('timerMorning')}</button>
        </div>
        <div class="row-gap" style="justify-content:space-between;">
          <button type="button" class="btn btn-success" data-timer-min="0">${t('timerCancel')}</button>
          <button type="button" class="btn" data-action="close-modal">${t('cancel')}</button>
        </div>
      </div>
    </div>`;
  }

  if (state.bugModal.open) {
    const bm = state.bugModal;
    const diag = buildDiagnosticsText();
    html += `
    <div class="modal-backdrop">
      <div class="modal-box">
        <div>
          <div class="card-title">🐞 ${t('bugModalTitle')}</div>
          <div class="card-sub">${t('bugModalSub')}</div>
        </div>
        <div class="field">
          <label>${t('bugTitleLabel')}</label>
          <input id="bug-title" class="input" value="${esc(bm.title)}" placeholder="${t('bugTitlePh')}" />
        </div>
        <div class="field">
          <label>${t('bugDescLabel')}</label>
          <textarea id="bug-desc" class="textarea" style="font-family:inherit;direction:inherit;min-height:80px;" placeholder="${t('bugDescPh')}">${esc(bm.desc)}</textarea>
        </div>
        <div class="field">
          <label>${t('bugShotLabel')}</label>
          <div id="bug-shot-drop" class="dropzone ${bm.previewUrl ? 'has-file' : ''}" style="padding:14px;">
            ${bm.previewUrl
              ? `<img src="${bm.previewUrl}" alt="Screenshot" class="bug-preview" />`
              : `<div style="font-size:13px;font-weight:600;">${t('bugShotHint')}</div>`}
            <input id="bug-shot-input" type="file" accept="image/*" style="display:none;" />
          </div>
          ${bm.previewUrl ? `
            <div class="row-gap" style="margin-top:4px;">
              <button type="button" class="btn" data-action="bug-copy-shot">📋 ${t('bugCopyShot')}</button>
            </div>
            <div class="card-sub">${t('bugAttachNote')}</div>
          ` : ''}
        </div>
        <div class="field">
          <label>${t('bugDiagLabel')}</label>
          <div class="log-box" style="max-height:110px;">${esc(diag)}</div>
        </div>
        <div class="row-gap" style="justify-content:space-between;">
          <button type="button" class="btn" data-action="close-modal">${t('cancel')}</button>
          <div class="row-gap">
            <button type="button" class="btn" data-action="bug-send-mail">✉️ ${t('bugSendMail')}</button>
            <button type="button" class="btn btn-primary" data-action="bug-send-gmail">Gmail ↗</button>
          </div>
        </div>
      </div>
    </div>`;
  }

  if (state.donateModal) {
    html += `
    <div class="modal-backdrop">
      <div class="modal-box">
        <div class="card-title">❤️ ${t('donateModalTitle')}</div>
        <div class="card-sub" style="font-size:13px;line-height:1.7;">${t('donateModalBody')}</div>
        <div class="row-gap" style="justify-content:flex-end;">
          <a class="btn" href="${CREATOR_URL}" target="_blank" rel="noopener">@Kayvancreates ↗</a>
          <button type="button" class="btn btn-primary" data-action="close-modal">${t('cancel')}</button>
        </div>
      </div>
    </div>`;
  }

  if (state.widgetGalleryOpen) {
    html += renderWidgetGalleryModal();
  }

  return html;
}

function renderWidgetGalleryModal() {
  const tileMeta = {
    vpn: { icon: '🛡️', title: t('tileVpn'), desc: t('tileDescVpn') },
    wifi: { icon: '📶', title: t('tileWifi'), desc: t('tileDescWifi') },
    guest: { icon: '👥', title: t('tileGuest'), desc: t('tileDescGuest') },
    bypass: { icon: '🌐', title: t('tileBypass'), desc: t('tileDescBypass') },
    night: { icon: '🌙', title: t('tileNight'), desc: t('tileDescNight') },
    killswitch: { icon: '🔒', title: t('tileKillSwitch'), desc: t('tileDescKillSwitch') },
    reboot: { icon: '↻', title: t('tileReboot'), desc: t('tileDescReboot') }
  };
  const widgetMeta = {
    clock: { icon: '🗓', title: t('wClock'), desc: t('wClockDesc') },
    weather: { icon: '🌤', title: t('wWeather'), desc: t('wWeatherDesc') },
    rates: { icon: '💱', title: t('wRates'), desc: t('wRatesDesc') },
    vpn_switcher: { icon: '⚡', title: t('wVpnSwitch'), desc: t('wVpnSwitchDesc') },
    devices: { icon: '📱', title: t('wDevices'), desc: t('wDevicesDesc') },
    ping: { icon: '🏁', title: t('wPing'), desc: t('wPingDesc') },
    led: { icon: '🎨', title: t('wLed'), desc: t('wLedDesc') },
    qr_mini: { icon: '🔳', title: t('wQrMini'), desc: t('wQrMiniDesc') },
    health: { icon: '📊', title: t('wHealth'), desc: t('wHealthDesc') }
  };
  const isMember = state.role === 'member';
  const mPerms = state.overview?.member || { allow_vpn: true, allow_wifi_qr: false };
  const allowedWidgets = isMember
    ? MEMBER_WIDGETS.filter(id => (id !== 'vpn_switcher' || mPerms.allow_vpn) && (id !== 'qr_mini' || mPerms.allow_wifi_qr))
    : ALL_WIDGETS;
  const curTiles = isMember ? [] : (state.layout?.tiles || []);
  const curWidgets = getActiveLayout()?.widgets || [];

  return `
  <div class="modal-backdrop">
    <div class="modal-box" style="max-width:660px;max-height:86vh;overflow-y:auto;">
      <div class="card-head">
        <div>
          <div class="card-title">✦ ${t('galleryTitle')}</div>
          <div class="card-sub">${isMember ? t('memberGallerySub') : t('gallerySub')}</div>
        </div>
        <button type="button" class="btn btn-primary" data-action="close-widget-gallery">${t('doneEditing')}</button>
      </div>

      ${!isMember ? `
      <div class="gallery-section-title">${t('galleryTiles')}</div>
      <div class="gallery-grid">
        ${ALL_TILES.map(id => {
          const m = tileMeta[id];
          const added = curTiles.includes(id);
          return `
          <div class="gallery-item ${added ? 'is-added' : ''}">
            <div style="min-width:0;">
              <div style="font-weight:700;font-size:13px;">${m.icon} ${esc(m.title)}</div>
              <div class="card-sub">${esc(m.desc)}</div>
            </div>
            <button type="button" class="btn ${added ? '' : 'btn-primary'}" style="padding:5px 10px;font-size:11px;flex-shrink:0;" data-action="gallery-toggle-tile:${id}">
              ${added ? `✓ ${t('addedBadge')}` : `+ ${t('addBtn')}`}
            </button>
          </div>`;
        }).join('')}
      </div>` : ''}

      <div class="gallery-section-title">${t('galleryWidgets')}</div>
      <div class="gallery-grid">
        ${allowedWidgets.map(id => {
          const m = widgetMeta[id];
          const added = curWidgets.includes(id);
          return `
          <div class="gallery-item ${added ? 'is-added' : ''}">
            <div style="min-width:0;">
              <div style="font-weight:700;font-size:13px;">${m.icon} ${esc(m.title)}</div>
              <div class="card-sub">${esc(m.desc)}</div>
            </div>
            <button type="button" class="btn ${added ? '' : 'btn-primary'}" style="padding:5px 10px;font-size:11px;flex-shrink:0;" data-action="gallery-toggle-widget:${id}">
              ${added ? `✓ ${t('addedBadge')}` : `+ ${t('addBtn')}`}
            </button>
          </div>`;
        }).join('')}
      </div>
    </div>
  </div>`;
}

function render() {
  applyThemeAndLang();
  if (!state.authed) {
    appEl.innerHTML = renderLogin();
    bindEvents();
    return;
  }

  const sys = state.overview?.system || state.probe || {};
  const isMember = state.role === 'member';
  const tabs = [
    { id: 'home', label: t('navHome'), icon: 'home' },
    { id: 'uplink', label: t('navUplink'), icon: 'globe' },
    { id: 'vpn', label: t('navVpn'), icon: 'shield' },
    { id: 'wifi', label: t('navWifi'), icon: 'wifi' },
    { id: 'devices', label: t('navDevices'), icon: 'device' },
    { id: 'system', label: t('navSystem'), icon: 'sliders' }
  ];

  let viewHtml = '';
  if (isMember) viewHtml = renderMemberHome();
  else if (state.tab === 'home') viewHtml = renderHome();
  else if (state.tab === 'uplink') viewHtml = renderUplink();
  else if (state.tab === 'vpn') viewHtml = renderVpn();
  else if (state.tab === 'wifi') viewHtml = renderWifi();
  else if (state.tab === 'devices') viewHtml = renderDevices();
  else viewHtml = renderSystem();

  appEl.innerHTML = `
  <div class="shell">
    <header class="topbar">
      <div class="brand-wrap">
        <img src="kayos/favicon.svg" alt="KayOS" style="width:42px;height:42px;border-radius:14px;box-shadow:0 8px 22px rgba(10,132,255,0.32);flex-shrink:0;" />
        <div style="min-width:0;">
          <div class="brand-title">${t('brand')} ${isMember ? `<span class="badge badge-blue">👤 ${t('memberBadge')}</span>` : `<span class="badge badge-green">v1.4</span>`}</div>
          <div class="brand-sub">${isMember ? t('memberWelcome') : `${esc(sys.model || 'OpenWrt')} • ${esc(sys.hostname || 'KayOS')}`}</div>
        </div>
      </div>

      <div class="topbar-actions">
        ${isMember ? `<button type="button" class="icon-circle-btn" style="font-size:11px;font-weight:700;" data-lang="${state.lang === 'fa' ? 'en' : 'fa'}">${state.lang === 'fa' ? 'EN' : 'فا'}</button>` : ''}
        <button type="button" class="icon-circle-btn" data-action="toggle-theme" title="${esc(t('switchThemeTip'))}">${iconSvg(state.theme === 'dark' ? 'sun' : 'moon')}</button>
        ${!isMember ? `<button type="button" class="btn" data-action="open-wizard">✦ ${t('setupWizard')}</button>` : ''}
        <button type="button" class="btn" data-action="logout">${t('logout')}</button>
      </div>
    </header>

    ${api.isDemoMode() ? `
      <div class="banner" style="background:var(--blue-soft);border-color:rgba(0,122,255,0.35);">
        <span>✨ <strong>KayOS Live Demo</strong> — ${state.lang === 'fa' ? 'دموی تعاملی بدون نیاز به روتر (برای تست حالت کاربر عادی، خروج بزن!)' : 'Interactive demo (no router needed — click Sign Out to try Standard User Mode!)'}</span>
        <a class="btn btn-primary" style="padding:5px 12px;font-size:12px;" href="https://github.com/kayvancreates/KayOS" target="_blank" rel="noopener">GitHub ★</a>
      </div>
    ` : ''}

    ${!isMember && sys.needs_password ? `
      <div class="banner">
        <span>${t('noPassBanner')}</span>
        <button type="button" class="btn btn-primary" data-action="goto-system">${t('setPassNow')}</button>
      </div>
    ` : ''}

    ${!isMember ? `
    <nav class="glass nav-bar">
      ${tabs.map(tb => `<button type="button" class="nav-item ${state.tab === tb.id ? 'active' : ''}" data-tab="${tb.id}">${tb.label}</button>`).join('')}
    </nav>` : ''}

    ${viewHtml}

    <footer class="glass-sm app-footer">
      <div>
        ${t('footerMadePre')} <span class="heart">❤️</span> ${t('footerMadePost')}
        <a class="creator-link" href="${CREATOR_URL}" target="_blank" rel="noopener">@Kayvancreates</a>
      </div>
      <div class="row-gap">
        <button type="button" class="btn" data-action="open-bug">🐞 ${t('bugBtn')}</button>
        ${DONATE_URL
          ? `<a class="btn btn-donate" href="${DONATE_URL}" target="_blank" rel="noopener">☕ ${t('donateBtn')}</a>`
          : `<button type="button" class="btn btn-donate" data-action="open-donate">☕ ${t('donateBtn')}</button>`}
      </div>
    </footer>
  </div>
  ${!isMember ? `
  <nav class="mobile-tabbar" aria-label="Navigation">
    ${tabs.map(tb => `<button type="button" class="mobile-tab-btn ${state.tab === tb.id ? 'active' : ''}" data-tab="${tb.id}">${iconSvg(tb.icon)}<span>${tb.label}</span></button>`).join('')}
  </nav>` : ''}
  ${renderModals()}`;

  bindEvents();
}

/* ---------------- EVENTS ---------------- */
function loadOvpnFile(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    state.draftOvpn.content = String(reader.result || '');
    state.draftOvpn.fileName = file.name;
    if (!state.draftOvpn.name) {
      state.draftOvpn.name = file.name.replace(/\.ovpn$/i, '');
    }
    render();
  };
  reader.readAsText(file);
}

function bindEvents() {
  const bugTitle = document.getElementById('bug-title');
  const bugDesc = document.getElementById('bug-desc');
  if (bugTitle) bugTitle.oninput = () => { state.bugModal.title = bugTitle.value; };
  if (bugDesc) bugDesc.oninput = () => { state.bugModal.desc = bugDesc.value; };
  const bugDrop = document.getElementById('bug-shot-drop');
  const bugFile = document.getElementById('bug-shot-input');
  if (bugDrop && bugFile) {
    bugDrop.onclick = () => bugFile.click();
    bugFile.onchange = () => {
      const f = bugFile.files?.[0];
      if (!f) return;
      state.bugModal.file = f;
      state.bugModal.previewUrl = URL.createObjectURL(f);
      render();
    };
  }

  appEl.querySelectorAll('[data-lang]').forEach(b => b.onclick = async () => {
    const code = b.dataset.lang;
    await loadLocalePack(code);
    state.lang = code;
    render();
  });
  appEl.querySelectorAll('[data-accent]').forEach(b => b.onclick = async () => {
    state.accent = b.dataset.accent || 'blue';
    applyThemeAndLang();
    render();
    await saveLayout();
  });
  appEl.querySelectorAll('[data-bypass-cat]').forEach(b => b.onclick = () => {
    b.classList.toggle('active');
  });
  appEl.querySelectorAll('[data-sched-day]').forEach(b => b.onclick = () => {
    b.classList.toggle('active');
  });
  const dnsSel = document.getElementById('dns-profile-select');
  if (dnsSel) {
    dnsSel.onchange = () => {
      const wrap = document.getElementById('dns-custom-wrap');
      if (wrap) wrap.style.display = dnsSel.value === 'custom' ? 'block' : 'none';
    };
  }
  const dnsForm = document.getElementById('dns-profile-form');
  if (dnsForm) {
    dnsForm.onsubmit = async (e) => {
      e.preventDefault();
      try {
        const profile = document.getElementById('dns-profile-select').value;
        const servers = document.getElementById('dns-custom-servers')?.value || '';
        const res = await api.call('dnsSave', { profile, servers });
        if (!res.ok) throw new Error(res.error || 'Failed');
        state.dns = res.dns;
        toast(t('dnsSavedOk'));
        render();
      } catch (err) { toast(err.message, 'err'); }
    };
  }
  const ledSchedForm = document.getElementById('led-sched-form');
  if (ledSchedForm) {
    ledSchedForm.onsubmit = async (e) => {
      e.preventDefault();
      try {
        const res = await api.call('scheduleSaveLed', {
          enabled: !!document.getElementById('led-sched-en')?.checked,
          start: document.getElementById('led-sched-start')?.value || '23:00',
          end: document.getElementById('led-sched-end')?.value || '07:00'
        });
        if (!res.ok) throw new Error(res.error || 'Failed');
        state.schedules = res.schedules;
        toast(t('schedSavedOk'));
        render();
      } catch (err) { toast(err.message, 'err'); }
    };
  }
  const schedDevForm = document.getElementById('sched-device-form');
  if (schedDevForm && state.schedModal) {
    schedDevForm.onsubmit = async (e) => {
      e.preventDefault();
      try {
        const days = Array.from(appEl.querySelectorAll('#sched-days-group [data-sched-day].active')).map(el => el.dataset.schedDay);
        const res = await api.call('scheduleSaveDevice', {
          mac: state.schedModal.mac,
          enabled: !!document.getElementById('sched-dev-en')?.checked,
          start: document.getElementById('sched-dev-start')?.value || '23:00',
          end: document.getElementById('sched-dev-end')?.value || '07:00',
          days: days.join(',')
        });
        if (!res.ok) throw new Error(res.error || 'Failed');
        state.schedules = res.schedules;
        state.schedModal = null;
        toast(t('schedSavedOk'));
        render();
      } catch (err) { toast(err.message, 'err'); }
    };
  }
  appEl.querySelectorAll('[data-set-theme]').forEach(b => b.onclick = () => {
    state.theme = b.dataset.setTheme;
    render();
  });
  appEl.querySelectorAll('[data-tab]').forEach(b => b.onclick = async () => {
    state.tab = b.dataset.tab;
    render();
    await refreshData();
  });

  appEl.querySelectorAll('[data-tile-nav]').forEach(btn => {
    btn.onclick = async () => {
      const dest = btn.dataset.tileNav;
      if (dest === 'led') {
        const el = document.getElementById('led-card');
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        } else {
          if (!state.layout.widgets.includes('led')) {
            state.layout.widgets.push('led');
            await saveLayout();
            render();
            document.getElementById('led-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        }
        return;
      }
      state.tab = dest;
      render();
      await refreshData();
    };
  });

  // Inline Weather City Search form
  const weatherCityForm = document.getElementById('weather-city-form');
  if (weatherCityForm) {
    weatherCityForm.onsubmit = async (e) => {
      e.preventDefault();
      const q = document.getElementById('weather-city-input')?.value?.trim() || '';
      state.weatherSearchQuery = q;
      if (q.length < 2) return;
      try {
        state.weatherSearchResults = await searchWeatherCity(q);
        render();
      } catch (err) {
        toast(err.message || 'Search failed', 'err');
      }
    };
  }

  // Drag & Drop Reordering in Apple Edit Mode
  if (state.editHome) {
    let dragInfo = null;
    appEl.querySelectorAll('[data-drag-kind]').forEach(item => {
      item.addEventListener('dragstart', () => {
        dragInfo = { kind: item.dataset.dragKind, id: item.dataset.dragId };
        item.classList.add('dragging');
      });
      item.addEventListener('dragover', (e) => {
        if (!dragInfo || dragInfo.kind !== item.dataset.dragKind || dragInfo.id === item.dataset.dragId) return;
        e.preventDefault();
        item.classList.add('drag-over');
      });
      item.addEventListener('dragleave', () => item.classList.remove('drag-over'));
      item.addEventListener('drop', async (e) => {
        e.preventDefault();
        item.classList.remove('drag-over');
        if (!dragInfo || dragInfo.kind !== item.dataset.dragKind || dragInfo.id === item.dataset.dragId) return;
        const list = dragInfo.kind === 'tile' ? state.layout.tiles : getActiveLayout().widgets;
        const from = list.indexOf(dragInfo.id);
        const to = list.indexOf(item.dataset.dragId);
        if (from >= 0 && to >= 0) {
          list.splice(from, 1);
          list.splice(to, 0, dragInfo.id);
          await saveLayout();
          render();
        }
      });
      item.addEventListener('dragend', () => {
        item.classList.remove('dragging');
        appEl.querySelectorAll('.drag-over').forEach(x => x.classList.remove('drag-over'));
        dragInfo = null;
      });
    });
  }

  appEl.querySelectorAll('[data-qr-which]').forEach(b => b.onclick = () => {
    state.qrModal = { which: b.dataset.qrWhich, showPass: false };
    render();
  });

  appEl.querySelectorAll('[data-vpn-engine]').forEach(b => b.onclick = () => {
    state.vpnEngineTab = b.dataset.vpnEngine;
    render();
  });

  appEl.querySelectorAll('[data-led-mode]').forEach(b => b.onclick = async () => {
    try {
      const res = await api.call('ledSet', { mode: b.dataset.ledMode, color: state.led.color, brightness: state.led.brightness });
      if (res.led) state.led = res.led;
      render();
    } catch (err) { toast(err.message, 'err'); }
  });

  appEl.querySelectorAll('[data-led-color]').forEach(b => b.onclick = async () => {
    try {
      const br = state.led.brightness === 0 ? 80 : state.led.brightness;
      const res = await api.call('ledSet', { mode: 'custom', color: b.dataset.ledColor, brightness: br });
      if (res.led) state.led = res.led;
      render();
    } catch (err) { toast(err.message, 'err'); }
  });

  const ledBright = document.getElementById('led-bright');
  if (ledBright) {
    ledBright.onchange = async () => {
      try {
        const res = await api.call('ledSet', { mode: state.led.mode === 'night' ? 'custom' : state.led.mode, color: state.led.color, brightness: Number(ledBright.value) });
        if (res.led) state.led = res.led;
        render();
      } catch (err) { toast(err.message, 'err'); }
    };
  }

  // WireGuard Drag & Drop
  const wgDz = document.getElementById('wg-dropzone');
  const wgFi = document.getElementById('wg-file-input');
  if (wgDz && wgFi) {
    const loadWg = (file) => {
      if (!file) return;
      const r = new FileReader();
      r.onload = () => {
        state.draftWg.content = String(r.result || '');
        state.draftWg.fileName = file.name;
        if (!state.draftWg.name) state.draftWg.name = file.name.replace(/\.conf$/i, '');
        render();
      };
      r.readAsText(file);
    };
    wgDz.onclick = () => wgFi.click();
    wgFi.onchange = () => loadWg(wgFi.files[0]);
    wgDz.ondragover = (e) => { e.preventDefault(); wgDz.classList.add('dragover'); };
    wgDz.ondragleave = () => wgDz.classList.remove('dragover');
    wgDz.ondrop = (e) => { e.preventDefault(); wgDz.classList.remove('dragover'); if (e.dataTransfer?.files?.[0]) loadWg(e.dataTransfer.files[0]); };
  }
  const wgName = document.getElementById('wg-name');
  if (wgName) wgName.oninput = () => { state.draftWg.name = wgName.value; };
  const wgForm = document.getElementById('wg-upload-form');
  if (wgForm) {
    wgForm.onsubmit = async (e) => {
      e.preventDefault();
      try {
        const res = await api.call('wgUpload', { name: state.draftWg.name || state.draftWg.fileName || 'WireGuard', content: state.draftWg.content });
        if (!res.ok) throw new Error(res.error || 'Failed');
        state.draftWg = { name: '', content: '', fileName: '' };
        toast(t('savedOk'));
        await refreshData(true);
      } catch (err) { toast(err.message, 'err'); }
    };
  }

  const sbForm = document.getElementById('sb-import-form');
  if (sbForm) {
    sbForm.onsubmit = async (e) => {
      e.preventDefault();
      try {
        const res = await api.call('sbImport', { name: document.getElementById('sb-name').value, uri: document.getElementById('sb-uri').value });
        if (!res.ok) throw new Error(res.error || 'Failed');
        toast(`${t('savedOk')} (${res.count})`);
        await refreshData(true);
      } catch (err) { toast(err.message, 'err'); }
    };
  }

  appEl.querySelectorAll('[data-timer-min]').forEach(b => b.onclick = async () => {
    try {
      const m = state.timerModal;
      await api.call('deviceSetTimer', { mac: m.mac, minutes: Number(b.dataset.timerMin), until_morning: false, nickname: '' });
      state.timerModal = null;
      toast(t('savedOk'));
      await refreshData(true);
    } catch (err) { toast(err.message, 'err'); }
  });

  appEl.querySelectorAll('[data-timer-morning]').forEach(b => b.onclick = async () => {
    try {
      const m = state.timerModal;
      await api.call('deviceSetTimer', { mac: m.mac, minutes: 0, until_morning: true, nickname: '' });
      state.timerModal = null;
      toast(t('savedOk'));
      await refreshData(true);
    } catch (err) { toast(err.message, 'err'); }
  });

  appEl.querySelectorAll('[data-uplink-mode]').forEach(b => b.onclick = () => {
    state.uplinkViewMode = b.dataset.uplinkMode;
    render();
  });

  appEl.querySelectorAll('[data-bypass-preset]').forEach(b => b.onclick = () => {
    const inp = document.getElementById('bypass-url');
    if (inp) inp.value = b.dataset.bypassPreset;
  });

  const upWanProto = document.getElementById('up-wan-proto');
  if (upWanProto) {
    upWanProto.onchange = () => {
      document.getElementById('up-wan-pppoe').style.display = upWanProto.value === 'pppoe' ? 'grid' : 'none';
      document.getElementById('up-wan-static').style.display = upWanProto.value === 'static' ? 'grid' : 'none';
    };
  }

  const upWiredForm = document.getElementById('uplink-wired-form');
  if (upWiredForm) {
    upWiredForm.onsubmit = async (e) => {
      e.preventDefault();
      try {
        const res = await api.call('uplinkUseWired', {
          proto: document.getElementById('up-wan-proto').value,
          username: document.getElementById('up-wan-user')?.value || '',
          password: document.getElementById('up-wan-pass')?.value || '',
          ipaddr: document.getElementById('up-wan-ip')?.value || '',
          netmask: document.getElementById('up-wan-mask')?.value || '255.255.255.0',
          gateway: document.getElementById('up-wan-gw')?.value || '',
          dns: document.getElementById('up-wan-dns')?.value || ''
        });
        if (!res.ok) throw new Error(res.error || 'Failed');
        toast(t('savedOk'));
        await refreshData(true);
      } catch (err) { toast(err.message, 'err'); }
    };
  }

  const upWifiForm = document.getElementById('uplink-wifi-form');
  if (upWifiForm) {
    upWifiForm.onsubmit = async (e) => {
      e.preventDefault();
      try {
        const res = await api.call('uplinkSaveWifi', {
          enabled: true,
          ssid: document.getElementById('up-wifi-ssid').value,
          password: document.getElementById('up-wifi-pass').value,
          band: document.getElementById('up-wifi-band').value,
          encryption: document.getElementById('up-wifi-enc').value
        });
        if (!res.ok) throw new Error(res.error || 'Failed');
        toast(t('wifiUplinkConnecting'));
        await refreshData(true);
      } catch (err) { toast(err.message, 'err'); }
    };
  }

  const bypassForm = document.getElementById('bypass-form');
  if (bypassForm) {
    bypassForm.onsubmit = async (e) => {
      e.preventDefault();
      try {
        const cats = Array.from(appEl.querySelectorAll('#bypass-cats-group [data-bypass-cat].active')).map(el => el.dataset.bypassCat);
        const res = await api.call('bypassSave', {
          enabled: document.getElementById('bypass-enabled').checked,
          url: document.getElementById('bypass-url').value,
          custom_text: document.getElementById('bypass-custom').value,
          categories: cats.join(',')
        });
        if (!res.ok) throw new Error(res.error || 'Failed');
        state.bypass = res.bypass;
        toast(t('savedOk'));
        await refreshData(true);
      } catch (err) { toast(err.message, 'err'); }
    };
  }

  appEl.querySelectorAll('[data-login-role]').forEach(b => b.onclick = () => {
    state.loginRole = b.dataset.loginRole === 'member' ? 'member' : 'admin';
    render();
  });

  const loginForm = document.getElementById('login-form');
  if (loginForm) {
    loginForm.onsubmit = async (e) => {
      e.preventDefault();
      try {
        const useMember = !!state.probe?.member_enabled && state.loginRole === 'member';
        await api.login(document.getElementById('login-pass').value, useMember ? 'user' : 'root');
        sessionStorage.removeItem('kayos_logged_out');
        state.role = useMember ? 'member' : 'admin';
        state.authed = true;
        state.tab = 'home';
        state.editHome = false;
        await refreshData(true);
      } catch {
        toast(t('loginError'), 'err');
      }
    };
  }

  const watchdogForm = document.getElementById('watchdog-form');
  if (watchdogForm) {
    watchdogForm.onsubmit = async (e) => {
      e.preventDefault();
      try {
        const auto_failover = !!document.getElementById('watchdog-failover')?.checked;
        const res = await api.call('watchdogSave', { enabled: !!state.watchdog?.enabled, auto_failover });
        if (res?.watchdog) state.watchdog = res.watchdog;
        toast(t('savedOk'));
        render();
      } catch (err) {
        toast(err.message || 'Error', 'err');
      }
    };
  }

  const backupInput = document.getElementById('backup-restore-input');
  if (backupInput) {
    backupInput.onchange = async () => {
      const file = backupInput.files?.[0];
      if (!file) return;
      if (!confirm(t('backupRestoreConfirm'))) { backupInput.value = ''; return; }
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const dataUrl = String(reader.result || '');
          const b64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
          const res = await api.call('systemBackupRestore', { data_b64: b64 });
          if (!res.ok) throw new Error(res.error || 'Restore failed');
          toast(t('backupRestoredOk'));
          await refreshData(true);
        } catch (err) {
          toast(err.message || 'Error', 'err');
        } finally {
          backupInput.value = '';
        }
      };
      reader.readAsDataURL(file);
    };
  }

  const memberForm = document.getElementById('member-form');
  if (memberForm) {
    memberForm.onsubmit = async (e) => {
      e.preventDefault();
      try {
        const enabled = !!document.getElementById('member-enabled')?.checked;
        const allow_vpn = !!document.getElementById('member-allow-vpn')?.checked;
        const allow_wifi_qr = !!document.getElementById('member-allow-qr')?.checked;
        const password = document.getElementById('member-pass')?.value || '';
        const res = await api.call('memberConfigSave', { enabled, password, allow_vpn, allow_wifi_qr });
        if (!res.ok) throw new Error(res.error || 'Error');
        if (res.member) state.memberCfg = res.member;
        state.probe = await api.probe().catch(() => state.probe);
        toast(t('memberSavedOk'));
        render();
      } catch (err) {
        toast(err.message || 'Error', 'err');
      }
    };
  }

  // OpenVPN Drag & Drop
  const dz = document.getElementById('ovpn-dropzone');
  const fi = document.getElementById('ovpn-file-input');
  if (dz && fi) {
    dz.onclick = () => fi.click();
    fi.onchange = () => loadOvpnFile(fi.files[0]);
    dz.ondragover = (e) => { e.preventDefault(); dz.classList.add('dragover'); };
    dz.ondragleave = () => dz.classList.remove('dragover');
    dz.ondrop = (e) => {
      e.preventDefault();
      dz.classList.remove('dragover');
      if (e.dataTransfer?.files?.[0]) loadOvpnFile(e.dataTransfer.files[0]);
    };
  }

  const ovpnName = document.getElementById('ovpn-name');
  const ovpnUser = document.getElementById('ovpn-user');
  const ovpnPass = document.getElementById('ovpn-pass');
  if (ovpnName) ovpnName.oninput = () => { state.draftOvpn.name = ovpnName.value; };
  if (ovpnUser) ovpnUser.oninput = () => { state.draftOvpn.username = ovpnUser.value; };
  if (ovpnPass) ovpnPass.oninput = () => { state.draftOvpn.password = ovpnPass.value; };

  const ovpnForm = document.getElementById('ovpn-upload-form');
  if (ovpnForm) {
    ovpnForm.onsubmit = async (e) => {
      e.preventDefault();
      try {
        const res = await api.call('vpnUpload', {
          name: state.draftOvpn.name || state.draftOvpn.fileName || 'OpenVPN',
          content: state.draftOvpn.content,
          username: state.draftOvpn.username || '',
          password: state.draftOvpn.password || ''
        });
        if (!res.ok) throw new Error(res.error || 'Upload failed');
        state.draftOvpn = { name: '', content: '', fileName: '', username: '', password: '' };
        toast(t('ovpnImported'));
        await refreshData(true);
      } catch (err) {
        toast(err.message, 'err');
      }
    };
  }

  const wifiForm = document.getElementById('wifi-form');
  if (wifiForm) {
    wifiForm.onsubmit = async (e) => {
      e.preventDefault();
      try {
        const res = await api.call('wifiSave', {
          enabled: document.getElementById('wifi-enabled').checked,
          ssid: document.getElementById('wifi-ssid').value,
          password: document.getElementById('wifi-pass').value,
          encryption: document.getElementById('wifi-enc').value,
          guest_enabled: document.getElementById('guest-enabled').checked,
          guest_ssid: document.getElementById('guest-ssid').value,
          guest_password: document.getElementById('guest-pass').value
        });
        if (!res.ok) throw new Error(res.error || 'Failed');
        toast(t('savedOk'));
        await refreshData(true);
      } catch (err) {
        toast(err.message, 'err');
      }
    };
  }

  const hnForm = document.getElementById('hostname-form');
  if (hnForm) {
    hnForm.onsubmit = async (e) => {
      e.preventDefault();
      try {
        const res = await api.call('systemSetHostname', { hostname: document.getElementById('sys-hostname').value });
        if (!res.ok) throw new Error(res.error || 'Failed');
        toast(t('savedOk'));
        await refreshData(true);
      } catch (err) { toast(err.message, 'err'); }
    };
  }

  const passForm = document.getElementById('pass-form');
  if (passForm) {
    passForm.onsubmit = async (e) => {
      e.preventDefault();
      try {
        const res = await api.call('systemSetPassword', { password: document.getElementById('sys-pass').value });
        if (!res.ok) throw new Error(res.error || 'Failed');
        document.getElementById('sys-pass').value = '';
        toast(t('savedOk'));
        await refreshData(true);
      } catch (err) { toast(err.message, 'err'); }
    };
  }

  const wanProto = document.getElementById('wan-proto');
  if (wanProto) {
    wanProto.onchange = () => {
      document.getElementById('wan-pppoe-fields').style.display = wanProto.value === 'pppoe' ? 'grid' : 'none';
      document.getElementById('wan-static-fields').style.display = wanProto.value === 'static' ? 'grid' : 'none';
    };
  }

  const wanForm = document.getElementById('wan-form');
  if (wanForm) {
    wanForm.onsubmit = async (e) => {
      e.preventDefault();
      try {
        const res = await api.call('wanSave', {
          proto: document.getElementById('wan-proto').value,
          username: document.getElementById('wan-user')?.value || '',
          password: document.getElementById('wan-pass')?.value || '',
          ipaddr: document.getElementById('wan-ip')?.value || '',
          netmask: document.getElementById('wan-mask')?.value || '255.255.255.0',
          gateway: document.getElementById('wan-gw')?.value || '',
          dns: document.getElementById('wan-dns')?.value || ''
        });
        if (!res.ok) throw new Error(res.error || 'Failed');
        toast(t('savedOk'));
        await refreshData(true);
      } catch (err) { toast(err.message, 'err'); }
    };
  }

  const editAuthForm = document.getElementById('edit-auth-form');
  if (editAuthForm) {
    editAuthForm.onsubmit = async (e) => {
      e.preventDefault();
      try {
        const res = await api.call('vpnUpdateAuth', {
          id: state.editAuthModal.id,
          username: document.getElementById('edit-auth-user').value,
          password: document.getElementById('edit-auth-pass').value
        });
        if (!res.ok) throw new Error(res.error || 'Failed');
        state.editAuthModal = null;
        toast(t('authUpdated'));
        await refreshData(true);
      } catch (err) { toast(err.message, 'err'); }
    };
  }

  const renameForm = document.getElementById('rename-form');
  if (renameForm) {
    renameForm.onsubmit = async (e) => {
      e.preventDefault();
      try {
        const res = await api.call('deviceUpdate', {
          mac: state.renameModal.mac,
          paused: state.renameModal.paused,
          nickname: document.getElementById('rename-input').value
        });
        if (!res.ok) throw new Error(res.error || 'Failed');
        state.renameModal = null;
        toast(t('savedOk'));
        await refreshData(true);
      } catch (err) { toast(err.message, 'err'); }
    };
  }

  const ASYNC_BTN_ACTIONS = new Set([
    'net-check', 'uplink-scan', 'bypass-update',
    'vpn-connect', 'vpn-disconnect', 'vpn-delete',
    'wg-connect', 'wg-disconnect', 'wg-delete',
    'sb-connect', 'sb-disconnect', 'sb-delete', 'sb-ping', 'sb-ping-all',
    'weather-refresh', 'rates-refresh', 'reboot', 'wiz-next', 'refresh-now', 'logout',
    'traffic-reset', 'backup-export', 'check-update', 'do-update'
  ]);

  appEl.querySelectorAll('[data-action]').forEach(el => {
    el.onclick = async () => {
      const act = el.dataset.action;
      const run = async () => {
        try {
        if (act === 'toggle-theme') {
          state.theme = state.theme === 'dark' ? 'light' : 'dark';
          localStorage.setItem('kayos_theme', state.theme);
          render();
        } else if (act === 'logout') {
          sessionStorage.setItem('kayos_logged_out', '1');
          api.clearSession();
          state.authed = false;
          state.role = 'admin';
          state.editHome = false;
          state.widgetGalleryOpen = false;
          state.probe = await api.probe().catch(() => state.probe);
          render();
        } else if (act === 'show-qr-member') {
          const wq = state.overview?.wifi_qr;
          if (wq) {
            state.qrModal = { which: 'home', ssid: wq.ssid, password: wq.password, encryption: wq.encryption, showPass: false };
            render();
          }
        } else if (act === 'member-toggle-vpn') {
          await runSwitchToggle(el, async (wantOn) => {
            if (wantOn) {
              const st = state.overview?.vpn || {};
              if (!(st.total_profiles > 0)) return { ok: false, errorMsg: t('vpnNeedProfile') };
              const res = await api.call('memberVpnToggle');
              if (!res?.ok) return { ok: false, errorMsg: res?.error || t('vpnNeedProfile') };
              await new Promise(r => setTimeout(r, 700));
              const ov = await api.call('memberOverview');
              const v = ov?.vpn || {};
              const alive = !!(v.connected || v.running || (v.engine === 'wireguard' && v.enabled));
              if (!alive) {
                if (v.enabled) await api.call('memberVpnToggle').catch(() => {});
                return { ok: false, errorMsg: t('vpnConnectFailed') };
              }
              toast(t('vpnConnecting'));
              return { ok: true };
            } else {
              const res = await api.call('memberVpnToggle');
              toast(t('vpnOff'));
              return { ok: res?.ok !== false, errorMsg: res?.error };
            }
          });
        } else if (act === 'goto-system') {
          state.tab = 'system';
          await refreshData(true);
        } else if (act === 'goto-uplink') {
          state.tab = 'uplink';
          await refreshData(true);
        } else if (act === 'refresh-now') {
          await refreshData(true);
        } else if (act === 'close-modal') {
          state.editAuthModal = null;
          state.renameModal = null;
          state.timerModal = null;
          state.schedModal = null;
          state.qrModal = null;
          state.bugModal.open = false;
          state.donateModal = false;
          render();
        } else if (act === 'open-bug') {
          state.bugModal.open = true;
          render();
        } else if (act === 'bug-copy-shot') {
          if (state.bugModal.file && navigator.clipboard && window.ClipboardItem) {
            try {
              const blob = state.bugModal.file;
              const pngBlob = blob.type === 'image/png' ? blob : await new Promise((resolve) => {
                const img = new Image();
                img.onload = () => {
                  const c = document.createElement('canvas');
                  c.width = img.width;
                  c.height = img.height;
                  c.getContext('2d').drawImage(img, 0, 0);
                  c.toBlob(resolve, 'image/png');
                };
                img.src = state.bugModal.previewUrl;
              });
              await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
              toast(t('bugCopiedShot'));
            } catch {
              toast(t('bugAttachNote'), 'err');
            }
          } else {
            toast(t('bugAttachNote'));
          }
        } else if (act === 'bug-send-mail' || act === 'bug-send-gmail') {
          const subj = `[KayOS Bug] ${state.bugModal.title || 'Issue Report'}`;
          const body = `${state.bugModal.desc || '(Describe the issue here)'}\n\n${buildDiagnosticsText()}`;
          if (act === 'bug-send-gmail') {
            const url = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(BUG_EMAIL)}&su=${encodeURIComponent(subj)}&body=${encodeURIComponent(body)}`;
            window.open(url, '_blank', 'noopener');
          } else {
            window.location.href = `mailto:${BUG_EMAIL}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(body)}`;
          }
        } else if (act === 'net-check') {
          state.netChecking = true;
          render();
          try {
            state.netInfo = await api.call('netCheck');
          } finally {
            state.netChecking = false;
            render();
          }
        } else if (act === 'show-qr-home') {
          if (!state.wifi) state.wifi = await api.call('wifiGet');
          state.qrModal = { which: 'home', showPass: false };
          render();
        } else if (act === 'show-qr-guest') {
          if (!state.wifi) state.wifi = await api.call('wifiGet');
          state.qrModal = { which: 'guest', showPass: false };
          render();
        } else if (act === 'qr-toggle-pass') {
          if (state.qrModal) {
            state.qrModal.showPass = !state.qrModal.showPass;
            render();
          }
        } else if (act === 'device-timer') {
          state.timerModal = { mac: el.dataset.mac, name: el.dataset.name };
          render();
        } else if (act === 'device-sched') {
          const mac = el.dataset.mac;
          const existing = (state.schedules?.devices || {})[mac];
          state.schedModal = {
            mac,
            name: el.dataset.name,
            enabled: existing ? !!existing.enabled : true,
            start: existing?.start || '23:00',
            end: existing?.end || '07:00',
            days: existing?.days || [0, 1, 2, 3, 4, 5, 6]
          };
          render();
        } else if (act === 'sched-delete-device') {
          if (state.schedModal) {
            const res = await api.call('scheduleDeleteDevice', { mac: state.schedModal.mac });
            if (res?.schedules) state.schedules = res.schedules;
            state.schedModal = null;
            toast(t('schedDeletedOk'));
            render();
          }
        } else if (act === 'wg-connect') {
          await api.call('wgConnect', { id: el.dataset.id });
          toast(t('vpnConnecting'));
          await refreshData(true);
        } else if (act === 'wg-disconnect') {
          await api.call('wgDisconnect');
          toast(t('vpnOff'));
          await refreshData(true);
        } else if (act === 'wg-delete') {
          if (!confirm(t('confirmDelete'))) return;
          await api.call('wgDelete', { id: el.dataset.id });
          toast(t('ovpnDeleted'));
          await refreshData(true);
        } else if (act === 'sb-ping') {
          const id = el.dataset.id;
          const res = await api.call('sbPing', { id });
          state.sbPings[id] = res.ping_ms ?? null;
          render();
        } else if (act === 'sb-connect') {
          await api.call('sbConnect', { id: el.dataset.id });
          toast(t('vpnConnecting'));
          await refreshData(true);
        } else if (act === 'sb-disconnect') {
          await api.call('sbDisconnect');
          toast(t('vpnOff'));
          await refreshData(true);
        } else if (act === 'sb-delete') {
          if (!confirm(t('confirmDelete'))) return;
          await api.call('sbDelete', { id: el.dataset.id });
          toast(t('ovpnDeleted'));
          await refreshData(true);
        } else if (act === 'open-donate') {
          state.donateModal = true;
          render();
        } else if (act === 'uplink-scan') {
          state.scanning = true;
          render();
          try {
            const res = await api.call('uplinkScan');
            state.scanResults = res.networks || [];
          } finally {
            state.scanning = false;
            render();
          }
        } else if (act === 'pick-wifi') {
          state.selectedWifi = {
            ssid: el.dataset.ssid || '',
            band: el.dataset.band || '2g',
            encryption: el.dataset.enc || 'psk2',
            password: state.selectedWifi.password || ''
          };
          render();
        } else if (act === 'bypass-update') {
          toast(t('refresh') + '...');
          const res = await api.call('bypassUpdate');
          if (!res.ok) throw new Error(res.error || 'Update failed');
          state.bypass = res.bypass;
          toast(t('bypassUpdatedOk'));
          await refreshData(true);
        } else if (act === 'open-wizard') {
          state.wizard = { open: true, step: 1 };
          await refreshData(true);
        } else if (act === 'close-wizard') {
          state.wizard.open = false;
          render();
        } else if (act === 'wiz-prev') {
          state.wizard.step = Math.max(1, state.wizard.step - 1);
          render();
        } else if (act === 'wiz-next') {
          if (state.wizard.step === 1) {
            const pw = document.getElementById('wiz-pass')?.value || '';
            if (pw.length >= 4) await api.call('systemSetPassword', { password: pw });
          } else if (state.wizard.step === 2) {
            const proto = document.getElementById('wiz-wan-proto')?.value || 'dhcp';
            await api.call('wanSave', { proto, username: '', password: '', ipaddr: '', netmask: '255.255.255.0', gateway: '', dns: '' });
          } else if (state.wizard.step === 3) {
            const ssid = document.getElementById('wiz-ssid')?.value || 'KayOS-WiFi';
            const wpass = document.getElementById('wiz-wpass')?.value || '';
            if (wpass.length >= 8) {
              await api.call('wifiSave', { enabled: true, ssid, password: wpass, encryption: 'psk2', guest_enabled: false, guest_ssid: 'KayOS-Guest', guest_password: '' });
            }
          }
          if (state.wizard.step >= 4) {
            state.wizard.open = false;
            toast(t('savedOk'));
            await refreshData(true);
          } else {
            state.wizard.step++;
            render();
          }
        } else if (act === 'wizard-goto-vpn') {
          state.wizard.open = false;
          state.tab = 'vpn';
          await refreshData(true);
        } else if (act === 'vpn-connect') {
          const res = await api.call('vpnConnect', { id: el.dataset.id });
          if (!res.ok) throw new Error(res.error || 'Failed');
          toast(t('vpnConnecting'));
          await refreshData(true);
        } else if (act === 'vpn-disconnect') {
          await api.call('vpnDisconnect');
          toast(t('vpnOff'));
          await refreshData(true);
        } else if (act === 'vpn-delete') {
          if (!confirm(t('confirmDelete'))) return;
          await api.call('vpnDelete', { id: el.dataset.id });
          toast(t('ovpnDeleted'));
          await refreshData(true);
        } else if (act === 'vpn-edit-auth') {
          state.editAuthModal = { id: el.dataset.id, name: el.dataset.name, username: el.dataset.user };
          render();
        } else if (act === 'toggle-killswitch') {
          await runSwitchToggle(el, async (wantOn) => {
            const res = await api.call('vpnSetKillSwitch', { enabled: wantOn });
            if (res?.ok === false) return { ok: false, errorMsg: res.error };
            toast(t('savedOk'));
            return { ok: true };
          });
        } else if (act === 'toggle-vpn-quick') {
          await runSwitchToggle(el, async (wantOn) => {
            if (wantOn) {
              const st = state.overview?.vpn || {};
              if (!(st.total_profiles > 0)) return { ok: false, errorMsg: t('vpnNeedProfile') };
              const res = await api.call('vpnQuickToggle');
              if (!res?.ok) return { ok: false, errorMsg: t('vpnNeedProfile') };
              await new Promise(r => setTimeout(r, 700));
              const ov = await api.call('overview');
              const v = ov?.vpn || {};
              const alive = !!(v.connected || v.running || (v.engine === 'wireguard' && v.enabled));
              if (!alive) {
                if (v.enabled) await api.call('vpnQuickToggle').catch(() => {});
                return { ok: false, errorMsg: t('vpnConnectFailed') };
              }
              toast(t('vpnConnecting'));
              return { ok: true };
            } else {
              const res = await api.call('vpnQuickToggle');
              toast(t('vpnOff'));
              return { ok: res?.ok !== false };
            }
          });
        } else if (act === 'toggle-bypass-quick') {
          await runSwitchToggle(el, async (wantOn) => {
            const bp = state.bypass || await api.call('bypassGet');
            const res = await api.call('bypassSave', { enabled: wantOn, url: bp.url || BYPASS_PRESETS[0].url, custom_text: bp.custom_text || '' });
            if (res?.bypass) state.bypass = res.bypass;
            if (res?.ok === false) return { ok: false, errorMsg: res.error };
            toast(t('savedOk'));
            return { ok: true };
          });
        } else if (act === 'toggle-night-quick') {
          await runSwitchToggle(el, async (wantOn) => {
            const res = await api.call('ledSet', { mode: wantOn ? 'night' : 'auto', color: state.led?.color || '#007aff', brightness: state.led?.brightness || 80 });
            if (res?.led) state.led = res.led;
            if (res?.ok === false) return { ok: false, errorMsg: res.error };
            return { ok: true };
          });
        } else if (act === 'toggle-wifi-quick') {
          await runSwitchToggle(el, async (wantOn) => {
            const w = state.wifi || await api.call('wifiGet');
            const res = await api.call('wifiSave', {
              enabled: wantOn,
              ssid: w.home.ssid,
              password: w.home.password || '',
              encryption: w.home.password && w.home.password.length >= 8 ? (w.home.encryption || 'psk2') : 'none',
              guest_enabled: !!w.guest.enabled,
              guest_ssid: w.guest.ssid || 'KayOS-Guest',
              guest_password: w.guest.password || ''
            });
            return { ok: res?.ok !== false, errorMsg: res?.error };
          });
        } else if (act === 'toggle-guest-quick') {
          await runSwitchToggle(el, async (wantOn) => {
            const w = state.wifi || await api.call('wifiGet');
            const res = await api.call('wifiSave', {
              enabled: !!w.home.enabled,
              ssid: w.home.ssid,
              password: w.home.password || '',
              encryption: w.home.password && w.home.password.length >= 8 ? (w.home.encryption || 'psk2') : 'none',
              guest_enabled: wantOn,
              guest_ssid: w.guest.ssid || 'KayOS-Guest',
              guest_password: w.guest.password || ''
            });
            return { ok: res?.ok !== false, errorMsg: res?.error };
          });
        } else if (act === 'copy-wifi') {
          const ssid = document.getElementById('wifi-ssid')?.value || '';
          const pass = document.getElementById('wifi-pass')?.value || '';
          await navigator.clipboard?.writeText(`Wi-Fi: ${ssid}\nPassword: ${pass}`);
          toast(t('copiedOk'));
        } else if (act === 'device-rename') {
          state.renameModal = { mac: el.dataset.mac, nickname: el.dataset.nick, paused: el.dataset.paused === '1' };
          render();
        } else if (act.startsWith('toggle-device:')) {
          const parts = act.split(':');
          const mac = parts.slice(1, 7).join(':');
          const dev = state.devices.find(x => x.mac === mac);
          if (dev) {
            await runSwitchToggle(el, async (wantOn) => {
              const res = await api.call('deviceUpdate', { mac, paused: !wantOn, nickname: dev.nickname || '' });
              return { ok: res?.ok !== false, errorMsg: res?.error };
            });
          }
        } else if (act === 'toggle-watchdog') {
          await runSwitchToggle(el, async (wantOn) => {
            const af = document.getElementById('watchdog-failover') ? !!document.getElementById('watchdog-failover').checked : (state.watchdog?.auto_failover !== false);
            const res = await api.call('watchdogSave', { enabled: wantOn, auto_failover: af });
            if (res?.watchdog) state.watchdog = res.watchdog;
            if (res?.ok === false) return { ok: false, errorMsg: res.error };
            toast(t('savedOk'));
            return { ok: true };
          });
        } else if (act === 'traffic-reset') {
          await api.call('trafficReset');
          toast(t('savedOk'));
          await refreshData(true);
        } else if (act.startsWith('device-route:')) {
          const rest = act.slice('device-route:'.length);
          const lastColon = rest.lastIndexOf(':');
          const mac = rest.slice(0, lastColon);
          const mode = rest.slice(lastColon + 1);
          const res = await api.call('deviceSetRoute', { mac, mode });
          if (!res.ok) throw new Error(res.error || 'Error');
          toast(t('savedOk'));
          await refreshData(true);
        } else if (act.startsWith('device-wake:')) {
          const mac = act.slice('device-wake:'.length);
          const res = await api.call('deviceWake', { mac });
          if (!res.ok) throw new Error(res.error || 'Wake failed');
          toast(t('wakeSent'));
        } else if (act === 'backup-export') {
          const res = await api.call('systemBackupExport');
          if (!res.ok || !res.data_b64) throw new Error(res.error || 'Backup failed');
          const bin = atob(res.data_b64);
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          const blob = new Blob([bytes], { type: 'application/gzip' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = res.filename || 'kayos-backup.tar.gz';
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          toast(t('savedOk'));
        } else if (act === 'backup-restore-pick') {
          document.getElementById('backup-restore-input')?.click();
        } else if (act === 'check-update') {
          state.updateInfo = await api.call('systemCheckUpdate');
          render();
        } else if (act === 'demo-luci-info') {
          toast(state.lang === 'fa' ? 'بخش Advanced KayOS (LuCI) روی روتر واقعی OpenWrt در دسترس است' : 'Advanced KayOS (LuCI) is available on a real OpenWrt router');
        } else if (act === 'do-update') {
          const res = await api.call('systemDoUpdate');
          if (!res.ok) throw new Error(res.error || 'Update failed');
          toast(t('updateStarting'));
        } else if (act === 'reboot') {
          if (!confirm(t('rebootConfirm'))) return;
          await api.call('systemReboot');
          toast('Rebooting...');
        } else if (act === 'home-edit-toggle') {
          state.editHome = !state.editHome;
          if (!state.editHome) await saveLayout();
          render();
        } else if (act === 'home-edit-done') {
          state.editHome = false;
          await saveLayout();
          toast(t('savedOk'));
          render();
        } else if (act === 'open-widget-gallery') {
          state.widgetGalleryOpen = true;
          render();
        } else if (act === 'close-widget-gallery') {
          state.widgetGalleryOpen = false;
          await saveLayout();
          render();
          loadExternalWidgets(false);
        } else if (act === 'home-layout-reset') {
          if (!confirm(t('resetConfirm'))) return;
          if (state.role === 'member') {
            const m = state.overview?.member || { allow_vpn: true, allow_wifi_qr: false };
            state.memberLayout = normalizeMemberLayout(DEFAULT_MEMBER_LAYOUT, !!m.allow_vpn, !!m.allow_wifi_qr);
          } else {
            state.layout = normalizeLayout(DEFAULT_LAYOUT);
          }
          await saveLayout();
          render();
          loadExternalWidgets(false);
        } else if (act.startsWith('gallery-toggle-tile:')) {
          const id = act.split(':')[1];
          const idx = state.layout.tiles.indexOf(id);
          if (idx >= 0) state.layout.tiles.splice(idx, 1);
          else state.layout.tiles.push(id);
          await saveLayout();
          render();
        } else if (act.startsWith('gallery-toggle-widget:')) {
          const id = act.split(':')[1];
          const lay = getActiveLayout();
          const idx = lay.widgets.indexOf(id);
          if (idx >= 0) lay.widgets.splice(idx, 1);
          else lay.widgets.push(id);
          await saveLayout();
          render();
          if (idx < 0) loadExternalWidgets(false);
        } else if (act.startsWith('edit-remove-tile:')) {
          const id = act.split(':')[1];
          state.layout.tiles = state.layout.tiles.filter(x => x !== id);
          await saveLayout();
          render();
        } else if (act.startsWith('edit-remove-widget:')) {
          const id = act.split(':')[1];
          const lay = getActiveLayout();
          lay.widgets = lay.widgets.filter(x => x !== id);
          await saveLayout();
          render();
        } else if (act.startsWith('edit-move-tile:')) {
          const [, id, dirStr] = act.split(':');
          const dir = Number(dirStr);
          const list = state.layout.tiles;
          const idx = list.indexOf(id);
          const target = idx + dir;
          if (idx >= 0 && target >= 0 && target < list.length) {
            list.splice(idx, 1);
            list.splice(target, 0, id);
            await saveLayout();
            render();
          }
        } else if (act.startsWith('edit-move-widget:')) {
          const [, id, dirStr] = act.split(':');
          const dir = Number(dirStr);
          const list = getActiveLayout().widgets;
          const idx = list.indexOf(id);
          const target = idx + dir;
          if (idx >= 0 && target >= 0 && target < list.length) {
            list.splice(idx, 1);
            list.splice(target, 0, id);
            await saveLayout();
            render();
          }
        } else if (act === 'weather-refresh') {
          await loadExternalWidgets(true);
        } else if (act === 'weather-city-toggle') {
          state.weatherEditOpen = !state.weatherEditOpen;
          state.weatherSearchResults = [];
          render();
        } else if (act.startsWith('weather-pick-city:')) {
          const idx = Number(act.split(':')[1]);
          const picked = state.weatherSearchResults[idx];
          if (picked) {
            getActiveLayout().weather = { city: picked.name, lat: picked.lat, lon: picked.lon };
            state.weatherEditOpen = false;
            state.weatherSearchResults = [];
            await saveLayout();
            render();
            await loadExternalWidgets(true);
          }
        } else if (act === 'rates-refresh') {
          await loadExternalWidgets(true);
        } else if (act.startsWith('quick-vpn-switch:')) {
          const parts = act.split(':');
          const engine = parts[1];
          const id = parts.slice(2).join(':');
          if (state.role === 'member') {
            const res = await api.call('memberVpnSwitch', { engine, id });
            if (!res.ok) throw new Error(res.error || t('memberNoVpnPerm'));
          } else {
            if (engine === 'openvpn') await api.call('vpnConnect', { id });
            else if (engine === 'wireguard') await api.call('wgConnect', { id });
            else if (engine === 'singbox') await api.call('sbConnect', { id });
          }
          toast(t('vpnConnecting'));
          await refreshData(true);
        }
        } catch (err) {
          toast(err.message || 'Error', 'err');
        }
      };
      if ((el.classList.contains('btn') || el.classList.contains('vpn-quick-chip')) && (ASYNC_BTN_ACTIONS.has(act) || act.startsWith('quick-vpn-switch:'))) {
        await withBtnLoading(el, run);
      } else {
        await run();
      }
    };
  });

  appEl.querySelectorAll('form').forEach(form => {
    if (!form.onsubmit) return;
    const orig = form.onsubmit;
    form.onsubmit = async (e) => {
      e.preventDefault();
      const btn = e.submitter || form.querySelector('button[type="submit"]');
      return withBtnLoading(btn, () => orig.call(form, e));
    };
  });
}

async function boot() {
  applyThemeAndLang();
  document.addEventListener('mouseover', (e) => {
    const btn = e.target.closest('.info-btn');
    if (btn) showTooltip(btn);
  });
  document.addEventListener('mouseout', (e) => {
    const btn = e.target.closest('.info-btn');
    if (btn && btn === activeTipBtn) hideTooltip();
  });
  document.addEventListener('focusin', (e) => {
    const btn = e.target.closest('.info-btn');
    if (btn) showTooltip(btn);
  });
  document.addEventListener('focusout', (e) => {
    if (e.target.closest('.info-btn')) hideTooltip();
  });
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.info-btn');
    if (btn) {
      e.preventDefault();
      e.stopPropagation();
      if (activeTipBtn === btn && tipEl.classList.contains('visible')) hideTooltip();
      else showTooltip(btn);
    } else {
      hideTooltip();
    }
  });
  window.addEventListener('scroll', hideTooltip, true);
  window.addEventListener('resize', hideTooltip);
  api.setAuthExpiredHandler(() => {
    state.authed = false;
    render();
  });

  await loadLocalePack(state.lang);

  try {
    state.probe = await api.probe();
  } catch (e) {
    console.error('probe failed', e);
  }

  // Try existing session or blank-password auto-login on fresh OpenWrt
  try {
    if (api.getSessionId() !== '00000000000000000000000000000000') {
      try {
        await api.call('overview');
        state.role = 'admin';
        api.setRole('admin');
        state.authed = true;
      } catch {
        await api.call('memberOverview');
        state.role = 'member';
        api.setRole('member');
        state.authed = true;
      }
    } else if ((api.isDemoMode() || (state.probe && state.probe.needs_password)) && !sessionStorage.getItem('kayos_logged_out')) {
      await api.login('', 'root');
      state.role = 'admin';
      state.authed = true;
    }
  } catch {
    api.clearSession();
    state.authed = false;
  }

  if (state.authed) {
    await refreshData(true);
  } else {
    render();
  }

  setInterval(() => {
    const active = document.activeElement;
    const isEditing = active && (active.tagName === 'INPUT' || active.tagName === 'SELECT' || active.tagName === 'TEXTAREA');
    if (state.authed && !isEditing && !state.editAuthModal && !state.renameModal && !state.timerModal && !state.schedModal && !state.wizard.open && !state.editHome && !state.widgetGalleryOpen && !state.weatherEditOpen) {
      refreshData(false);
    }
  }, 4000);

  // Lightweight 1-second live clock tick (mutates only textContent, zero full re-render)
  setInterval(() => {
    const timeEl = document.getElementById('kayos-live-clock');
    if (!timeEl) return;
    const ck = getClockParts(state.lang);
    timeEl.textContent = ck.time;
    const secEl = document.getElementById('kayos-live-sec');
    if (secEl) secEl.textContent = `:${ck.seconds}`;
  }, 1000);
}

boot();
