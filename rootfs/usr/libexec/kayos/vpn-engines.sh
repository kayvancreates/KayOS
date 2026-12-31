#!/bin/sh
set -eu

OVPN_CTL="/usr/libexec/kayos/openvpn-ctl.sh"
BYPASS_CTL="/usr/libexec/kayos/bypass-ctl.sh"
LED_CTL="/usr/libexec/kayos/led-ctl.sh"
VPN_DNS="/usr/libexec/kayos/vpn-dns.sh"
WG_DIR="/etc/kayos/wireguard"
SB_DIR="/etc/kayos/singbox"
SB_CONF="/etc/kayos/singbox.conf"

mkdir -p "$WG_DIR" "$SB_DIR"

sync_killswitch() {
	[ -x "$OVPN_CTL" ] && "$OVPN_CTL" sync-killswitch >/dev/null 2>&1 || true
}

# Keep an active Kill Switch block in place while moving between profiles,
# and always settle on the correct state, even if connecting fails half-way.
begin_switch() {
	export KAYOS_SWITCHING=1
	trap 'unset KAYOS_SWITCHING; sync_killswitch' EXIT
}

stop_all() {
	# Stop OpenVPN
	[ -x "$OVPN_CTL" ] && "$OVPN_CTL" disconnect >/dev/null 2>&1 || true

	# Stop Sing-box
	if [ -f "$SB_CONF" ]; then
		sed -i 's/^SB_ENABLED=.*/SB_ENABLED=0/' "$SB_CONF" 2>/dev/null || true
	fi
	[ -x /etc/init.d/kayos-singbox ] && /etc/init.d/kayos-singbox stop >/dev/null 2>&1 || true

	# Stop WireGuard
	if [ "$(uci -q get network.kayos_wg)" = "interface" ]; then
		uci set network.kayos_wg.disabled='1'
		uci commit network
		ifdown kayos_wg >/dev/null 2>&1 || true
	fi
	[ -x "$VPN_DNS" ] && "$VPN_DNS" disable >/dev/null 2>&1 || true
}

ensure_vpn_fw_net() {
	netname="$1"
	[ -x "$OVPN_CTL" ] && "$OVPN_CTL" ensure-fw >/dev/null 2>&1 || true
	if ! uci -q get firewall.kayos_vpn_zone.network | grep -qw "$netname"; then
		uci add_list "firewall.kayos_vpn_zone.network=${netname}"
		uci commit firewall
		/etc/init.d/firewall reload >/dev/null 2>&1 || true
	fi
}

cmd="${1:-}"
case "$cmd" in
	stop-all)
		stop_all
		sync_killswitch
		[ -x "$BYPASS_CTL" ] && "$BYPASS_CTL" refresh-route >/dev/null 2>&1 || true
		[ -x "$LED_CTL" ] && "$LED_CTL" apply >/dev/null 2>&1 || true
		;;
	wg-connect)
		id="${2:-}"
		case "$id" in ""|*[!a-z0-9_-]*) echo "invalid id" >&2; exit 1 ;; esac
		json_file="$WG_DIR/${id}.json"
		[ -f "$json_file" ] || { echo "wg profile not found" >&2; exit 1; }
		begin_switch
		stop_all
		ensure_vpn_fw_net "kayos_wg"

		ucode -e "
import { readfile } from 'fs';
import { cursor } from 'uci';
const cfg = json(readfile('${json_file}'));
const uci = cursor();
uci.set('network', 'kayos_wg', 'interface');
uci.set('network', 'kayos_wg', 'proto', 'wireguard');
uci.set('network', 'kayos_wg', 'private_key', cfg.private_key);
uci.set('network', 'kayos_wg', 'addresses', cfg.addresses);
if (cfg.mtu) uci.set('network', 'kayos_wg', 'mtu', '' + cfg.mtu);
uci.set('network', 'kayos_wg', 'disabled', '0');

