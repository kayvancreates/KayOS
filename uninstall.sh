#!/bin/sh
# KayOS Safe Uninstaller — restores stock OpenWrt LuCI cleanly
# Usage on OpenWrt router over SSH:
#   sh -c "$(wget -qO- https://raw.githubusercontent.com/kayvancreates/KayOS/main/uninstall.sh)"
# Pass --purge to also remove saved configs and VPN profiles in /etc/kayos/
set -eu

PURGE=0
if [ "${1:-}" = "--purge" ]; then
	PURGE=1
fi

echo "Uninstalling KayOS and restoring stock OpenWrt LuCI..."

# 1. Stop KayOS VPN services and restore normal DNS
[ -x /etc/init.d/kayos-vpn ] && /etc/init.d/kayos-vpn stop >/dev/null 2>&1 || true
[ -x /etc/init.d/kayos-vpn ] && /etc/init.d/kayos-vpn disable >/dev/null 2>&1 || true
[ -x /etc/init.d/kayos-singbox ] && /etc/init.d/kayos-singbox stop >/dev/null 2>&1 || true
[ -x /etc/init.d/kayos-singbox ] && /etc/init.d/kayos-singbox disable >/dev/null 2>&1 || true
[ -x /usr/libexec/kayos/vpn-dns.sh ] && /usr/libexec/kayos/vpn-dns.sh disable >/dev/null 2>&1 || true

# 2. Clean nftables tables and policy routing
nft delete table inet kayos_bypass 2>/dev/null || true
nft delete table inet kayos_traffic 2>/dev/null || true
nft delete table inet kayos_pause 2>/dev/null || true
ip rule del fwmark 0x2a lookup 200 prio 100 2>/dev/null || true
ip route flush table 200 2>/dev/null || true

# 3. Restore firewall (re-enable lan->wan if Kill Switch was active, remove KayOS rules)
idx=0
while uci -q get "firewall.@forwarding[$idx]" >/dev/null 2>&1; do
	src="$(uci -q get "firewall.@forwarding[$idx].src" || true)"
	dest="$(uci -q get "firewall.@forwarding[$idx].dest" || true)"
	if [ "$src" = "lan" ] && [ "$dest" = "wan" ]; then
		uci -q delete "firewall.@forwarding[$idx].enabled" || true
	fi
	idx=$((idx + 1))
done
uci -q delete firewall.kayos_bypass_allow || true
for sec in kayos_bypass_allow_guest kayos_guest_zone kayos_guest_wan kayos_guest_to_vpn kayos_guest_dhcp kayos_guest_dns kayos_guest_private; do
	uci -q delete "firewall.${sec}" || true
done
# The guest Wi-Fi depends on the KayOS guest network, so both go together
if [ "$(uci -q get wireless.kayos_guest || true)" = "wifi-iface" ]; then
	uci -q delete wireless.kayos_guest || true
	uci commit wireless
fi
uci -q delete network.kayos_guest || true
uci -q delete network.kayos_guest_dev || true
uci commit network
uci -q delete firewall.kayos_lan_to_vpn || true
uci -q delete firewall.kayos_vpn_zone || true
for sec in $(uci show firewall 2>/dev/null | sed -n 's/^firewall\.\(kayos_\(pause\|sched\)_[a-z0-9]*\)=rule$/\1/p'); do
	uci -q delete "firewall.${sec}" || true
done
uci commit firewall
/etc/init.d/network reload >/dev/null 2>&1 || true
/etc/init.d/firewall reload >/dev/null 2>&1 || true

# 4. Restore stock LuCI /www/index.html and default Bootstrap theme
if [ -f /www/index.html.luci.bak ]; then
	mv -f /www/index.html.luci.bak /www/index.html
else
	cat > /www/index.html <<'EOF'
<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.1//EN" "http://www.w3.org/TR/xhtml11/DTD/xhtml11.dtd">
<html xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta http-equiv="Cache-Control" content="no-cache, no-store, must-revalidate" />
<meta http-equiv="refresh" content="0; URL=cgi-bin/luci/" />
</head>
<body style="background-color: white">
<a style="color: black; font-family: arial, helvetica, sans-serif;" href="cgi-bin/luci/">LuCI - Lua Configuration Interface</a>
</body>
</html>
EOF
fi

uci -q delete luci.themes.KayOS || true
uci set luci.main.mediaurlbase='/luci-static/bootstrap'
uci commit luci

# 5. Clean rpcd member login, local KayOS domains, cron entry, and dnsmasq domain rules
uci -q delete rpcd.kayos_member || true
uci commit rpcd
uci -q delete dhcp.kayos_dom_bare || true
uci -q delete dhcp.kayos_dom_lan || true
uci -q delete dhcp.kayos_dom_os || true
uci -q delete dhcp.kayos_dom_my || true
uci -q delete dhcp.kayos_guest || true
uci commit dhcp
rm -f /tmp/dnsmasq*.d/kayos-bypass-domains.conf

if [ -f /etc/crontabs/root ]; then
	grep -v '/usr/libexec/kayos/timer-tick.sh' /etc/crontabs/root > /tmp/kayos-cron.tmp 2>/dev/null || true
	mv /tmp/kayos-cron.tmp /etc/crontabs/root
fi

# 6. Remove KayOS runtime files
rm -rf \
	/www/kayos \
	/www/luci-static/kayos \
	/www/manifest.webmanifest \
	/www/apple-touch-icon.png \
	/www/apple-touch-icon-precomposed.png \
	/usr/libexec/kayos \
	/usr/share/rpcd/ucode/kayos \
	/usr/share/rpcd/acl.d/kayos.json \
	/usr/share/ucode/luci/template/themes/kayos \
	/etc/init.d/kayos-vpn \
	/etc/init.d/kayos-singbox \
	/etc/hotplug.d/iface/95-kayos-bypass \
	/etc/umdns/kayos.json \
	/tmp/kayos-*

if [ "$PURGE" = "1" ]; then
	rm -rf /etc/kayos
	echo "Purged /etc/kayos user configs."
else
	echo "Kept /etc/kayos user configs (pass --purge to remove them too)."
fi

# 7. Restart core OpenWrt services
/etc/init.d/cron restart >/dev/null 2>&1 || true
/etc/init.d/dnsmasq restart >/dev/null 2>&1 || true
[ -x /etc/init.d/umdns ] && /etc/init.d/umdns restart >/dev/null 2>&1 || true
/etc/init.d/rpcd restart >/dev/null 2>&1 || true
/etc/init.d/uhttpd restart >/dev/null 2>&1 || true

echo "KayOS uninstalled cleanly. Stock OpenWrt LuCI is restored!"
