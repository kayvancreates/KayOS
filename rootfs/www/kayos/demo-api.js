/* KayOS Interactive Live Demo Backend (loaded ONLY on GitHub Pages / ?demo=1 — zero router footprint) */

const delay = (ms = 140) => new Promise(r => setTimeout(r, ms));

const demo = {
  hostname: 'KayOS-Demo',
  uptimeBase: Math.floor(Date.now() / 1000) - (3 * 86400 + 7 * 3600 + 22 * 60),
  rxBytes: 1842000000,
  txBytes: 312000000,
  wan: {
    up: true,
    proto: 'dhcp',
    ip: '192.168.1.105',
    gateway: '192.168.1.1',
    netmask: '255.255.255.0',
    dns: ['1.1.1.1', '8.8.8.8'],
    username: ''
  },
  uplink: {
    mode: 'wired',
    wwan: { up: false, ssid: '', ip: '', band: '5g', encryption: 'psk2' }
  },
  wifi: {
    home: { enabled: true, ssid: 'KayOS-Home-5G', password: 'kayos2026', encryption: 'psk2' },
    guest: { enabled: true, ssid: 'KayOS-Guest', password: '' }
  },
  vpn: {
    activeEngine: 'openvpn',
    activeId: 'germany-fra-01',
    enabled: true,
    killSwitch: false,
    lastEngine: 'openvpn',
    lastId: 'germany-fra-01',
    lastName: 'Germany-FRA-01',
    ovpn: [
      { id: 'germany-fra-01', name: 'Germany-FRA-01', has_auth: true, username: 'demo' },
      { id: 'netherlands-ams-02', name: 'Netherlands-AMS-02', has_auth: false, username: '' }
    ],
    wg: [
      { id: 'finland-hel-wg', name: 'Finland-HEL-WG', endpoint: '95.216.12.44:51820' }
    ],
    sb: [
      { id: 'tokyo-vless', name: 'Tokyo-VLESS-Reality', protocol: 'vless', server: 'jp1.example.net', port: 443 },
      { id: 'zurich-trojan', name: 'Zurich-Trojan-TLS', protocol: 'trojan', server: 'ch1.example.net', port: 443 },
      { id: 'frankfurt-hy2', name: 'Frankfurt-Hy2', protocol: 'hysteria2', server: 'de2.example.net', port: 8443 }
    ],
    logs: [
      '2026-12-31 18:10:02 [KayOS] OpenVPN 2.7.10 initialized (DCO ready)',
      '2026-12-31 18:10:03 [KayOS] Peer Connection Initiated with [AF_INET]185.220.101.14:1194',
      '2026-12-31 18:10:04 [KayOS] TUN/TAP device tun0 opened (10.8.0.14)',
      '2026-12-31 18:10:05 [KayOS] Zero-DNS-Leak enabled -> 1.1.1.1 / 8.8.8.8 via tun0',
      '2026-12-31 18:10:05 [KayOS] Initialization Sequence Completed'
    ]
  },
  bypass: {
    enabled: true,
    url: 'https://raw.githubusercontent.com/Chocolate4U/Iran-clash-rules/release/ircidr.txt',
    updated_at: Math.floor(Date.now() / 1000) - 3600,
    git_count: 2057,
    domain_count: 48210,
    has_nftset: true,
    categories: ['banking', 'streaming'],
    custom_text: 'digikala.com\nsnapp.ir\n',
    active_in_nft: true
  },
  dns: {
    profile: 'cloudflare',
    servers: []
  },
  schedules: {
    devices: {
      '3c:22:fb:0e:55:55': { enabled: true, start: '22:30', end: '07:00', days: [0, 1, 2, 3, 4, 5, 6] }
    },
    led_night: { enabled: true, start: '23:00', end: '07:00' }
  },
  watchdog: {
    enabled: false,
    auto_failover: true,
    fails: 0,
    last_ok: Math.floor(Date.now() / 1000) - 30,
    logs: ['[18:40:01] Watchdog ready (toggle ON to enable automatic failover)']
  },
  led: {
    mode: 'auto',
    color: '#007aff',
    brightness: 80,
    has_rgb: true,
    led_count: 3
  },
  member: {
    enabled: true,
    allow_vpn: true,
    allow_wifi_qr: true,
    has_password: true
  },
  devices: [
    { mac: 'a4:83:e7:21:9c:01', ip: '192.168.2.104', hostname: 'Kayvan-MacBook', nickname: "Kayvan's MacBook Pro", band: '5 GHz', signal: -48, online: true, paused: false, direct_bypass: false, vpn_mode: 'vpn', rx_bytes: 1975684956, tx_bytes: 284164096, pause_until: 0 },
    { mac: 'f0:18:98:4b:77:22', ip: '192.168.2.118', hostname: 'iPhone-16-Pro', nickname: 'iPhone 16 Pro', band: '5 GHz', signal: -52, online: true, paused: false, direct_bypass: false, vpn_mode: 'vpn', rx_bytes: 964689920, tx_bytes: 142606336, pause_until: 0 },
    { mac: '70:56:81:c9:11:33', ip: '192.168.2.125', hostname: 'Apple-TV-4K', nickname: 'Living Room Apple TV', band: 'Ethernet', signal: null, online: true, paused: false, direct_bypass: true, vpn_mode: 'direct', rx_bytes: 4423816314, tx_bytes: 118489088, pause_until: 0 },
    { mac: 'c8:63:f1:88:40:44', ip: '192.168.2.131', hostname: 'PS5-Console', nickname: 'PlayStation 5', band: 'Ethernet', signal: null, online: true, paused: false, direct_bypass: true, vpn_mode: 'direct', rx_bytes: 2845415833, tx_bytes: 215377510, pause_until: 0 },
    { mac: '3c:22:fb:0e:55:55', ip: '192.168.2.142', hostname: 'Kids-iPad', nickname: 'Kids iPad', band: '2.4 GHz', signal: -61, online: true, paused: false, direct_bypass: false, vpn_mode: 'vpn', rx_bytes: 412090368, tx_bytes: 48234496, pause_until: 0 }
  ],
  layout: null
};

