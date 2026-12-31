# Contributing to KayOS

Thank you for helping make **KayOS** better for OpenWrt users everywhere!

## Adding a Community Translation (5 Minutes)

KayOS uses modular JSON locale packs stored in `rootfs/www/kayos/locales/` with automatic fallback to English (`en`) for any missing key.

1. **Create your locale file:** Copy `rootfs/www/kayos/locales/tr.json` to `rootfs/www/kayos/locales/<code>.json` (e.g., `de.json`, `ar.json`, `ru.json`, `es.json`).
2. **Translate values:** Keep the JSON keys identical and translate the string values. You can start with the core keys in `tr.json` or translate all keys from `STRINGS.en` in `rootfs/www/kayos/i18n.js`.
3. **Register your locale:** Add an entry to `rootfs/www/kayos/locales/manifest.json`:
   ```json
   { "code": "de", "name": "Deutsch", "dir": "ltr", "file": "de.json" }
   ```
   (Use `"dir": "rtl"` for right-to-left languages like Arabic or Hebrew.)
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
