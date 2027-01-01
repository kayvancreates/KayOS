#!/bin/sh
# KayOS One-Line Installer & Updater for OpenWrt (24.10 / 25.12+)
# Usage on any OpenWrt router over SSH:
#   sh -c "$(wget -qO- https://raw.githubusercontent.com/kayvancreates/KayOS/main/install.sh)"
set -eu

REPO="kayvancreates/KayOS"
TAR_URL="https://codeload.github.com/${REPO}/tar.gz/refs/heads/main"
TMP_DIR="/tmp/kayos-install-$$"

echo "Installing / Updating KayOS from GitHub (${REPO})..."

cleanup() {
	rm -rf "$TMP_DIR"
}
trap cleanup EXIT

mkdir -p "$TMP_DIR"

fetch_file() {
	if command -v uclient-fetch >/dev/null 2>&1; then
		uclient-fetch -q -T 45 -O "$2" "$1"
	elif command -v wget >/dev/null 2>&1; then
		wget -q -T 45 -O "$2" "$1"
	elif command -v curl >/dev/null 2>&1; then
		curl -fsSL --max-time 45 -o "$2" "$1"
	else
		echo "Error: uclient-fetch, wget, or curl is required." >&2
		exit 1
	fi
}

if [ -n "${KAYOS_ARCHIVE:-}" ]; then
	echo "1/4 Using the verified release archive..."
	cp "$KAYOS_ARCHIVE" "$TMP_DIR/kayos.tar.gz"
else
	echo "1/4 Downloading latest KayOS archive..."
	fetch_file "$TAR_URL" "$TMP_DIR/kayos.tar.gz"
fi

echo "2/4 Extracting files..."
tar -xzf "$TMP_DIR/kayos.tar.gz" -C "$TMP_DIR"
ROOTFS="$(find "$TMP_DIR" -maxdepth 2 -type d -name rootfs | head -n 1)"
if [ -z "$ROOTFS" ] || [ ! -d "$ROOTFS" ]; then
	echo "Error: rootfs directory not found in downloaded archive." >&2
	exit 1
fi

# System folders must stay owned by root, whoever built the archive
chown -R 0:0 "$ROOTFS"
KAYOS_VERSION="$(sed -n "s/^const KAYOS_VERSION = '\([0-9.]*\)';.*/\1/p" "$ROOTFS/usr/share/rpcd/ucode/kayos" | head -n 1)"

if [ -f /www/index.html ] && [ ! -f /www/index.html.luci.bak ]; then
	cp /www/index.html /www/index.html.luci.bak
fi

mkdir -p /etc/kayos/openvpn /etc/kayos/bypass /etc/kayos/wireguard /etc/kayos/singbox /etc/hotplug.d/iface /etc/crontabs /etc/umdns /usr/libexec/kayos /usr/share/rpcd/ucode /usr/share/rpcd/acl.d /usr/share/ucode/luci/template/themes/kayos /www/kayos/fonts /www/kayos/locales /www/luci-static/kayos

echo "3/4 Installing KayOS rootfs (preserving existing user configs)..."
(cd "$ROOTFS" && tar -cf - .) | tar -C / -xf -

echo "4/4 Configuring permissions, cache-busting, DNS & services..."
chmod 0755 \
	/usr/libexec/kayos/openvpn-ctl.sh \
	/usr/libexec/kayos/bypass-ctl.sh \
	/usr/libexec/kayos/led-ctl.sh \
	/usr/libexec/kayos/timer-tick.sh \
	/usr/libexec/kayos/vpn-engines.sh \
	/usr/libexec/kayos/vpn-dns.sh \
	/usr/libexec/kayos/vpn-up.sh \
	/usr/libexec/kayos/vpn-down.sh \
	/usr/libexec/kayos/dns-ctl.sh \
	/usr/libexec/kayos/watchdog-ctl.sh \
	/usr/libexec/kayos/traffic-ctl.sh \
	/usr/libexec/kayos/self-update.sh \
	/usr/libexec/kayos/guest-ctl.sh \
	/usr/libexec/kayos/pause-ctl.sh \
	/usr/libexec/kayos/session-ctl.sh \
	/etc/init.d/kayos-vpn \
	/etc/init.d/kayos-singbox \
	/etc/hotplug.d/iface/95-kayos-bypass

chmod 0644 /usr/share/rpcd/ucode/kayos /usr/share/rpcd/acl.d/kayos.json
chmod 0700 /etc/kayos /etc/kayos/openvpn /etc/kayos/bypass /etc/kayos/wireguard /etc/kayos/singbox

# Cache-bust style.css and app.js in /www/index.html so browsers immediately load updates
VER="$(date +%s)"
sed -i "s|/kayos/style\.css[^\"]*|/kayos/style.css?v=${VER}|g; s|/kayos/\([a-z0-9-]*\)\.js[^\"]*|/kayos/\1.js?v=${VER}|g" /www/index.html
# Imported modules need the same version stamp, or browsers keep the old copies
for js in /www/kayos/*.js; do
	sed -i "s|\./\([a-z0-9-]*\)\.js\(?v=[0-9]*\)\{0,1\}|./\1.js?v=${VER}|g" "$js"
done

# Save installed version stamp
COMMIT_SHA="${KAYOS_BUILD:-}"
[ -n "$COMMIT_SHA" ] || COMMIT_SHA="$(fetch_file "https://api.github.com/repos/${REPO}/commits/main" - 2>/dev/null | awk -F'"' '/"sha":/{print substr($4,1,7); exit}' || echo 'main')"
printf '{"version":"%s","commit":"%s","updated_at":%s}\n' "$KAYOS_VERSION" "${COMMIT_SHA:-main}" "$VER" > /etc/kayos/version.json
chmod 0600 /etc/kayos/version.json

touch /etc/crontabs/root
# Always rewrite the line: older deploys could leave a broken one behind
sed -i "\|/usr/libexec/kayos/timer-tick.sh|d" /etc/crontabs/root
echo "* * * * * /usr/libexec/kayos/timer-tick.sh" >> /etc/crontabs/root
/etc/init.d/cron enable >/dev/null 2>&1 || true
/etc/init.d/cron restart >/dev/null 2>&1 || true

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

/usr/libexec/kayos/led-ctl.sh apply >/dev/null 2>&1 || true
/usr/libexec/kayos/traffic-ctl.sh sync >/dev/null 2>&1 || true
/usr/libexec/kayos/guest-ctl.sh migrate >/dev/null 2>&1 || true
/usr/libexec/kayos/openvpn-ctl.sh sync-killswitch >/dev/null 2>&1 || true
/etc/init.d/rpcd restart
/etc/init.d/uhttpd restart

if [ -d /sys/class/net/tun0 ] || ip link show dev kayos_wg 2>/dev/null | grep -q 'UP'; then
	/usr/libexec/kayos/vpn-dns.sh enable >/dev/null 2>&1 || true
	/usr/libexec/kayos/bypass-ctl.sh refresh-route >/dev/null 2>&1 || true
fi

echo ""
echo "KayOS v${KAYOS_VERSION} installed successfully!"
echo "Open: http://kayos.local  or  http://${LAN_IP}/"
