#!/bin/sh
set -eu

TIMERS="/etc/kayos/timers.json"

if [ -f "$TIMERS" ]; then
	ucode -e '
import { readfile, writefile, chmod } from "fs";
import { cursor } from "uci";

const path = "/etc/kayos/timers.json";
const raw = readfile(path);
if (!raw) exit(0);
let timers = {};
try { timers = json(raw) || {}; } catch (e) { exit(0); }

const now = time();
let changed = false;
const uci = cursor();

for (let mac, entry in timers) {
	const until = entry && entry.until ? int(entry.until) : 0;
	if (until > 0 && until <= now) {
		const ruleName = "kayos_pause_" + replace(lc(mac), /:/g, "");
		if (uci.get("firewall", ruleName)) {
			uci.delete("firewall", ruleName);
		}
		delete timers[mac];
		changed = true;
	}
}

if (changed) {
	uci.commit("firewall");
	writefile(path, sprintf("%.J\n", timers));
	chmod(path, 0o600);
	system("/etc/init.d/firewall reload >/dev/null 2>&1");
}
' || true
fi

if [ -f /etc/kayos/led.conf ] && grep -q '^LED_MODE=auto' /etc/kayos/led.conf 2>/dev/null; then
	/usr/libexec/kayos/led-ctl.sh apply >/dev/null 2>&1 || true
fi

[ -x /usr/libexec/kayos/traffic-ctl.sh ] && /usr/libexec/kayos/traffic-ctl.sh sync >/dev/null 2>&1 || true
[ -x /usr/libexec/kayos/watchdog-ctl.sh ] && /usr/libexec/kayos/watchdog-ctl.sh tick >/dev/null 2>&1 || true
