#!/bin/sh
set -eu

TARGET="${1:-root@192.168.1.1}"
SCRIPT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
ROOTFS_DIR="$SCRIPT_DIR/../rootfs"
LOCAL_SHA="$(git -C "$SCRIPT_DIR/.." rev-parse --short HEAD 2>/dev/null || echo dev)"

echo "Backing up original LuCI index.html (if first install) on $TARGET..."
ssh "$TARGET" '
if [ -f /www/index.html ] && [ ! -f /www/index.html.luci.bak ]; then
  cp /www/index.html /www/index.html.luci.bak
fi
mkdir -p /etc/kayos/openvpn /etc/kayos/bypass /etc/kayos/wireguard /etc/kayos/singbox /etc/hotplug.d/iface /etc/crontabs /etc/umdns /usr/libexec/kayos /usr/share/rpcd/ucode /usr/share/rpcd/acl.d /usr/share/ucode/luci/template/themes/kayos /www/kayos/fonts /www/kayos/locales /www/luci-static/kayos
'

echo "Deploying KayOS rootfs to $TARGET..."
COPYFILE_DISABLE=1 tar -C "$ROOTFS_DIR" -cf - . | ssh "$TARGET" "tar -C / -xf -"

echo "Setting permissions, hostname, cache-busting, and restarting rpcd & uhttpd..."
ssh "$TARGET" "LOCAL_SHA='$LOCAL_SHA';" '
set -eu
chmod 0755 /usr/libexec/kayos/openvpn-ctl.sh /usr/libexec/kayos/bypass-ctl.sh /usr/libexec/kayos/led-ctl.sh /usr/libexec/kayos/timer-tick.sh /usr/libexec/kayos/vpn-engines.sh /usr/libexec/kayos/vpn-dns.sh /usr/libexec/kayos/vpn-up.sh /usr/libexec/kayos/vpn-down.sh /usr/libexec/kayos/dns-ctl.sh /usr/libexec/kayos/watchdog-ctl.sh /usr/libexec/kayos/traffic-ctl.sh /usr/libexec/kayos/self-update.sh /etc/init.d/kayos-vpn /etc/init.d/kayos-singbox /etc/hotplug.d/iface/95-kayos-bypass
chmod 0644 /usr/share/rpcd/ucode/kayos /usr/share/rpcd/acl.d/kayos.json
chmod 0700 /etc/kayos /etc/kayos/openvpn /etc/kayos/bypass /etc/kayos/wireguard /etc/kayos/singbox
VER="$(date +%s)"
sed -i "s|/kayos/style\.css[^\"]*|/kayos/style.css?v=${VER}|g; s|/kayos/app\.js[^\"]*|/kayos/app.js?v=${VER}|g" /www/index.html
printf "{\"version\":\"1.4.0\",\"commit\":\"%s\",\"updated_at\":%s}\n" "$LOCAL_SHA" "$VER" > /etc/kayos/version.json
chmod 0600 /etc/kayos/version.json
touch /etc/crontabs/root
if ! grep -q '/usr/libexec/kayos/timer-tick.sh' /etc/crontabs/root 2>/dev/null; then
  echo '* * * * * /usr/libexec/kayos/timer-tick.sh' >> /etc/crontabs/root
fi
/etc/init.d/cron enable >/dev/null 2>&1 || true
/etc/init.d/cron restart >/dev/null 2>&1 || true
/usr/libexec/kayos/led-ctl.sh apply >/dev/null 2>&1 || true
uci set system.@system[0].hostname="KayOS"
uci commit system
LAN_IP="$(uci -q get network.lan.ipaddr || echo 192.168.1.1)"
uci -q delete dhcp.kayos_dom_os || true
uci -q delete dhcp.kayos_dom_my || true
uci set dhcp.kayos_dom_bare="domain"
uci set dhcp.kayos_dom_bare.name="kayos"
uci set dhcp.kayos_dom_bare.ip="$LAN_IP"
uci set dhcp.kayos_dom_lan="domain"
uci set dhcp.kayos_dom_lan.name="kayos.lan"
uci set dhcp.kayos_dom_lan.ip="$LAN_IP"
uci commit dhcp
/etc/init.d/dnsmasq restart >/dev/null 2>&1 || true
if [ -x /etc/init.d/umdns ]; then
  uci -q delete umdns.@umdns[0].network || true
  uci add_list umdns.@umdns[0].network="lan"
  uci commit umdns
  /etc/init.d/umdns enable >/dev/null 2>&1 || true
  /etc/init.d/umdns restart >/dev/null 2>&1 || true
fi
uci set luci.themes.KayOS="/luci-static/kayos"
uci set luci.main.mediaurlbase="/luci-static/kayos"
uci commit luci
/usr/libexec/kayos/traffic-ctl.sh sync >/dev/null 2>&1 || true
/etc/init.d/system reload >/dev/null 2>&1 || true
/etc/init.d/rpcd restart
/etc/init.d/uhttpd restart
if [ -d /sys/class/net/tun0 ] || ip link show dev kayos_wg 2>/dev/null | grep -q 'UP'; then
  /usr/libexec/kayos/vpn-dns.sh enable >/dev/null 2>&1 || true
  /usr/libexec/kayos/bypass-ctl.sh refresh-route >/dev/null 2>&1 || true
fi
'

echo "KayOS deployed successfully to $TARGET!"
