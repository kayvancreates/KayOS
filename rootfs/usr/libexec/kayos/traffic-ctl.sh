#!/bin/sh
# KayOS Lightweight Per-Device Traffic Accounting (nftables)
set -eu

cmd="${1:-sync}"

run_sync() {
	ucode -e '
import { popen, readfile, writefile, chmod, stat } from "fs";

function runCmd(c) {
	const p = popen(c, "r");
	if (!p) return "";
	const out = p.read("all") || "";
	p.close();
	return out;
}

function readJson(path, fb) {
	const raw = readfile(path);
	if (!raw) return fb;
	try { return json(raw) || fb; } catch (e) { return fb; }
}

const lt = localtime(time());
const today = sprintf("%04d-%02d-%02d", lt.year, lt.mon, lt.mday);

// Live numbers stay in RAM; flash gets a copy once an hour to avoid wearing it out
const LIVE = "/tmp/kayos-traffic.json";
const SAVED = "/etc/kayos/traffic.json";
const store = readJson(LIVE, null) || readJson(SAVED, { day: today, devices: {} });
if (store.day != today) {
	store.day = today;
	store.devices = {};
}
const prev = readJson("/tmp/kayos-traffic-prev.json", {});

// 1. Read existing nft counters from table inet kayos_traffic
const nftRaw = runCmd("nft -j list table inet kayos_traffic 2>/dev/null");
const curCounters = {};
let existingIps = {};
if (length(nftRaw) > 2) {
	try {
		const parsed = json(nftRaw);
		const items = (parsed && parsed.nftables) || [];
		for (let item in items) {
			const rule = item && item.rule;
			if (!rule || !rule.comment || !rule.expr) continue;
			const cmt = rule.comment;
			let bytes = 0;
			for (let ex in rule.expr) {
				if (ex.counter && ex.counter.bytes != null) bytes = int(ex.counter.bytes);
				if (ex.match && ex.match.right && type(ex.match.right) == "string") {
					existingIps[ex.match.right] = true;
				}
			}
			curCounters[cmt] = bytes;
			const prevBytes = int(prev[cmt] || 0);
			const delta = (bytes >= prevBytes) ? (bytes - prevBytes) : bytes;
			if (delta > 0) {
				const dir = substr(cmt, 0, 2);
				const mac = substr(cmt, 3);
				if (!store.devices[mac]) store.devices[mac] = { rx: 0, tx: 0 };
				if (dir == "rx") store.devices[mac].rx = int(store.devices[mac].rx || 0) + delta;
				else if (dir == "tx") store.devices[mac].tx = int(store.devices[mac].tx || 0) + delta;
			}
		}
	} catch (e) {}
}

// 2. Discover active LAN IPv4 <-> MAC pairs
const ipToMac = {};
const leases = readfile("/tmp/dhcp.leases") || "";
for (let line in split(leases, "\n")) {
	const parts = split(trim(line), " ");
	if (length(parts) >= 3 && match(parts[1], /^([0-9a-fA-F]{2}:){5}[0-9a-fA-F]{2}$/) && match(parts[2], /^([0-9]{1,3}\.){3}[0-9]{1,3}$/)) {
		ipToMac[parts[2]] = lc(parts[1]);
	}
}
const arp = readfile("/proc/net/arp") || "";
let first = true;
for (let line in split(arp, "\n")) {
	if (first) { first = false; continue; }
	const cols = filter(split(trim(line), /[ \t]+/), x => length(x) > 0);
	if (length(cols) >= 6 && (cols[5] == "br-lan" || cols[5] == "br-kguest") && cols[3] != "00:00:00:00:00:00") {
		if (match(cols[0], /^([0-9]{1,3}\.){3}[0-9]{1,3}$/) && match(cols[3], /^([0-9a-fA-F]{2}:){5}[0-9a-fA-F]{2}$/)) {
			ipToMac[cols[0]] = lc(cols[3]);
		}
	}
}

// 3. Rebuild nft table if missing or new LAN IPs appeared
let needRebuild = (length(nftRaw) < 2);
if (!needRebuild) {
	for (let ip in ipToMac) {
		if (!existingIps[ip]) { needRebuild = true; break; }
	}
}

if (needRebuild && length(keys(ipToMac)) > 0) {
	let lines = [
		"table inet kayos_traffic {",
		"  chain forward {",
		"    type filter hook forward priority filter + 5; policy accept;"
	];
	for (let ip, mac in ipToMac) {
		push(lines, sprintf("    iifname { \"br-lan\", \"br-kguest\" } ip saddr %s counter comment \"tx:%s\"", ip, mac));
		push(lines, sprintf("    oifname { \"br-lan\", \"br-kguest\" } ip daddr %s counter comment \"rx:%s\"", ip, mac));
	}
	push(lines, "  }", "}");
	writefile("/tmp/kayos-traffic.nft", join("\n", lines) + "\n");
	runCmd("nft delete table inet kayos_traffic 2>/dev/null || true");
	runCmd("nft -f /tmp/kayos-traffic.nft 2>/dev/null || true");
	writefile("/tmp/kayos-traffic-prev.json", "{}\n");
} else {
	writefile("/tmp/kayos-traffic-prev.json", sprintf("%.J\n", curCounters));
}

const text = sprintf("%.J\n", store);
writefile(LIVE, text);
chmod(LIVE, 0o600);
const st = stat(SAVED);
if (!st || time() - st.mtime >= 3600 || st.mtime > time()) {
	writefile(SAVED, text);
	chmod(SAVED, 0o600);
}
' || true
}

case "$cmd" in
	sync)
		run_sync
		;;
	reset)
		nft delete table inet kayos_traffic 2>/dev/null || true
		rm -f /etc/kayos/traffic.json /tmp/kayos-traffic.json /tmp/kayos-traffic-prev.json
		run_sync
		;;
	*)
		echo "usage: $0 {sync|reset}" >&2
		exit 1
		;;
esac
