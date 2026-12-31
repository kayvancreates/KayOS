#!/bin/sh
# KayOS Toggleable Smart VPN Watchdog & Auto-Failover
set -eu

CONF="/etc/kayos/watchdog.conf"
FAILS_FILE="/tmp/kayos-wd-fails"
LAST_OK_FILE="/tmp/kayos-wd-last-ok"
LOG_FILE="/tmp/kayos-watchdog.log"

load_conf() {
	WATCHDOG_ENABLED=0
	AUTO_FAILOVER=1
	if [ -f "$CONF" ]; then
		. "$CONF"
	fi
}

log_msg() {
	ts="$(date '+%H:%M:%S')"
	echo "[$ts] $1" >> "$LOG_FILE"
	if [ -f "$LOG_FILE" ]; then
		tail -n 30 "$LOG_FILE" > "${LOG_FILE}.tmp" 2>/dev/null && mv "${LOG_FILE}.tmp" "$LOG_FILE" || true
	fi
}

active_vpn_engine() {
	if [ -f /etc/kayos/vpn.conf ] && grep -q '^ENABLED=1' /etc/kayos/vpn.conf 2>/dev/null; then
		echo "openvpn"
		return 0
	fi
	if [ -f /etc/kayos/singbox.conf ] && grep -q '^SB_ENABLED=1' /etc/kayos/singbox.conf 2>/dev/null; then
		echo "singbox"
		return 0
	fi
	if [ "$(uci -q get network.kayos_wg)" = "interface" ] && [ "$(uci -q get network.kayos_wg.disabled || echo 0)" != "1" ]; then
		echo "wireguard"
		return 0
	fi
	echo "none"
}

run_tick() {
	load_conf
	[ "$WATCHDOG_ENABLED" = "1" ] || return 0

	eng="$(active_vpn_engine)"
	if [ "$eng" = "none" ]; then
		echo 0 > "$FAILS_FILE"
		return 0
	fi

	if ping -c 2 -W 3 1.1.1.1 >/dev/null 2>&1 || ping -c 2 -W 3 8.8.8.8 >/dev/null 2>&1; then
		echo 0 > "$FAILS_FILE"
		date +%s > "$LAST_OK_FILE"
		return 0
	fi

	fails=0
	[ -f "$FAILS_FILE" ] && fails="$(cat "$FAILS_FILE" 2>/dev/null || echo 0)"
	case "$fails" in ''|*[!0-9]*) fails=0 ;; esac
	fails=$((fails + 1))
	echo "$fails" > "$FAILS_FILE"
	log_msg "VPN ($eng) health check failed ($fails/2)"

	[ "$fails" -ge 2 ] || return 0
	echo 0 > "$FAILS_FILE"

	if [ "$AUTO_FAILOVER" = "1" ]; then
		next_target="$(ucode -e '
import { lsdir, readfile } from "fs";
const all = [];
for (let f in (lsdir("/etc/kayos/openvpn") || [])) {
	if (substr(f, -5) == ".ovpn") push(all, "openvpn:" + substr(f, 0, length(f) - 5));
}
for (let f in (lsdir("/etc/kayos/wireguard") || [])) {
	if (substr(f, -5) == ".json") push(all, "wireguard:" + substr(f, 0, length(f) - 5));
}
for (let f in (lsdir("/etc/kayos/singbox") || [])) {
	if (substr(f, -5) == ".json") push(all, "singbox:" + substr(f, 0, length(f) - 5));
}
if (length(all) <= 1) exit(0);
let cur = "";
const lastRaw = readfile("/etc/kayos/last-vpn.json");
if (lastRaw) {
	try {
		const j = json(lastRaw);
		if (j && j.engine && j.id) cur = j.engine + ":" + j.id;
	} catch (e) {}
}
let idx = index(all, cur);
let nextIdx = (idx >= 0) ? ((idx + 1) % length(all)) : 0;
print(all[nextIdx]);
' 2>/dev/null || true)"
		if [ -n "$next_target" ]; then
			n_eng="${next_target%%:*}"
			n_id="${next_target#*:}"
			log_msg "Auto-Failover switching to ${n_eng}:${n_id}"
			case "$n_eng" in
				openvpn) /usr/libexec/kayos/openvpn-ctl.sh connect "$n_id" >/dev/null 2>&1 || true ;;
				wireguard) /usr/libexec/kayos/vpn-engines.sh wg-connect "$n_id" >/dev/null 2>&1 || true ;;
				singbox) /usr/libexec/kayos/vpn-engines.sh sb-connect "$n_id" >/dev/null 2>&1 || true ;;
			esac
			return 0
		fi
	fi

	log_msg "Restarting active VPN ($eng)..."
	case "$eng" in
		openvpn) /etc/init.d/kayos-vpn restart >/dev/null 2>&1 || true ;;
		singbox) /etc/init.d/kayos-singbox restart >/dev/null 2>&1 || true ;;
		wireguard) ifdown kayos_wg >/dev/null 2>&1 || true; sleep 1; ifup kayos_wg >/dev/null 2>&1 || true ;;
	esac
}

case "${1:-}" in
	tick) run_tick ;;
	*) echo "usage: $0 {tick}" >&2; exit 1 ;;
esac
