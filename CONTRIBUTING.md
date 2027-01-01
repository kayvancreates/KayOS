# Contributing to KayOS

Thank you for helping make **KayOS** better for OpenWrt users everywhere!

## Adding a Community Translation (5 Minutes)

KayOS uses modular JSON locale packs stored in `rootfs/www/kayos/locales/` with automatic fallback to English (`en`) for any missing key.

KayOS ships with Persian, English, Arabic, German, Spanish, French, Russian, Turkish and Simplified Chinese. Except for Persian and English, these were translated with AI, so fixes from native speakers are very welcome: just edit `rootfs/www/kayos/locales/<code>.json`.

To add a new language:

1. **Create your locale file:** Copy `rootfs/www/kayos/locales/de.json` to `rootfs/www/kayos/locales/<code>.json` (e.g., `it.json`, `pt.json`, `uk.json`).
2. **Translate values:** Keep the JSON keys identical and translate the string values. The original texts are in `STRINGS.en` in `rootfs/www/kayos/i18n.js`.
3. **Register your locale:** Add it to `AVAILABLE_LOCALES` in `rootfs/www/kayos/i18n.js` and to `rootfs/www/kayos/locales/manifest.json`:
   ```js
   { code: 'it', name: 'Italiano', dir: 'ltr', external: true }
   ```
   ```json
   { "code": "it", "name": "Italiano", "dir": "ltr", "file": "it.json" }
   ```
   For a right-to-left language use `rtl`, and add its code to the small script at the top of `rootfs/www/index.html`.
4. **Validate JSON:**
   ```bash
   python3 -m json.tool rootfs/www/kayos/locales/<code>.json > /dev/null
   ```
5. **Open a Pull Request** — GitHub Actions CI will automatically validate your JSON and syntax.

## Code & Router Guidelines

- **Zero heavy dependencies on the router:** KayOS runs natively on OpenWrt (`uhttpd` + `ubus` + `rpcd-mod-ucode` + `nftables`). Never require Node.js, Python, or Docker on the router.
- **Strict `ucode` syntax** in `rootfs/usr/share/rpcd/ucode/kayos`:
  - No ES6 destructuring (`const { a } = obj`).
  - No PCRE regex tokens (`\s`, `\d`, `\b`); use POSIX classes (`[ \t]`, `[0-9]`).
  - Define helper functions before calling them.
- **POSIX `/bin/sh` scripts** in `rootfs/usr/libexec/kayos/` must pass `sh -n` and `shellcheck --severity=error --shell=sh`.
- **Keep Live Demo in sync:** If you add a new RPC method, add a matching mock handler in `rootfs/www/kayos/demo-api.js`.
