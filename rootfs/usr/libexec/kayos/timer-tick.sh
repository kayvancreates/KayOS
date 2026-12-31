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

if [ -f /etc/kayos/schedules.json ]; then
	ucode -e '
import { readfile, writefile, chmod } from "fs";
import { cursor } from "uci";

function parseMin(hm) {
	const m = match(hm || "", /^([0-9]{1,2}):([0-9]{2})$/);
	if (!m) return -1;
	return int(m[1]) * 60 + int(m[2]);
}

function inWindow(curMin, startStr, endStr) {
	const s = parseMin(startStr);
	const e = parseMin(endStr);
	if (s < 0 || e < 0 || s == e) return false;
	if (s < e) return (curMin >= s && curMin < e);
	return (curMin >= s || curMin < e);
}

const raw = readfile("/etc/kayos/schedules.json");
if (!raw) exit(0);
let sched = null;
try { sched = json(raw); } catch (e) { exit(0); }
if (!sched) exit(0);

const lt = localtime(time());
const curMin = lt.hour * 60 + lt.min;
const dow = lt.wday;

const uci = cursor();
let fwChanged = false;
const devs = sched.devices || [];
for (let d in devs) {
	if (!d || !d.mac) continue;
	const mac = lc(trim(d.mac));
	const ruleName = "kayos_sched_" + replace(mac, /:/g, "");
	const days = d.days || [0, 1, 2, 3, 4, 5, 6];
	const dayOk = (index(days, dow) >= 0);
	const shouldBlock = !!d.enabled && dayOk && inWindow(curMin, d.start, d.end);
	const hasRule = (uci.get("firewall", ruleName) == "rule");
	if (shouldBlock && !hasRule) {
		uci.set("firewall", ruleName, "rule");
		uci.set("firewall", ruleName, "name", "KayOS-Sched-" + mac);
		uci.set("firewall", ruleName, "src", "lan");
		uci.set("firewall", ruleName, "dest", "*");
		uci.set("firewall", ruleName, "src_mac", mac);
		uci.set("firewall", ruleName, "target", "DROP");
		fwChanged = true;
	} else if (!shouldBlock && hasRule) {
		uci.delete("firewall", ruleName);
		fwChanged = true;
	}
}
if (fwChanged) {
	uci.commit("firewall");
	system("/etc/init.d/firewall reload >/dev/null 2>&1");
}

const ledSch = sched.led_night;
if (ledSch && ledSch.enabled) {
	const wantNight = inWindow(curMin, ledSch.start || "23:30", ledSch.end || "07:00");
	const wantMode = wantNight ? "night" : "auto";
	const ledRaw = readfile("/etc/kayos/led.conf") || "LED_MODE=auto\nLED_COLOR=#007aff\nLED_BRIGHTNESS=80\n";
	const curM = match(ledRaw, /LED_MODE=([a-z]+)/);
	const curMode = curM ? curM[1] : "auto";
	if (curMode != wantMode) {
		const nextRaw = replace(ledRaw, /LED_MODE=[a-z]+/, "LED_MODE=" + wantMode);
		writefile("/etc/kayos/led.conf", nextRaw);
		chmod("/etc/kayos/led.conf", 0o600);
		system("/usr/libexec/kayos/led-ctl.sh apply >/dev/null 2>&1");
	}
}
' || true
fi

if [ -f /etc/kayos/led.conf ] && grep -q '^LED_MODE=auto' /etc/kayos/led.conf 2>/dev/null; then
	/usr/libexec/kayos/led-ctl.sh apply >/dev/null 2>&1 || true
fi

[ -x /usr/libexec/kayos/traffic-ctl.sh ] && /usr/libexec/kayos/traffic-ctl.sh sync >/dev/null 2>&1 || true
[ -x /usr/libexec/kayos/watchdog-ctl.sh ] && /usr/libexec/kayos/watchdog-ctl.sh tick >/dev/null 2>&1 || true
