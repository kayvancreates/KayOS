#!/bin/sh
# KayOS Smart DNS Profile Controller (Auto / Cloudflare / Google / Quad9 / Shecan / Electro / 403 / Radar / Custom)
set -eu

CONF="/etc/kayos/dns.json"

# While a tunnel is up, vpn-dns.sh owns the resolver. Changing it here would leak
# DNS outside the VPN, so the saved profile waits until the VPN disconnects.
vpn_owns_dns() {
	[ -f /tmp/kayos-vpn-dns.active ] || [ -d /sys/class/net/tun0 ] || [ -d /sys/class/net/kayos_wg ]
}

apply_dns() {
	profile="auto"
	custom=""
	if [ -f "$CONF" ]; then
		profile="$(ucode -e '
import { readfile } from "fs";
try {
	const j = json(readfile("/etc/kayos/dns.json") || "{}");
	print((j && j.profile) || "auto");
} catch (e) { print("auto"); }
' 2>/dev/null || echo auto)"
		custom="$(ucode -e '
import { readfile } from "fs";
try {
	const j = json(readfile("/etc/kayos/dns.json") || "{}");
	print(join(" ", (j && j.servers) || []));
} catch (e) { print(""); }
' 2>/dev/null || true)"
	fi

	servers=""
	case "$profile" in
		cloudflare) servers="1.1.1.1 1.0.0.1" ;;
		google)     servers="8.8.8.8 8.8.4.4" ;;
		quad9)      servers="9.9.9.9 149.112.112.112" ;;
		shecan)     servers="178.22.122.100 185.51.200.2" ;;
		electro)    servers="78.157.42.100 78.157.42.101" ;;
		403)        servers="10.202.10.202 10.202.10.102" ;;
		radar)      servers="10.202.10.10 10.202.10.11" ;;
		custom)
			servers="$(echo "$custom" | tr ',;' '  ' | grep -oE '([0-9]{1,3}\.){3}[0-9]{1,3}' | tr '\n' ' ' || true)"
			;;
		*)
			servers=""
			;;
	esac

	if [ -n "$servers" ]; then
		uci set dhcp.@dnsmasq[0].noresolv='1'
		uci -q delete dhcp.@dnsmasq[0].server || true
		for ip in $servers; do
			uci add_list "dhcp.@dnsmasq[0].server=${ip}"
		done
	else
		uci -q delete dhcp.@dnsmasq[0].noresolv || true
		uci -q delete dhcp.@dnsmasq[0].server || true
	fi
	uci commit dhcp
	/etc/init.d/dnsmasq restart >/dev/null 2>&1 || true
}

case "${1:-apply}" in
	apply) vpn_owns_dns || apply_dns ;;
	restore) apply_dns ;;
	*) echo "usage: $0 {apply|restore}" >&2; exit 1 ;;
esac
