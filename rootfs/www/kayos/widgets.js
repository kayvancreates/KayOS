/* KayOS Live & Offline Home Widgets Engine (zero dependencies, CORS-safe, offline-cached) */

export const ALL_TILES = ['vpn', 'wifi', 'guest', 'bypass', 'night', 'killswitch', 'reboot'];
export const ALL_WIDGETS = ['clock', 'weather', 'rates', 'vpn_switcher', 'devices', 'ping', 'led', 'qr_mini', 'health'];
export const MEMBER_WIDGETS = ['clock', 'weather', 'rates', 'ping', 'vpn_switcher', 'qr_mini'];

export const DEFAULT_LAYOUT = {
  tiles: ['vpn', 'wifi', 'guest', 'bypass'],
  widgets: ['clock', 'weather', 'rates', 'vpn_switcher', 'health'],
  weather: { city: 'Tehran', lat: 35.6944, lon: 51.4215 }
};

export const DEFAULT_MEMBER_LAYOUT = {
  widgets: ['clock', 'weather', 'rates', 'ping', 'vpn_switcher'],
  weather: { city: 'Tehran', lat: 35.6944, lon: 51.4215 }
};

export function normalizeMemberLayout(raw, allowVpn = true, allowWifiQr = false) {
  const src = (raw && typeof raw === 'object') ? raw : {};
  const allowed = MEMBER_WIDGETS.filter(id => {
    if (id === 'vpn_switcher' && !allowVpn) return false;
    if (id === 'qr_mini' && !allowWifiQr) return false;
    return true;
  });
  const base = Array.isArray(src.widgets) ? src.widgets : DEFAULT_MEMBER_LAYOUT.widgets;
  const widgets = [];
  for (const id of base) {
    if (allowed.includes(id) && !widgets.includes(id)) widgets.push(id);
  }
  const w = (src.weather && typeof src.weather === 'object' && Number.isFinite(Number(src.weather.lat)) && Number.isFinite(Number(src.weather.lon)))
    ? { city: String(src.weather.city || 'Tehran').slice(0, 48), lat: Number(src.weather.lat), lon: Number(src.weather.lon) }
    : { ...DEFAULT_MEMBER_LAYOUT.weather };
  return { widgets, weather: w };
}

export function normalizeLayout(raw) {
  const src = (raw && typeof raw === 'object') ? raw : {};
  const uniq = (arr, allowed) => {
    const out = [];
    for (const id of arr) {
      if (allowed.includes(id) && !out.includes(id)) out.push(id);
    }
    return out;
  };
  const tiles = Array.isArray(src.tiles) ? uniq(src.tiles, ALL_TILES) : [...DEFAULT_LAYOUT.tiles];
  const widgets = Array.isArray(src.widgets) ? uniq(src.widgets, ALL_WIDGETS) : [...DEFAULT_LAYOUT.widgets];
  const w = (src.weather && typeof src.weather === 'object' && Number.isFinite(Number(src.weather.lat)) && Number.isFinite(Number(src.weather.lon)))
    ? { city: String(src.weather.city || 'Tehran').slice(0, 48), lat: Number(src.weather.lat), lon: Number(src.weather.lon) }
    : { ...DEFAULT_LAYOUT.weather };
  return { tiles, widgets, weather: w };
}

export function getClockParts(lang = 'fa', now = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  const h = now.getHours();
  const time = `${pad(h)}:${pad(now.getMinutes())}`;
  const seconds = pad(now.getSeconds());
  let greetingKey = 'greetNight';
  if (h >= 5 && h < 12) greetingKey = 'greetMorning';
  else if (h >= 12 && h < 17) greetingKey = 'greetAfternoon';
  else if (h >= 17 && h < 21) greetingKey = 'greetEvening';

  let dateStr = '';
  let weekday = '';
  let altDateStr = '';
  try {
    if (lang === 'fa') {
      weekday = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { weekday: 'long' }).format(now);
      dateStr = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { day: 'numeric', month: 'long', year: 'numeric' }).format(now);
      altDateStr = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(now);
    } else {
      weekday = new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(now);
      dateStr = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric' }).format(now);
      altDateStr = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { day: 'numeric', month: 'short', year: 'numeric' }).format(now);
    }
  } catch {
    dateStr = now.toDateString();
  }
  return { time, seconds, dateStr, weekday, greetingKey, altDateStr };
}

export function wmoInfo(code, lang = 'fa') {
  const c = Number(code);
  const fa = lang === 'fa';
  if (c === 0) return { icon: '☀️', label: fa ? 'آفتابی و صاف' : 'Clear Sky' };
  if (c === 1) return { icon: '🌤️', label: fa ? 'بیشتر صاف' : 'Mainly Clear' };
  if (c === 2) return { icon: '⛅', label: fa ? 'نیمه‌ابری' : 'Partly Cloudy' };
  if (c === 3) return { icon: '☁️', label: fa ? 'ابری' : 'Overcast' };
  if (c === 45 || c === 48) return { icon: '🌫️', label: fa ? 'مه‌آلود' : 'Foggy' };
  if (c >= 51 && c <= 57) return { icon: '🌦️', label: fa ? 'نم‌نم باران' : 'Drizzle' };
  if ((c >= 61 && c <= 67) || (c >= 80 && c <= 82)) return { icon: '🌧️', label: fa ? 'بارانی' : 'Rain' };
  if ((c >= 71 && c <= 77) || (c >= 85 && c <= 86)) return { icon: '❄️', label: fa ? 'برفی' : 'Snow' };
  if (c >= 95) return { icon: '⛈️', label: fa ? 'رعدوبرق' : 'Thunderstorm' };
  return { icon: '🌤️', label: fa ? 'معمولی' : 'Fair' };
}

