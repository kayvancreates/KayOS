#!/bin/sh
set -eu

CONF_DIR="/etc/kayos"
OVPN_DIR="$CONF_DIR/openvpn"
CONF="$CONF_DIR/vpn.conf"

mkdir -p "$OVPN_DIR"

load_conf() {
	ENABLED=0
	ACTIVE_ID=""
	KILL_SWITCH=0
	if [ -f "$CONF" ]; then
		. "$CONF"
	fi
}

save_conf() {
	cat > "$CONF" <<EOF
ENABLED=${ENABLED}
ACTIVE_ID='${ACTIVE_ID}'
KILL_SWITCH=${KILL_SWITCH}
EOF
	chmod 600 "$CONF"
}

ensure_fw() {
	changed=0

	if [ "$(uci -q get network.kayos_vpn)" != "interface" ]; then
		uci set network.kayos_vpn='interface'
		uci set network.kayos_vpn.proto='none'
		uci set network.kayos_vpn.device='tun0'
		uci commit network
		/etc/init.d/network reload >/dev/null 2>&1 || true
		changed=1
	fi

	if [ "$(uci -q get firewall.kayos_vpn_zone)" != "zone" ]; then
		uci set firewall.kayos_vpn_zone='zone'
		uci set firewall.kayos_vpn_zone.name='kayos_vpn'
		uci set firewall.kayos_vpn_zone.input='REJECT'
		uci set firewall.kayos_vpn_zone.output='ACCEPT'
		uci set firewall.kayos_vpn_zone.forward='REJECT'
		uci set firewall.kayos_vpn_zone.masq='1'
		uci set firewall.kayos_vpn_zone.mtu_fix='1'
		uci add_list firewall.kayos_vpn_zone.network='kayos_vpn'
		changed=1
	fi

	if [ "$(uci -q get firewall.kayos_lan_to_vpn)" != "forwarding" ]; then
		uci set firewall.kayos_lan_to_vpn='forwarding'
		uci set firewall.kayos_lan_to_vpn.src='lan'
		uci set firewall.kayos_lan_to_vpn.dest='kayos_vpn'
		changed=1
	fi

	if [ "$changed" = "1" ]; then
		uci commit firewall
		/etc/init.d/firewall reload >/dev/null 2>&1 || true
	fi
}

apply_killswitch() {
	block="$1"
	idx=0
	found=""
	while uci -q get "firewall.@forwarding[$idx]" >/dev/null 2>&1; do
		src="$(uci -q get "firewall.@forwarding[$idx].src" || true)"
		dest="$(uci -q get "firewall.@forwarding[$idx].dest" || true)"
		if [ "$src" = "lan" ] && [ "$dest" = "wan" ]; then
			found="firewall.@forwarding[$idx]"
			break
		fi
		idx=$((idx + 1))
	done

	[ -n "$found" ] || return 0

	if [ "$block" = "1" ]; then
		uci set "${found}.enabled=0"
	else
		uci -q delete "${found}.enabled" || true
	fi
	uci commit firewall
	/etc/init.d/firewall reload >/dev/null 2>&1 || true
}

cmd="${1:-}"
case "$cmd" in
	ensure-fw)
		ensure_fw
		;;
	connect)
		id="${2:-}"
		case "$id" in
			""|*[!a-z0-9_-]*)
				echo "invalid profile id" >&2
				exit 1
				;;
		esac
		[ -f "$OVPN_DIR/${id}.ovpn" ] || { echo "profile not found" >&2; exit 1; }
		load_conf
		ENABLED=1
		ACTIVE_ID="$id"
		save_conf
		ensure_fw
		if [ "$KILL_SWITCH" = "1" ]; then
			apply_killswitch 1
		else
			apply_killswitch 0
		fi
		# Stop other VPN engines first for clean mutual exclusion
		[ -x /etc/init.d/kayos-singbox ] && /etc/init.d/kayos-singbox stop >/dev/null 2>&1 || true
		if [ "$(uci -q get network.kayos_wg)" = "interface" ]; then
			uci set network.kayos_wg.disabled='1'
			uci commit network
			ifdown kayos_wg >/dev/null 2>&1 || true
		fi
		/etc/init.d/kayos-vpn enable >/dev/null 2>&1 || true
		/etc/init.d/kayos-vpn restart >/dev/null 2>&1 || true
		(
			i=0
			while [ "$i" -lt 15 ]; do
				if [ -d /sys/class/net/tun0 ] && ip -4 addr show dev tun0 2>/dev/null | grep -q 'inet '; then
					[ -x /usr/libexec/kayos/vpn-dns.sh ] && /usr/libexec/kayos/vpn-dns.sh enable
					[ -x /usr/libexec/kayos/bypass-ctl.sh ] && /usr/libexec/kayos/bypass-ctl.sh refresh-route
					[ -x /usr/libexec/kayos/led-ctl.sh ] && /usr/libexec/kayos/led-ctl.sh apply
					break
				fi
				sleep 1
				i=$((i + 1))
			done
		) >/dev/null 2>&1 &
		[ -x /usr/libexec/kayos/bypass-ctl.sh ] && /usr/libexec/kayos/bypass-ctl.sh refresh-route >/dev/null 2>&1 || true
		[ -x /usr/libexec/kayos/led-ctl.sh ] && /usr/libexec/kayos/led-ctl.sh apply >/dev/null 2>&1 || true
		;;
	disconnect)
		load_conf
		ENABLED=0
		save_conf
		/etc/init.d/kayos-vpn stop >/dev/null 2>&1 || true
		[ -x /usr/libexec/kayos/vpn-dns.sh ] && /usr/libexec/kayos/vpn-dns.sh disable >/dev/null 2>&1 || true
		apply_killswitch 0
		[ -x /usr/libexec/kayos/bypass-ctl.sh ] && /usr/libexec/kayos/bypass-ctl.sh refresh-route >/dev/null 2>&1 || true
		[ -x /usr/libexec/kayos/led-ctl.sh ] && /usr/libexec/kayos/led-ctl.sh apply >/dev/null 2>&1 || true
		;;
	set-killswitch)
		ks="${2:-0}"
		[ "$ks" = "1" ] && ks=1 || ks=0
		load_conf
		KILL_SWITCH="$ks"
		save_conf
		if [ "$ENABLED" = "1" ] && [ "$KILL_SWITCH" = "1" ]; then
			apply_killswitch 1
		else
			apply_killswitch 0
		fi
		;;
	*)
		echo "usage: $0 {ensure-fw|connect <id>|disconnect|set-killswitch <0|1>}" >&2
		exit 1
		;;
esac
