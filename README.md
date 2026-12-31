<div align="center">

<img src="rootfs/www/kayos/favicon.svg" width="84" height="84" alt="KayOS Logo" />

# KayOS

### The Modern Glass Daily OS for OpenWrt Routers

**Your router shouldn't feel like a 2004 enterprise firewall.**  
KayOS transforms any OpenWrt router into a calm, ultra-fast, offline-first **Modern Glass Daily Hub** — built natively on `uhttpd`, `ubus`, and `rpcd-mod-ucode` with zero Node.js, Python, or Docker overhead.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Try%20Interactive%20UI-007AFF?style=for-the-badge)](https://kayvancreates.github.io/KayOS/)
[![CI](https://img.shields.io/github/actions/workflow/status/kayvancreates/KayOS/ci.yml?style=for-the-badge&label=CI)](https://github.com/kayvancreates/KayOS/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/kayvancreates/KayOS?style=for-the-badge&color=5856D6)](https://github.com/kayvancreates/KayOS/releases)
[![OpenWrt](https://img.shields.io/badge/OpenWrt-24.10%20%7C%2025.12%2B-34C759?style=for-the-badge)](https://openwrt.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-ff9500?style=for-the-badge)](LICENSE)

<br />

### ✨ [Launch Interactive Live Demo (No Router Required) ↗](https://kayvancreates.github.io/KayOS/)
*Test Dark/Light mode, 5 Custom Accent Colors, Persian RTL / English / Turkish locales, Smart DNS Profiles, Isolated Guest Wi-Fi, Recurring Schedules, Wi-Fi QR, Per-Device VPN Routing, and Standard User Mode right in your browser.*

<br />

<img src="docs/assets/hero-banner.png" alt="KayOS v1.4 Hero Showcase" width="100%" />

</div>

---

## Why KayOS?

Most router dashboards are built as once-a-year setup pages you dread opening. **KayOS** is designed around how people actually live with their home network every day:

- **Built as a Daily Hub, not just a config form** — Open KayOS on your laptop or phone to flip your VPN in 1 tap, switch servers or DNS profiles, share your Home or isolated Guest Wi-Fi via a full-screen QR code, schedule bedtime pauses, or glance at your ping, weather, clock, and live market rates.
- **Native OpenWrt, Zero Bloat** — Runs directly on OpenWrt's built-in `uhttpd` + `ubus` + `ucode` + `nftables`. No external web server, no database, no CDN calls, and classic **LuCI** stays 100% intact (and restyled to match!) at `/cgi-bin/luci/`.
- **Made for Everyone at Home** — Includes **real backend-enforced Standard User Mode (`rpcd` ACL)** so family members can check internet status, live speed, widgets, and optionally toggle VPN — with zero access to router settings, Wi-Fi passwords, or LuCI.

---

## What's New in v1.4

- **Cleaner, Faster Modern Glass UI:** Unified top-right card switches (no repeated labels), crisp monochrome vector icons throughout (emoji-free), independent **Home & Guest Wi-Fi** cards with Show/Hide password toggles, preserved unsaved inputs across live refreshes, lazy per-tab data loading, paused polling in background tabs, partial DOM redraws, router-side caching, and persistent Standard User sessions across page reloads.
- **True Isolated Guest Wi-Fi (`guest-ctl.sh`):** Guest Wi-Fi now runs on its own dedicated bridge/subnet (`br-kguest`), isolated DHCP pool, and firewall zone (`kayos_guest`) — guests get internet (and optional VPN/Kill Switch protection) while blocked from the router, home LAN, and upstream modem private subnets (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`).
- **Instant Device Pause (`pause-ctl.sh`) & Recurring Schedules (`timer-tick.sh`):** A high-priority `nftables` forward hook drops existing open connections immediately when a device is paused or hits its recurring daily/weekly schedule — plus automatic **LED Night Mode** scheduling.
- **Smart DNS Profiles (`dns-ctl.sh`):** 1-tap network-wide DNS switching (`Auto`, `Cloudflare`, `Google`, `Quad9`, `Shecan`, `Electro`, `403.online`, `Radar Game`, or `Custom IPv4`) cleanly integrated with automatic **Zero-DNS-Leak**.
- **1-Tap Bypass Categories & URL Parsing (`bypass-ctl.sh`):** Toggle curated Bypass categories (`Iran Banking`, `Daily & Streaming`, `Gaming Direct Low-Ping`) in 1 tap, and paste full web URLs into custom bypass entries for automatic `dnsmasq-full` `nftset` domain matching.
- **Custom Accent Colors & Modular Community Locales:** Choose from **5 curated Accent Colors** (`Blue`, `Purple`, `Green`, `Orange`, `Rose` — pre-painted with zero flicker and synced on the router) and add new languages via simple JSON packs in `rootfs/www/kayos/locales/` (ships with **Persian**, **English**, and **Turkish**; see [CONTRIBUTING.md](CONTRIBUTING.md)).
- **SHA256-Verified Release Updates (`self-update.sh`):** The built-in updater only offers newer published GitHub Releases and verifies SHA256 checksums before applying.

---

## Feature Overview

<img src="docs/assets/bento-features.png" alt="KayOS v1.4 Feature Bento Grid" width="100%" />

### 1. Customizable Daily Hub (Edit Mode + Widgets)
- **Control Center Tiles:** Clickable circular icon buttons (jump straight to settings) paired with spring-animated switches that smoothly roll back on error.
- **Edit Mode (`Customize`):** Tap **Customize** to enter jiggle mode — drag & drop (or tap arrows on mobile) to reorder tiles and widgets, remove with `−`, or open the **Widget Gallery** to add from **7 Control Center tiles** and **9 Bento widgets**:
  - **Clock & Calendar** — 100% offline live ticking clock with Gregorian & Persian (Jalali) dates.
  - **Weather** — Live Open-Meteo conditions with inline global city search and offline cache.
  - **USD, Gold & Crypto Rates** — Live USDT/Toman, 18K Gold, BTC, and ETH with 24h change badges (only fetches when enabled, cached offline).
  - **Quick VPN Switcher** — Switch between OpenVPN, WireGuard, and V2Ray profiles straight from Home.
  - **Online Devices**, **Ping & Exit Country**, **Smart RGB LED Ring** (with auto Night Mode schedule), **Mini Wi-Fi QR**, and **System Health**.
- **Router-Synced Layout & Accent:** Your customized Home layout and chosen Accent Color are stored on the router (`/etc/kayos/ui-layout.json`) so your laptop and phone PWA stay automatically in sync.

### 2. Mobile PWA, Instant Wi-Fi QR & Standard User Mode

<img src="docs/assets/mobile-pwa-showcase.png" alt="KayOS v1.4 Mobile PWA, Wi-Fi QR, Accent Colors and Standard User Mode" width="100%" />

- **Installable iPhone & Android Web App (PWA):** Full-bleed opaque Home Screen icon, concentric floating bottom tab bar, Dynamic Island & Safe Area support, and automatic Dark/Light status bar theming.
- **Friendly Local Addresses:** Open **`http://kayos.local`** (via OpenWrt `umdns`/Bonjour — works even when your Mac/iPhone has VPN or Private DNS active!), plus **`http://kayos/`** and **`http://kayos.lan`**.
- **One-Tap Wi-Fi QR Sharing:** Open a large, clean full-screen QR card for Home or isolated Guest Wi-Fi directly from Home with a Show/Hide password toggle.
- **Real Role-Based Access (`Admin` vs `Standard User`):**
  - Enable the Standard User account (`user`) in **System → Standard User Account** (sessions stay signed in across reloads).
  - Enforced natively by OpenWrt `rpcd` ACLs (`kayos-member`) — standard users cannot access `wifiGet`, `systemReboot`, `overview`, `uiLayoutSave`, or LuCI.
  - Admins decide per-router whether Standard Users are allowed to toggle/switch VPN or view the Home Wi-Fi QR code.

### 3. Multi-Engine VPN Hub, Smart DNS, Smart Bypass & Advanced KayOS

<img src="docs/assets/vpn-and-advanced.png" alt="KayOS v1.4 Multi-Engine VPN Hub, Smart DNS, Bypass Categories and Advanced KayOS" width="100%" />

- **OpenVPN:** Drag & drop `.ovpn` files directly into the browser, store credentials securely (`chmod 600`), toggle Kill Switch, and inspect live tunnel logs.
- **WireGuard:** Drop `.conf` files and connect with kernel-level performance.
- **V2Ray / Sing-box:** Import `vless://`, `vmess://`, `trojan://`, `ss://`, `hy2://` links or subscription URLs with per-node latency ping testing.
- **Smart Kernel Bypass (`nftables` + `bootmortis` Domains + 1-Tap Categories):** Route local/Iranian CIDRs (`Chocolate4U`, `ipverse`), Iran-hosted domains (`bootmortis/iran-hosted-domains` via `dnsmasq-full` `nftset`), pasted custom URLs, and **1-tap Bypass Categories** (Iran Banking, Daily & Streaming, Gaming Direct Low-Ping) directly outside the VPN tunnel — compatible with Kill Switch, plus **automatic Zero-DNS-Leak protection** across all 3 VPN engines.
- **Smart DNS Profiles:** 1-tap network-wide DNS switcher (`Auto`, `Cloudflare`, `Google`, `Quad9`, `Shecan`, `Electro`, `403.online`, `Radar Game`, or `Custom IPv4`) that restores automatically when VPN disconnects.
- **Toggleable Smart VPN Watchdog & Auto-Failover:** Optional background health monitor (OFF by default) that auto-reconnects or fails over to your next VPN profile if a tunnel stalls.
- **Dual Internet Uplink:** Switch cleanly between **Ethernet WAN** (DHCP / PPPoE / Static / Custom DNS) and **Wi-Fi Uplink / Hotspot Repeater** (scan nearby 2.4 GHz & 5 GHz networks or tether from your phone).
- **Per-Device VPN Routing, Instant Pause, Recurring Schedules, Traffic Stats & Wake-on-LAN:** Set every device to **`VPN`**, **`Direct (Bypass)`**, or **`Paused`** (drops open streams immediately via `pause-ctl.sh`), configure **recurring daily/weekly schedules**, track daily RX/TX usage per device via `nftables`, and wake LAN PCs with 1-tap WoL.
- **1-Click Backup/Restore & SHA256-Verified Self-Updater:** Export/restore all KayOS settings in a compact `.tar.gz` archive and update KayOS straight from verified GitHub Releases inside the System tab.
- **Advanced KayOS (Themed LuCI):** Need low-level OpenWrt controls? Open `/cgi-bin/luci/` — fully preserved and restyled in matching KayOS Glass.
- **Custom Accent Colors, Themes & Modular Community Locales:** Instant **Persian (RTL) ↔ English (LTR) ↔ Turkish** switching with self-hosted **Vazirmatn** variable font, **5 curated Accent Colors**, 1-tap **Dark / Light** mode, and plug-in JSON locale packs (see [CONTRIBUTING.md](CONTRIBUTING.md)).

---

## Quick Install (60 Seconds)

KayOS is **router-agnostic** and works on any modern OpenWrt router (`24.10+` or `25.12+`) with `uhttpd`, `rpcd-mod-ucode`, and `luci`.

### Option A — One-Line Install Directly on Any OpenWrt Router (SSH)

```sh
sh -c "$(wget -qO- https://raw.githubusercontent.com/kayvancreates/KayOS/main/install.sh)"
```

### Option B — Clone & Deploy from macOS / Linux

```bash
git clone https://github.com/kayvancreates/KayOS.git
cd KayOS
chmod +x scripts/deploy.sh
./scripts/deploy.sh root@192.168.1.1
```

*(Replace `192.168.1.1` with your router's LAN IP if you changed it.)*

### Optional Packages (on the router via SSH)

Install only the engines you want — KayOS detects installed engines automatically:

```sh
# OpenWrt 25.12+ (apk)
apk update
apk add umdns openvpn-openssl wireguard-tools sing-box etherwake
# Optional: enable domain-level nftset bypass (bootmortis/iran-hosted-domains & categories)
apk del dnsmasq && apk add dnsmasq-full

# OpenWrt 24.10 (opkg)
opkg update
opkg install umdns openvpn-openssl wireguard-tools sing-box etherwake
```

- **`umdns`** enables zero-config **`http://kayos.local`** on macOS, iPhone, iPad, Windows, and Linux.
- Reference offline package installers for **Google WiFi AC-1304 (`ipq40xx/chromium`)** on OpenWrt `25.12.7` are also included in `scripts/install-openvpn-offline.sh` and `scripts/install-vpn-extras-offline.sh`.

### Open KayOS

- **KayOS Daily Hub:** `http://kayos.local` (or `http://kayos/` / `http://192.168.1.1/`)
- **Advanced KayOS (LuCI):** `http://kayos.local/cgi-bin/luci/`

> **Tip for iPhone:** Open `http://kayos.local` in Safari → tap **Share** → **Add to Home Screen** to install KayOS as a full-screen app.

---

## Uninstall (Restore Stock OpenWrt LuCI)

KayOS is 100% reversible. To cleanly uninstall KayOS and restore OpenWrt's original LuCI interface in one command:

```sh
sh -c "$(wget -qO- https://raw.githubusercontent.com/kayvancreates/KayOS/main/uninstall.sh)"
```

*(Your saved VPN profiles & configs in `/etc/kayos/` are kept safe by default; pass `--purge` to delete them as well.)*

---

## Architecture & Security

| Layer | Implementation |
| :--- | :--- |
| **Web UI** | Vanilla ES Modules (`rootfs/www/kayos/`) — zero build step, zero external CDNs, self-hosted `Vazirmatn.woff2`, modular JSON locales (`locales/*.json`) |
| **Backend API** | Native OpenWrt `rpcd-mod-ucode` (`rootfs/usr/share/rpcd/ucode/kayos`) exposed over `/ubus` with router-side caching |
| **RBAC Security** | Native OpenWrt `rpcd` login accounts & ACLs (`rootfs/usr/share/rpcd/acl.d/kayos.json`: `kayos-admin` vs `kayos-member`) |
| **Guest Isolation** | Dedicated bridge/subnet (`br-kguest`), DHCP pool & firewall zone (`guest-ctl.sh`) blocking router and private LAN access |
| **VPN, DNS & Bypass** | Shell controllers (`rootfs/usr/libexec/kayos/`: `openvpn-ctl.sh`, `vpn-engines.sh`, `vpn-dns.sh`, `dns-ctl.sh`, `bypass-ctl.sh`) + `nftables` (`table inet kayos_bypass`) + policy routing table 200 |
| **Pause & Schedules** | Instant connection-dropping `nftables` hook (`pause-ctl.sh`) + minute-tick recurring schedule evaluator (`timer-tick.sh`) |
| **Safe Updates** | Release-only GitHub updater (`self-update.sh`) with SHA256 checksum verification and CI version-tag enforcement |
| **mDNS / Local DNS** | `umdns` (`rootfs/etc/umdns/kayos.json`) for `kayos.local` + `dnsmasq` domain records for `kayos` & `kayos.lan` |
| **LuCI Theme** | Non-destructive custom LuCI theme (`rootfs/usr/share/ucode/luci/template/themes/kayos/` + `/luci-static/kayos/`) |
| **Secret Hygiene** | All VPN credentials, member config, schedules, and bypass lists are stored in `/etc/kayos/` with `chmod 0600` / `0700` |

---

## Contributing & Feedback

Contributions, new router tests, community translations ([CONTRIBUTING.md](CONTRIBUTING.md)), and widget ideas are welcome!

- **Issues & PRs:** Open an issue or pull request right here on GitHub.
- **Bug Reports:** Use the built-in **Report Bug** modal in the KayOS footer (auto-attaches safe non-sensitive router diagnostics) or email [`kayvancreates@gmail.com`](mailto:kayvancreates@gmail.com).

---

<div align="center">

Made with ❤️ by **[@Kayvancreates](https://github.com/Kayvancreates)**  
Released under the [MIT License](LICENSE)

</div>
