# CLAUDE.md — KayOS Engineering & Design Guide

## Project Overview

**KayOS** is an open-source, router-agnostic, offline-first **Modern Glass Daily OS** for **OpenWrt (`24.10+` / `25.12+`)** routers.

- **Native OpenWrt, Zero Heavy Runtime:** Runs directly on OpenWrt's built-in `uhttpd`, `ubus`, `rpcd-mod-ucode`, and `nftables`. Never introduce Node.js, Python, Docker, or CDN runtime dependencies on the router.
- **Classic LuCI Preserved:** LuCI stays 100% functional and is restyled to match KayOS under `/cgi-bin/luci/`, branded as **Advanced KayOS** (never "LuCI" in the main UI).
- **Public Repo:** `https://github.com/kayvancreates/KayOS`
- **Interactive Live Demo:** `https://kayvancreates.github.io/KayOS/` (deployed via `.github/workflows/pages.yml` using `demo-api.js`).

---

## Repository Map

- **Backend (`rpcd-mod-ucode` & ACLs):**
  - `rootfs/usr/share/rpcd/ucode/kayos` — Main `ubus` RPC backend (`kayos.*` methods).
  - `rootfs/usr/share/rpcd/acl.d/kayos.json` — Admin (`root`) ACL.
  - `rootfs/usr/share/rpcd/acl.d/kayos-member.json` — Standard User (`user`) restricted ACL.
- **Router Shell Controllers (`rootfs/usr/libexec/kayos/`):**
  - `openvpn-ctl.sh` — OpenVPN lifecycle, profile auth (`chmod 600`), Kill Switch.
  - `vpn-engines.sh` — WireGuard & Sing-box (V2Ray/VLESS/VMess/Trojan/SS/Hy2) lifecycle and `stop-all`.
  - `vpn-up.sh` / `vpn-down.sh` — Tunnel hooks triggering Zero-DNS-Leak and bypass route refresh.
  - `vpn-dns.sh` — Zero-DNS-Leak controller (forces `1.1.1.1`/`8.8.8.8` over tunnel; restores Smart DNS on disconnect).
  - `dns-ctl.sh` — Smart DNS Profiles (`auto`, `cloudflare`, `google`, `quad9`, `shecan`, `electro`, `403`, `radar`, `custom`).
  - `bypass-ctl.sh` — Smart Kernel Bypass (`nftables` CIDRs + `dnsmasq-full` `nftset` domains + 1-tap categories `banking`/`streaming`/`gaming` + per-device `direct-macs.txt`).
  - `timer-tick.sh` — Cron minute-tick enforcing one-shot pause timers and recurring daily/weekly device & LED night schedules (`/etc/kayos/schedules.json`).
  - `traffic-ctl.sh` — Per-device daily RX/TX accounting via `nftables`.
  - `watchdog-ctl.sh` — Toggleable Smart VPN Watchdog & Auto-Failover (OFF by default).
  - `guest-ctl.sh` — Isolated guest network (own subnet `br-kguest`, own firewall zone, internet only).
  - `pause-ctl.sh` — Drops all traffic of paused/scheduled devices, including already-open connections.
  - `led-ctl.sh` — RGB / Night Mode router LED controller.
  - `self-update.sh` — GitHub 1-click self-updater preserving `/etc/kayos/*`.
- **Frontend SPA (`rootfs/www/`):**
  - `index.html` — Entry point with pre-paint `data-theme` and `data-accent` script (zero flicker).
  - `manifest.webmanifest`, `apple-touch-icon.png`, `kayos/icon-{180,192,512}.png` — Opaque (`hasAlpha: no`) iOS/Android PWA assets.
  - `kayos/app.js` — Main SPA state, renderers, modals, and event bindings.
  - `kayos/api.js` — Thin `ubus` JSON-RPC client (only 3 functions; switches to `demo-api.js` when `window.KAYOS_DEMO` or `?demo=1`).
  - `kayos/demo-api.js` — Interactive browser-only mock backend for GitHub Pages Live Demo.
  - `kayos/widgets.js` — Daily Hub layout normalization, Control Center tiles, and 9 Bento widgets (offline Jalali/Gregorian clock, Open-Meteo weather, Nobitex+CoinGecko rates, etc.).
  - `kayos/i18n.js` — Built-in `fa` (RTL) & `en` (LTR) dictionaries + dynamic loader `loadLocalePack(code)`.
  - `kayos/locales/manifest.json` & `kayos/locales/tr.json` — Modular community JSON locale packs.
  - `kayos/qr.js` — Offline pure-JS Wi-Fi QR generator.
  - `kayos/style.css` — Frosted-Glass design system, Dark/Light themes, 5 Accent Colors (`data-accent`), and iOS PWA safe-area styles.
  - `kayos/fonts/Vazirmatn.woff2` — Self-hosted Persian variable font.
- **Install, Deploy, CI & Docs:**
  - `install.sh`, `uninstall.sh`, `scripts/deploy.sh`
  - `.github/workflows/ci.yml`, `.github/workflows/pages.yml`, `.github/workflows/release.yml`
  - `README.md`, `CONTRIBUTING.md`, `docs/assets/`

---

## Brand & UX Rules (Strict)

