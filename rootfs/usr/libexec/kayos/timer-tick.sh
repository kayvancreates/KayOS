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
// ucode counts Monday=1 ... Sunday=7, the UI counts Sunday=0 ... Saturday=6
const today = lt.wday % 7;
const yesterday = (today + 6) % 7;

// A window that crosses midnight belongs to the day it started on
function deviceBlocked(d) {
	if (!d.enabled || !inWindow(curMin, d.start, d.end)) return false;
	const days = d.days || [0, 1, 2, 3, 4, 5, 6];
	const afterMidnight = parseMin(d.start) > parseMin(d.end) && curMin < parseMin(d.end);
	return index(days, afterMidnight ? yesterday : today) >= 0;
}

const uci = cursor();
let fwChanged = false;
const devs = sched.devices || {};
for (let key, d in devs) {
	const mac = lc(trim(key));
	if (!d || !match(mac, /^([0-9a-f]{2}:){5}[0-9a-f]{2}$/)) continue;
	const ruleName = "kayos_sched_" + replace(mac, /:/g, "");
	const shouldBlock = deviceBlocked(d);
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

// LED night mode: act only when the window starts or ends, so a manual change in
// between is respected, and bring back the mode the user had before the night.
const ledSch = sched.led_night || {};
const wantNight = !!ledSch.enabled && inWindow(curMin, ledSch.start || "23:00", ledSch.end || "07:00");
const stateFile = "/tmp/kayos-led-night";
const lastState = trim(readfile(stateFile) || "");
const nowState = wantNight ? "1" : "0";
if (lastState != nowState) {
	const conf = { LED_MODE: "auto", LED_COLOR: "#007aff", LED_BRIGHTNESS: "80", LED_PREV_MODE: "" };
	for (let line in split(readfile("/etc/kayos/led.conf") || "", "\n")) {
		const m = match(line, /^([A-Z_]+)=(.*)$/);
		if (m) conf[m[1]] = replace(m[2], /[^a-zA-Z0-9#]/g, "");
	}
	let next = "";
	let prevMode = "";
	if (wantNight && conf.LED_MODE != "night") {
		next = "night";
		prevMode = conf.LED_MODE;
	} else if (!wantNight && length(conf.LED_PREV_MODE) > 0) {
		next = conf.LED_PREV_MODE;
	}
	if (length(next) > 0) {
		const q = "\x27";
		let txt = "LED_MODE=" + q + next + q + "\nLED_COLOR=" + q + conf.LED_COLOR + q + "\nLED_BRIGHTNESS=" + conf.LED_BRIGHTNESS + "\n";
		if (length(prevMode) > 0) txt += "LED_PREV_MODE=" + q + prevMode + q + "\n";
		writefile("/etc/kayos/led.conf", txt);
		chmod("/etc/kayos/led.conf", 0o600);
		system("/usr/libexec/kayos/led-ctl.sh apply >/dev/null 2>&1");
	}
	writefile(stateFile, nowState + "\n");
}
' || true
fi

if [ -f /etc/kayos/led.conf ] && grep -q "^LED_MODE='\{0,1\}auto" /etc/kayos/led.conf 2>/dev/null; then
	/usr/libexec/kayos/led-ctl.sh apply >/dev/null 2>&1 || true
fi

[ -x /usr/libexec/kayos/pause-ctl.sh ] && /usr/libexec/kayos/pause-ctl.sh sync >/dev/null 2>&1 || true
[ -x /usr/libexec/kayos/traffic-ctl.sh ] && /usr/libexec/kayos/traffic-ctl.sh sync >/dev/null 2>&1 || true
[ -x /usr/libexec/kayos/watchdog-ctl.sh ] && /usr/libexec/kayos/watchdog-ctl.sh tick >/dev/null 2>&1 || true