function tickTraffic() {
  const downStep = Math.floor((8 + Math.random() * 24) * 500000);
  const upStep = Math.floor((2 + Math.random() * 7) * 500000);
  demo.rxBytes += downStep;
  demo.txBytes += upStep;
}

function getActiveVpnInfo() {
  const v = demo.vpn;
  const totalProfiles = v.ovpn.length + v.wg.length + v.sb.length;
  let activeName = '';
  if (v.enabled) {
    const src = v.activeEngine === 'wireguard' ? v.wg : (v.activeEngine === 'singbox' ? v.sb : v.ovpn);
    const found = src.find(p => p.id === v.activeId);
    activeName = found ? found.name : v.activeId;
  }
  return {
    enabled: v.enabled,
    running: v.enabled,
    connected: v.enabled,
    engine: v.enabled ? v.activeEngine : 'none',
    active_id: v.enabled ? v.activeId : '',
    active_name: activeName,
    tun_ip: v.enabled ? (v.activeEngine === 'wireguard' ? '10.66.66.2' : '10.8.0.14') : '',
    kill_switch: v.killSwitch,
    rx_bytes: demo.rxBytes,
    tx_bytes: demo.txBytes,
    total_profiles: totalProfiles,
    last_engine: v.lastEngine,
    last_id: v.lastId,
    last_name: v.lastName,
    installed: true,
    version: '2.7.10',
    logs: v.logs
  };
}

function listAllMemberVpns() {
  return [
    ...demo.vpn.ovpn.map(p => ({ engine: 'openvpn', tag: 'OVPN', id: p.id, name: p.name })),
    ...demo.vpn.wg.map(p => ({ engine: 'wireguard', tag: 'WG', id: p.id, name: p.name })),
    ...demo.vpn.sb.map(p => ({ engine: 'singbox', tag: 'V2Ray', id: p.id, name: p.name }))
  ];
}