1. **Brand Identity:** NEVER use "Apple-inspired", "Apple Glass", or "Cupertino" anywhere in UI, `README.md`, or comments. KayOS has its own **Modern Glass Daily OS** identity.
2. **Everyday Simplicity:** Keep labels and explanations plain-language ("grandparent-friendly"). Technical fields should have an `i` tooltip (`infoTip(...)`), and action buttons should display clear reboot/no-reboot hints (`btnHint(...)`).
3. **Bilingual & Modular Locales:** Every user-facing string must be added to both `STRINGS.fa` and `STRINGS.en` in `rootfs/www/kayos/i18n.js`. External locales in `rootfs/www/kayos/locales/` automatically fall back to `STRINGS.en`.
4. **Controls & PWA Polish:**
   - Toggles animate smoothly and roll back if the RPC fails.
   - Maintain iOS PWA Dynamic Island safe-area padding, concentric floating bottom tab bar, opaque icons (`hasAlpha: no`), and solid background matching theme (no white bottom strip).
   - Keep `data-theme` and `data-accent` (`blue`, `purple`, `green`, `orange`, `rose`) pre-painted in `index.html`.
5. **Footer & Credits:** Preserve `Made with ❤️ by @Kayvancreates`, Donate button placeholder, and Bug Report modal (`kayvancreates@gmail.com`).

---

## Critical OpenWrt & CI Guardrails

### 1. `ucode` Strictness (`rootfs/usr/share/rpcd/ucode/kayos`)
Enforced by `.github/workflows/ci.yml`:
- **NO ES6 destructuring** (`const { a } = obj` fails on OpenWrt `ucode`).
- **NO PCRE regex escapes** (`\s`, `\d`, `\b`, `(?:...)` fail). Always use POSIX character classes (`[ \t]`, `[0-9]`).
- **No function hoisting:** Always define helper functions above their callers.

### 2. POSIX `/bin/sh` (`ash`/`busybox`) Strictness
All scripts in `rootfs/usr/libexec/kayos/`, `install.sh`, `uninstall.sh`, and `scripts/deploy.sh` must pass `sh -n` and `shellcheck --severity=error --shell=sh`:
- Avoid bashisms (`local`, `[[`, `function foo()`, Bash arrays).

### 3. Smart Bypass + Kill Switch Compatibility
- `nftables` `accept` in `table inet kayos_bypass` does **NOT** override `reject` in OpenWrt's `table inet fw4`.
- Always keep the native UCI rule `firewall.kayos_bypass_allow` (`mark='0x2a'`, `src='lan'`, `dest='wan'`, `target='ACCEPT'`) and loose reverse-path filtering (`rp_filter=2`) so bypassed local traffic works even when Kill Switch is ON.

### 4. Zero-DNS-Leak & Smart DNS Interaction
- `vpn-dns.sh enable` forces `1.1.1.1`/`8.8.8.8` with `noresolv=1` when any VPN tunnel connects.
- `vpn-dns.sh disable` delegates to `dns-ctl.sh apply` when `/etc/kayos/dns.json` exists so the user's chosen Smart DNS profile is restored cleanly.

### 5. `rpcd` RBAC Standard User Mode
- In `/etc/config/rpcd`, `read` and `write` options for `kayos_member` MUST be UCI arrays (`['kayos-member']`), not scalar strings.
- Standard users (`user`) must never be granted access to admin RPCs (`overview`, `wifiGet`, `systemReboot`, `uiLayoutSave`, etc.) or LuCI.

### 6. GitHub Pages Live Demo (`/KayOS/`)
- All runtime `fetch()` paths in frontend JS (such as `kayos/locales/${code}.json`) MUST be **relative** (NO leading `/`) so they work both on the router (`/`) and on GitHub Pages (`/KayOS/`).
- Whenever you add or change an RPC method in `rootfs/usr/share/rpcd/ucode/kayos`, add or update the corresponding mock handler in `rootfs/www/kayos/demo-api.js`.

---

## Local Validation Commands (macOS)

CI runs `shellcheck`, `node --check`, `python3 -m json.tool`, and `ucode` regex checks on Ubuntu. Locally on macOS (without Node.js), run:

```sh
# 1. Shell syntax
for f in install.sh uninstall.sh scripts/deploy.sh rootfs/usr/libexec/kayos/*.sh; do sh -n "$f" || exit 1; done

# 2. JS syntax via macOS JavaScriptCore
for f in rootfs/www/kayos/*.js; do
  python3 -c '
import re, sys
s = open(sys.argv[1]).read()
s = re.sub(r"^\s*import\s+[\s\S]*?from\s+[\"'\''][^\"'\'']+[\"'\''];?\s*$", "", s, flags=re.M)
s = re.sub(r"^\s*export\s+(default\s+)?", "", s, flags=re.M)
open("/tmp/kayos_syntax_check.js", "w").write(s)
' "$f" && \
  /System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc -e 'new Function(read("/tmp/kayos_syntax_check.js"))' || exit 1
done && rm -f /tmp/kayos_syntax_check.js

# 3. JSON validation
for f in rootfs/usr/share/rpcd/acl.d/*.json rootfs/www/manifest.webmanifest rootfs/www/kayos/locales/*.json; do
  python3 -m json.tool "$f" >/dev/null || exit 1
done

# 4. ucode strictness check (must return no matches)
! grep -nE 'const[[:space:]]*\{|\\[sdb]|(\(\?:)' rootfs/usr/share/rpcd/ucode/kayos
```