uci.set('network', 'kayos_wg_peer', 'wireguard_kayos_wg');
uci.set('network', 'kayos_wg_peer', 'public_key', cfg.public_key);
if (cfg.preshared_key) uci.set('network', 'kayos_wg_peer', 'preshared_key', cfg.preshared_key);
else uci.delete('network', 'kayos_wg_peer', 'preshared_key');
uci.set('network', 'kayos_wg_peer', 'endpoint_host', cfg.endpoint_host);
uci.set('network', 'kayos_wg_peer', 'endpoint_port', '' + cfg.endpoint_port);
uci.set('network', 'kayos_wg_peer', 'allowed_ips', ['0.0.0.0/0']);
uci.set('network', 'kayos_wg_peer', 'route_allowed_ips', '1');
uci.set('network', 'kayos_wg_peer', 'persistent_keepalive', '' + (cfg.keepalive || 25));
uci.commit('network');
"
		printf "WG_ACTIVE_ID='%s'\n" "$id" > /etc/kayos/wg.conf
		chmod 600 /etc/kayos/wg.conf
		sync_killswitch
		/etc/init.d/network reload >/dev/null 2>&1 || true
		ifup kayos_wg >/dev/null 2>&1 || true
		(
			i=0
			while [ "$i" -lt 6 ]; do
				if ip link show dev kayos_wg 2>/dev/null | grep -q 'UP'; then
					[ -x "$VPN_DNS" ] && "$VPN_DNS" enable
					[ -x "$BYPASS_CTL" ] && "$BYPASS_CTL" refresh-route
					break
				fi
				sleep 1
				i=$((i + 1))
			done
		) >/dev/null 2>&1 &
		[ -x "$BYPASS_CTL" ] && "$BYPASS_CTL" refresh-route >/dev/null 2>&1 || true
		[ -x "$LED_CTL" ] && "$LED_CTL" apply >/dev/null 2>&1 || true
		;;
	wg-disconnect)
		if [ "$(uci -q get network.kayos_wg)" = "interface" ]; then
			uci set network.kayos_wg.disabled='1'
			uci commit network
			ifdown kayos_wg >/dev/null 2>&1 || true
		fi
		sync_killswitch
		[ -x "$VPN_DNS" ] && "$VPN_DNS" disable >/dev/null 2>&1 || true
		[ -x "$BYPASS_CTL" ] && "$BYPASS_CTL" refresh-route >/dev/null 2>&1 || true
		[ -x "$LED_CTL" ] && "$LED_CTL" apply >/dev/null 2>&1 || true
		;;
	sb-connect)
		id="${2:-}"
		case "$id" in ""|*[!a-z0-9_-]*) echo "invalid id" >&2; exit 1 ;; esac
		[ -f "$SB_DIR/${id}.json" ] || { echo "sing-box profile not found" >&2; exit 1; }
		begin_switch
		stop_all
		[ -x "$OVPN_CTL" ] && "$OVPN_CTL" ensure-fw >/dev/null 2>&1 || true
		cat > "$SB_CONF" <<EOF
SB_ENABLED=1
SB_ACTIVE_ID='${id}'
EOF
		chmod 600 "$SB_CONF"
		sync_killswitch
		/etc/init.d/kayos-singbox enable >/dev/null 2>&1 || true
		/etc/init.d/kayos-singbox restart >/dev/null 2>&1 || true
		(
			i=0
			while [ "$i" -lt 6 ]; do
				if [ -d /sys/class/net/tun0 ]; then
					[ -x "$VPN_DNS" ] && "$VPN_DNS" enable
					[ -x "$BYPASS_CTL" ] && "$BYPASS_CTL" refresh-route
					break
				fi
				sleep 1
				i=$((i + 1))
			done
		) >/dev/null 2>&1 &
		[ -x "$BYPASS_CTL" ] && "$BYPASS_CTL" refresh-route >/dev/null 2>&1 || true
		[ -x "$LED_CTL" ] && "$LED_CTL" apply >/dev/null 2>&1 || true
		;;
	sb-disconnect)
		cat > "$SB_CONF" <<EOF
SB_ENABLED=0
SB_ACTIVE_ID=''
EOF
		chmod 600 "$SB_CONF"
		sync_killswitch
		/etc/init.d/kayos-singbox stop >/dev/null 2>&1 || true
		[ -x "$VPN_DNS" ] && "$VPN_DNS" disable >/dev/null 2>&1 || true
		[ -x "$BYPASS_CTL" ] && "$BYPASS_CTL" refresh-route >/dev/null 2>&1 || true
		[ -x "$LED_CTL" ] && "$LED_CTL" apply >/dev/null 2>&1 || true
		;;
	*)
		echo "usage: $0 {stop-all|wg-connect <id>|wg-disconnect|sb-connect <id>|sb-disconnect}" >&2
		exit 1
		;;
esac