async function fetchJsonWithTimeout(url, timeoutMs = 7000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchWeather(weatherCfg, force = false) {
  const cfg = weatherCfg || DEFAULT_LAYOUT.weather;
  const key = `${cfg.lat},${cfg.lon}`;
  const cacheKey = 'kayos_weather_cache';
  let cached = null;
  try {
    const raw = JSON.parse(localStorage.getItem(cacheKey) || 'null');
    if (raw && raw.key === key) cached = raw;
  } catch {}

  if (!force && cached && (Date.now() - cached.updatedAt) < 15 * 60 * 1000) {
    return { ...cached, stale: false };
  }

  const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(cfg.lat)}&longitude=${encodeURIComponent(cfg.lon)}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=1`;
  try {
    const data = await fetchJsonWithTimeout(url, 7000);
    const cur = data.current || {};
    const daily = data.daily || {};
    const payload = {
      ok: true,
      key,
      city: cfg.city || 'Tehran',
      temp: Math.round(Number(cur.temperature_2m ?? 0)),
      feels: Math.round(Number(cur.apparent_temperature ?? cur.temperature_2m ?? 0)),
      humidity: Math.round(Number(cur.relative_humidity_2m ?? 0)),
      wind: Math.round(Number(cur.wind_speed_10m ?? 0)),
      code: Number(cur.weather_code ?? 0),
      hi: daily.temperature_2m_max ? Math.round(Number(daily.temperature_2m_max[0])) : null,
      lo: daily.temperature_2m_min ? Math.round(Number(daily.temperature_2m_min[0])) : null,
      updatedAt: Date.now(),
      stale: false
    };
    try { localStorage.setItem(cacheKey, JSON.stringify(payload)); } catch {}
    return payload;
  } catch {
    if (cached) return { ...cached, stale: true };
    return { ok: false, city: cfg.city || 'Tehran' };
  }
}

export async function searchWeatherCity(query) {
  const q = String(query || '').trim();
  if (q.length < 2) return [];
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=5&language=en&format=json`;
  const data = await fetchJsonWithTimeout(url, 7000);
  return (data.results || []).map(r => ({
    name: r.name,
    country: r.country || r.country_code || '',
    admin1: r.admin1 || '',
    lat: Number(r.latitude),
    lon: Number(r.longitude)
  }));
}

export async function fetchRates(force = false) {
  const cacheKey = 'kayos_rates_cache';
  let cached = null;
  try {
    cached = JSON.parse(localStorage.getItem(cacheKey) || 'null');
  } catch {}

  if (!force && cached && cached.ok && (Date.now() - cached.updatedAt) < 2 * 60 * 1000) {
    return { ...cached, stale: false };
  }

  const [nobRes, cgRes] = await Promise.allSettled([
    fetchJsonWithTimeout('https://apiv2.nobitex.ir/market/stats?srcCurrency=usdt,btc,eth,paxg&dstCurrency=rls', 7000),
    fetchJsonWithTimeout('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,tether-gold&vs_currencies=usd&include_24hr_change=true', 7000)
  ]);

  const out = {
    ok: false,
    usdt_toman: null,
    usdt_change: null,
    gold18_toman: null,
    gold_change: null,
    gold_oz_usd: null,
    gold_oz_change: null,
    btc_usd: null,
    btc_change: null,
    eth_usd: null,
    eth_change: null,
    updatedAt: Date.now(),
    stale: false
  };

  if (nobRes.status === 'fulfilled' && nobRes.value?.stats) {
    const s = nobRes.value.stats;
    if (s['usdt-rls']?.latest) {
      out.usdt_toman = Math.round(Number(s['usdt-rls'].latest) / 10);
      out.usdt_change = Number(s['usdt-rls'].dayChange || 0);
      out.ok = true;
    }
    if (s['paxg-rls']?.latest) {
      const ozToman = Number(s['paxg-rls'].latest) / 10;
      out.gold18_toman = Math.round((ozToman / 31.1035) * 0.75);
      out.gold_change = Number(s['paxg-rls'].dayChange || 0);
      out.ok = true;
    }
  }

  if (cgRes.status === 'fulfilled' && cgRes.value) {
    const g = cgRes.value;
    if (g.bitcoin?.usd) {
      out.btc_usd = Math.round(Number(g.bitcoin.usd));
      out.btc_change = Number(g.bitcoin.usd_24h_change || 0);
      out.ok = true;
    }
    if (g.ethereum?.usd) {
      out.eth_usd = Math.round(Number(g.ethereum.usd));
      out.eth_change = Number(g.ethereum.usd_24h_change || 0);
      out.ok = true;
    }
    if (g['tether-gold']?.usd) {
      out.gold_oz_usd = Math.round(Number(g['tether-gold'].usd));
      out.gold_oz_change = Number(g['tether-gold'].usd_24h_change || 0);
      out.ok = true;
    }
  }

  if (out.ok) {
    try { localStorage.setItem(cacheKey, JSON.stringify(out)); } catch {}
    return out;
  }
  if (cached && cached.ok) return { ...cached, stale: true };
  return { ok: false };
}