function connectProfile(engine, id) {
  const src = engine === 'wireguard' ? demo.vpn.wg : (engine === 'singbox' ? demo.vpn.sb : demo.vpn.ovpn);
  const found = src.find(p => p.id === id);
  if (!found) return false;
  demo.vpn.activeEngine = engine;
  demo.vpn.activeId = id;
  demo.vpn.enabled = true;
  demo.vpn.lastEngine = engine;
  demo.vpn.lastId = id;
  demo.vpn.lastName = found.name;
  demo.vpn.logs.push(`[Demo] Connected ${engine.toUpperCase()} -> ${found.name}`);
  if (demo.vpn.logs.length > 14) demo.vpn.logs.shift();
  return true;
}

export async function demoProbe() {
  await delay(60);
  return {
    brand: 'KayOS',
    version: '1.4.2',
    hostname: demo.hostname,
    model: 'Google WiFi (Gale) • Live Demo',
    release: '25.12.7',
    needs_password: false,
    member_enabled: demo.member.enabled
  };
}

export async function demoLogin(password = '', username = 'root') {
  await delay(180);
  const role = username === 'user' ? 'member' : 'admin';
  return {
    ubus_rpc_session: 'demo-session-' + role,
    role
  };
}

export async function demoCall(method, params = {}, role = 'admin') {
  await delay(method === 'overview' || method === 'memberOverview' ? 70 : 180);
  const nowSec = Math.floor(Date.now() / 1000);

  if (method === 'probe') return demoProbe();

  if (method === 'overview') {
    tickTraffic();
    return {
      system: {
        hostname: demo.hostname,
        model: 'Google WiFi (Gale) • Live Demo',
        release: '25.12.7',
        kernel: '6.12.122',
        uptime: nowSec - demo.uptimeBase,
        mem_total: 512 * 1024 * 1024,
        mem_available: 392 * 1024 * 1024,
        storage_total: 3686 * 1024 * 1024,
        storage_free: 3510 * 1024 * 1024,
        needs_password: false,
        version: '1.4.2'
      },
      wan: { ...demo.wan, rx_bytes: demo.rxBytes, tx_bytes: demo.txBytes },
      lan: { ip: '192.168.2.1', netmask: '255.255.255.0' },
      uplink: { mode: demo.uplink.mode, wan: { up: demo.wan.up, ip: demo.wan.ip }, wwan: demo.uplink.wwan },
      vpn: getActiveVpnInfo(),
      wifi: {
        enabled: demo.wifi.home.enabled,
        ssid: demo.wifi.home.ssid,
        guest_enabled: demo.wifi.guest.enabled,
        guest_ssid: demo.wifi.guest.ssid
      },
      bypass: { ...demo.bypass },
      led: { ...demo.led },
      devices_online: demo.devices.filter(d => d.online && !d.paused).length
    };
  }

  if (method === 'memberOverview') {
    tickTraffic();
    return {
      system: { hostname: demo.hostname, model: 'Google WiFi (Gale) • Live Demo', release: '25.12.7', uptime: nowSec - demo.uptimeBase, version: '1.4.2' },
      wan: { up: demo.wan.up, proto: demo.wan.proto, rx_bytes: demo.rxBytes, tx_bytes: demo.txBytes },
      vpn: getActiveVpnInfo(),
      devices_online: demo.devices.filter(d => d.online && !d.paused).length,
      member: { allow_vpn: demo.member.allow_vpn, allow_wifi_qr: demo.member.allow_wifi_qr },
      wifi_qr: demo.member.allow_wifi_qr ? { ...demo.wifi.home } : null
    };
  }

  if (method === 'memberVpnList') {
    return { ok: demo.member.allow_vpn, profiles: demo.member.allow_vpn ? listAllMemberVpns() : [] };
  }
  if (method === 'memberVpnToggle' || method === 'vpnQuickToggle') {
    if (method === 'memberVpnToggle' && !demo.member.allow_vpn) return { ok: false, error: 'VPN control disabled' };
    if (demo.vpn.enabled) {
      demo.vpn.enabled = false;
      return { ok: true, action: 'disconnected' };
    }
    const ok = connectProfile(demo.vpn.lastEngine, demo.vpn.lastId);
    return ok ? { ok: true, action: 'connected' } : { ok: false, error: 'no_profiles' };
  }
  if (method === 'memberVpnSwitch') {
    if (!demo.member.allow_vpn) return { ok: false, error: 'VPN control disabled' };
    return { ok: connectProfile(params.engine, params.id) };
  }

  if (method === 'vpnList') return { status: getActiveVpnInfo(), profiles: demo.vpn.ovpn };
  if (method === 'vpnConnect') return { ok: connectProfile('openvpn', params.id), status: getActiveVpnInfo() };
  if (method === 'vpnDisconnect') { demo.vpn.enabled = false; return { ok: true, status: getActiveVpnInfo() }; }
  if (method === 'vpnUpload') {
    const id = String(params.name || 'custom-ovpn').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').slice(0, 32) || 'profile';
    demo.vpn.ovpn.push({ id, name: params.name || id, has_auth: !!(params.username), username: params.username || '' });
    return { ok: true, id };
  }
  if (method === 'vpnDelete') {
    demo.vpn.ovpn = demo.vpn.ovpn.filter(p => p.id !== params.id);
    if (demo.vpn.activeId === params.id) demo.vpn.enabled = false;
    return { ok: true };
  }
  if (method === 'vpnSetAuth') {
    const p = demo.vpn.ovpn.find(x => x.id === params.id);
    if (p) { p.username = params.username || ''; p.has_auth = !!p.username; }
    return { ok: true };
  }
  if (method === 'vpnSetKillSwitch') { demo.vpn.killSwitch = !!params.enabled; return { ok: true, status: getActiveVpnInfo() }; }

  if (method === 'wgList') return { installed: true, enabled: demo.vpn.enabled && demo.vpn.activeEngine === 'wireguard', active_id: demo.vpn.activeId, profiles: demo.vpn.wg };
  if (method === 'wgConnect') return { ok: connectProfile('wireguard', params.id) };
  if (method === 'wgDisconnect') { demo.vpn.enabled = false; return { ok: true }; }
  if (method === 'wgAdd') {
    const id = 'wg-' + (demo.vpn.wg.length + 1);
    demo.vpn.wg.push({ id, name: params.name || id, endpoint: '198.51.100.10:51820' });
    return { ok: true };
  }
  if (method === 'wgDelete') { demo.vpn.wg = demo.vpn.wg.filter(p => p.id !== params.id); return { ok: true }; }

  if (method === 'sbList') return { installed: true, enabled: demo.vpn.enabled && demo.vpn.activeEngine === 'singbox', active_id: demo.vpn.activeId, profiles: demo.vpn.sb, logs: ['[Demo] sing-box 1.13.21 ready'] };
  if (method === 'sbConnect') return { ok: connectProfile('singbox', params.id) };
  if (method === 'sbDisconnect') { demo.vpn.enabled = false; return { ok: true }; }
  if (method === 'sbImport') {
    const id = 'sb-' + (demo.vpn.sb.length + 1);
    demo.vpn.sb.push({ id, name: params.name || 'Imported-V2Ray', protocol: 'vless', server: 'edge.example.net', port: 443 });
    return { ok: true, added: 1 };
  }
  if (method === 'sbDelete') { demo.vpn.sb = demo.vpn.sb.filter(p => p.id !== params.id); return { ok: true }; }
  if (method === 'sbPing') return { ok: true, ms: Math.floor(32 + Math.random() * 55) };

  if (method === 'bypassGet') return { ...demo.bypass, categories: [...demo.bypass.categories] };
  if (method === 'bypassSave') {
    demo.bypass.enabled = !!params.enabled;
    demo.bypass.active_in_nft = !!params.enabled;
    if (params.url) demo.bypass.url = params.url;
    if (params.custom_text !== undefined) demo.bypass.custom_text = params.custom_text;
    if (params.categories !== undefined) {
      demo.bypass.categories = String(params.categories || '').split(',').map(s => s.trim()).filter(Boolean);
    }
    return { ok: true, bypass: { ...demo.bypass, categories: [...demo.bypass.categories] } };
  }
  if (method === 'bypassUpdate') {
    demo.bypass.updated_at = nowSec;
    return { ok: true, bypass: { ...demo.bypass } };
  }

  if (method === 'watchdogGet') return { ok: true, watchdog: { ...demo.watchdog } };
  if (method === 'watchdogSave') {
    demo.watchdog.enabled = !!params.enabled;
    demo.watchdog.auto_failover = !!params.auto_failover;
    return { ok: true, watchdog: { ...demo.watchdog } };
  }

  if (method === 'ledSet') {
    if (params.mode) demo.led.mode = params.mode;
    if (params.color) demo.led.color = params.color;
    if (params.brightness !== undefined) demo.led.brightness = Number(params.brightness);
    return { ok: true, led: { ...demo.led } };
  }

  if (method === 'netCheck') {
    await delay(280);
    return demo.vpn.enabled
      ? { reachable: true, ping_ms: 42, country: 'Germany', country_code: 'DE', ip: '185.220.101.14' }
      : { reachable: true, ping_ms: 19, country: 'Iran', country_code: 'IR', ip: '5.160.12.88' };
  }

  if (method === 'uplinkGet') return { mode: demo.uplink.mode, wan: { up: demo.wan.up, ip: demo.wan.ip }, wwan: demo.uplink.wwan };
  if (method === 'uplinkScan') {
    await delay(350);
    return {
      ok: true,
      networks: [
        { ssid: 'Home-Fiber-5G', band: '5g', signal: -46, encryption: 'psk2' },
        { ssid: "Kayvan's iPhone", band: '5g', signal: -54, encryption: 'sae-mixed' },
        { ssid: 'Office-WiFi', band: '2g', signal: -67, encryption: 'psk2' }
      ]
    };
  }
  if (method === 'uplinkSaveWifi') {
    demo.uplink.mode = params.enabled ? 'wifi' : 'wired';
    demo.uplink.wwan = { up: !!params.enabled, ssid: params.ssid || '', ip: '172.20.10.4', band: params.band || '5g', encryption: params.encryption || 'psk2' };
    return { ok: true, uplink: { mode: demo.uplink.mode, wan: { up: demo.wan.up, ip: demo.wan.ip }, wwan: demo.uplink.wwan } };
  }
  if (method === 'uplinkUseWired') {
    demo.uplink.mode = 'wired';
    demo.wan.proto = params.proto || 'dhcp';
    return { ok: true, uplink: { mode: 'wired', wan: { up: true, ip: demo.wan.ip }, wwan: { up: false } } };
  }

  if (method === 'wifiGet') return { home: { ...demo.wifi.home }, guest: { ...demo.wifi.guest } };
  if (method === 'wifiSave') {
    demo.wifi.home.enabled = !!params.enabled;
    if (params.ssid) demo.wifi.home.ssid = params.ssid;
    if (params.password !== undefined) demo.wifi.home.password = params.password;
    if (params.encryption) demo.wifi.home.encryption = params.encryption;
    return { ok: true };
  }
  if (method === 'guestSave') {
    const gp = params.password || '';
    if (gp.length > 0 && gp.length < 8) {
      return { ok: false, error: 'Guest password must be at least 8 characters (or empty for an open network)' };
    }
    demo.wifi.guest = { enabled: !!params.enabled, ssid: params.ssid || 'KayOS-Guest', password: gp };
    return { ok: true };
  }

  if (method === 'devicesList') {
    return { devices: demo.devices.map(d => ({ ...d, display_name: d.nickname || d.hostname || d.ip || d.mac })) };
  }
  if (method === 'deviceUpdate') {
    const d = demo.devices.find(x => x.mac === params.mac);
    if (d) {
      d.paused = !!params.paused;
      d.vpn_mode = d.paused ? 'paused' : (d.direct_bypass ? 'direct' : 'vpn');
      if (params.nickname !== undefined) d.nickname = params.nickname;
    }
    return { ok: true };
  }
  if (method === 'deviceSetRoute') {
    const d = demo.devices.find(x => x.mac === params.mac);
    if (d) {
      d.vpn_mode = params.mode;
      d.paused = params.mode === 'paused';
      d.direct_bypass = params.mode === 'direct';
      if (!d.paused) d.pause_until = 0;
    }
    return { ok: true };
  }
  if (method === 'deviceSetTimer') {
    const d = demo.devices.find(x => x.mac === params.mac);
    if (d) {
      if (params.minutes === 0 && !params.until_morning) { d.paused = false; d.vpn_mode = d.direct_bypass ? 'direct' : 'vpn'; d.pause_until = 0; }
      else { d.paused = true; d.vpn_mode = 'paused'; d.pause_until = nowSec + (params.until_morning ? 28800 : (Number(params.minutes || 60) * 60)); }
    }
    return { ok: true };
  }
  if (method === 'deviceWake') return { ok: true };
  if (method === 'trafficReset') {
    demo.devices.forEach(d => { d.rx_bytes = 0; d.tx_bytes = 0; });
    return { ok: true };
  }

  if (method === 'wanGet') return { ...demo.wan };
  if (method === 'wanSave') { demo.wan.proto = params.proto || 'dhcp'; return { ok: true }; }
  if (method === 'systemSetHostname') { demo.hostname = params.hostname || 'KayOS-Demo'; return { ok: true }; }
  if (method === 'systemSetPassword') return { ok: true };
  if (method === 'systemReboot') return { ok: true };

  if (method === 'memberConfigGet') return { ok: true, member: { ...demo.member } };
  if (method === 'memberConfigSave') {
    demo.member.enabled = !!params.enabled;
    demo.member.allow_vpn = !!params.allow_vpn;
    demo.member.allow_wifi_qr = !!params.allow_wifi_qr;
    return { ok: true, member: { ...demo.member } };
  }

  if (method === 'uiLayoutGet') return { ok: true, layout: demo.layout };
  if (method === 'uiLayoutSave') {
    try { demo.layout = JSON.parse(params.layout || 'null'); } catch {}
    return { ok: true, layout: demo.layout };
  }

  if (method === 'systemBackupExport') {
    return { ok: true, filename: 'kayos-demo-backup.tar.gz', data_b64: btoa('KayOS Demo Backup Archive') };
  }
  if (method === 'systemBackupRestore') return { ok: true };
  if (method === 'systemCheckUpdate') {
    return { ok: true, local_version: '1.4.2', remote_version: '1.4.2', remote_msg: 'v1.4.2', update_available: false };
  }
  if (method === 'systemDoUpdate') return { ok: true };

  if (method === 'dnsGet') {
    return { ok: true, dns: { profile: demo.dns.profile, servers: [...demo.dns.servers], vpn_override: demo.vpn.enabled } };
  }
  if (method === 'dnsSave') {
    demo.dns.profile = params.profile || 'auto';
    demo.dns.servers = String(params.servers || '').split(/[\s,]+/).filter(Boolean);
    return { ok: true, dns: { profile: demo.dns.profile, servers: [...demo.dns.servers], vpn_override: demo.vpn.enabled } };
  }
  if (method === 'schedulesGet') {
    return { ok: true, schedules: JSON.parse(JSON.stringify(demo.schedules)) };
  }
  if (method === 'scheduleSaveDevice') {
    const mac = String(params.mac || '').toLowerCase();
    const days = String(params.days || '0,1,2,3,4,5,6').split(',').map(Number).filter(n => !isNaN(n));
    demo.schedules.devices[mac] = { enabled: !!params.enabled, start: params.start || '23:00', end: params.end || '07:00', days };
    return { ok: true, schedules: JSON.parse(JSON.stringify(demo.schedules)) };
  }
  if (method === 'scheduleDeleteDevice') {
    const mac = String(params.mac || '').toLowerCase();
    delete demo.schedules.devices[mac];
    return { ok: true, schedules: JSON.parse(JSON.stringify(demo.schedules)) };
  }
  if (method === 'scheduleSaveLed') {
    demo.schedules.led_night = { enabled: !!params.enabled, start: params.start || '23:00', end: params.end || '07:00' };
    return { ok: true, schedules: JSON.parse(JSON.stringify(demo.schedules)) };
  }

  return { ok: true };
}
