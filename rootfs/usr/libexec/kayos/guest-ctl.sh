#!/bin/sh
# KayOS Guest Wi-Fi Isolation
# Gives guests their own subnet and firewall zone: internet only, with no access
# to the router, home devices, or the main modem's private network.
set -eu

pick_guest_ip() {
	cur="$(uci -q get network.kayos_guest.ipaddr || true)"
	if [ -n "$cur" ]; then
		echo "$cur"
		return 0
	fi
	used="$(ip -4 addr show 2>/dev/null | awk '/inet /{print $2}')"
	for net in 192.168.77 192.168.78 10.77.77 172.27.77; do
		if ! echo "$used" | grep -q "^${net}\."; then
			echo "${net}.1"
			return 0
		fi
	done
	echo "192.168.79.1"
}

add_input_rule() {
	sec="$1"
	uci set "firewall.${sec}=rule"
	uci set "firewall.${sec}.name=$2"
	uci set "firewall.${sec}.src=kayos_guest"
	uci set "firewall.${sec}.proto=$3"
	uci set "firewall.${sec}.dest_port=$4"
	uci set "firewall.${sec}.family=ipv4"
	uci set "firewall.${sec}.target=ACCEPT"
}

ensure_guest() {
	guest_ip="$(pick_guest_ip)"

	uci set network.kayos_guest_dev='device'
	uci set network.kayos_guest_dev.type='bridge'
	uci set network.kayos_guest_dev.name='br-kguest'
	uci set network.kayos_guest_dev.bridge_empty='1'
	uci set network.kayos_guest='interface'
	uci set network.kayos_guest.proto='static'
	uci set network.kayos_guest.device='br-kguest'
	uci set network.kayos_guest.ipaddr="$guest_ip"
	uci set network.kayos_guest.netmask='255.255.255.0'
	uci commit network

	uci set dhcp.kayos_guest='dhcp'
	uci set dhcp.kayos_guest.interface='kayos_guest'
	uci set dhcp.kayos_guest.start='100'
	uci set dhcp.kayos_guest.limit='100'
	uci set dhcp.kayos_guest.leasetime='2h'
	uci commit dhcp

	uci set firewall.kayos_guest_zone='zone'
	uci set firewall.kayos_guest_zone.name='kayos_guest'
	uci set firewall.kayos_guest_zone.input='REJECT'
	uci set firewall.kayos_guest_zone.output='ACCEPT'
	uci set firewall.kayos_guest_zone.forward='REJECT'
	uci -q delete firewall.kayos_guest_zone.network || true
	uci add_list firewall.kayos_guest_zone.network='kayos_guest'

	uci set firewall.kayos_guest_wan='forwarding'
	uci set firewall.kayos_guest_wan.src='kayos_guest'
	uci set firewall.kayos_guest_wan.dest='wan'

	add_input_rule kayos_guest_dhcp 'KayOS-Guest-DHCP' udp 67
	add_input_rule kayos_guest_dns 'KayOS-Guest-DNS' 'tcp udp' 53

	# Keep guests off every private network, including the upstream modem's page
	uci set firewall.kayos_guest_private='rule'
	uci set firewall.kayos_guest_private.name='KayOS-Guest-Block-Private'
	uci set firewall.kayos_guest_private.src='kayos_guest'
	uci set firewall.kayos_guest_private.dest='*'
	uci set firewall.kayos_guest_private.proto='all'
	uci set firewall.kayos_guest_private.family='ipv4'
	uci -q delete firewall.kayos_guest_private.dest_ip || true
	for net in 10.0.0.0/8 172.16.0.0/12 192.168.0.0/16; do
		uci add_list "firewall.kayos_guest_private.dest_ip=${net}"
	done
	uci set firewall.kayos_guest_private.target='REJECT'
	uci commit firewall

	uci set wireless.kayos_guest.network='kayos_guest'
	uci commit wireless

	# If VPN is set up, let guests use it too, and extend Kill Switch to them
	if [ "$(uci -q get firewall.kayos_vpn_zone || true)" = "zone" ]; then
		/usr/libexec/kayos/openvpn-ctl.sh ensure-fw >/dev/null 2>&1 || true
	fi
	/usr/libexec/kayos/openvpn-ctl.sh sync-killswitch >/dev/null 2>&1 || true
}

reload_services() {
	/etc/init.d/network reload >/dev/null 2>&1 || true
	/etc/init.d/firewall reload >/dev/null 2>&1 || true
	/etc/init.d/dnsmasq restart >/dev/null 2>&1 || true
	/usr/libexec/kayos/bypass-ctl.sh refresh-route >/dev/null 2>&1 || true
}

case "${1:-}" in
	ensure)
		ensure_guest
		;;
	reload)
		reload_services
		;;
	migrate)
		# Older KayOS versions put the guest Wi-Fi straight on the home network
		if [ "$(uci -q get wireless.kayos_guest || true)" = "wifi-iface" ] &&
			[ "$(uci -q get wireless.kayos_guest.network || true)" != "kayos_guest" ]; then
			ensure_guest
			reload_services
		fi
		;;
	*)
		echo "usage: $0 {ensure|reload|migrate}" >&2
		exit 1
		;;
esac
