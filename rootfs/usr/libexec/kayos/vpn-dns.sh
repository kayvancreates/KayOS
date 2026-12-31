#!/bin/sh
# KayOS Zero-DNS-Leak Controller
# Routes dnsmasq queries to clean public resolvers (1.1.1.1 / 8.8.8.8) inside the VPN tunnel
# while VPN is active, and restores normal WAN/WWAN DHCP DNS when VPN stops.
set -eu

cmd="${1:-}"

enable_vpn_dns() {
	: > /tmp/kayos-vpn-dns.active
	uci set dhcp.@dnsmasq[0].noresolv='1'
	uci -q delete dhcp.@dnsmasq[0].server || true
	uci add_list dhcp.@dnsmasq[0].server='1.1.1.1'
	uci add_list dhcp.@dnsmasq[0].server='8.8.8.8'
	uci commit dhcp
	/etc/init.d/dnsmasq restart >/dev/null 2>&1 || true
}

disable_vpn_dns() {
	rm -f /tmp/kayos-vpn-dns.active
	if [ -x /usr/libexec/kayos/dns-ctl.sh ] && [ -f /etc/kayos/dns.json ]; then
		/usr/libexec/kayos/dns-ctl.sh restore >/dev/null 2>&1 || true
		return 0
	fi
	uci -q delete dhcp.@dnsmasq[0].noresolv || true
	uci -q delete dhcp.@dnsmasq[0].server || true
	uci commit dhcp
	/etc/init.d/dnsmasq restart >/dev/null 2>&1 || true
}

case "$cmd" in
	enable)
		enable_vpn_dns
		;;
	disable)
		disable_vpn_dns
		;;
	*)
		echo "usage: $0 {enable|disable}" >&2
		exit 1
		;;
esac
