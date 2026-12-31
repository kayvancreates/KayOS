#!/bin/sh
set -eu

TARGET="${1:-root@192.168.1.1}"
SCRIPT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
CACHE_DIR="$SCRIPT_DIR/../firmware-cache/openvpn-25.12.7"
mkdir -p "$CACHE_DIR"

BASE_URL="https://downloads.openwrt.org/releases/25.12.7"
TARGET_PKGS="$BASE_URL/targets/ipq40xx/chromium/packages"
KMOD_URL="$BASE_URL/targets/ipq40xx/chromium/kmods/6.12.122-1-82c6f194f8470c4affe052043c255a90"
PKG_BASE="$BASE_URL/packages/arm_cortex-a7_neon-vfpv4/base"
PKG_FEED="$BASE_URL/packages/arm_cortex-a7_neon-vfpv4/packages"

download_if_missing() {
  url="$1"
  file="$CACHE_DIR/$(basename "$url")"
  if [ ! -s "$file" ]; then
    echo "Downloading $(basename "$url")..."
    curl -fL --http1.1 --retry 4 --retry-delay 2 --max-time 90 -o "$file" "$url"
  else
    echo "Cached $(basename "$url")"
  fi
}

download_if_missing "$KMOD_URL/kmod-tun-6.12.122-r1.apk"
download_if_missing "$KMOD_URL/kmod-udptunnel4-6.12.122-r1.apk"
download_if_missing "$KMOD_URL/kmod-udptunnel6-6.12.122-r1.apk"
download_if_missing "$KMOD_URL/kmod-crypto-aead-6.12.122-r1.apk"
download_if_missing "$KMOD_URL/kmod-crypto-ctr-6.12.122-r1.apk"
download_if_missing "$KMOD_URL/kmod-crypto-gf128-6.12.122-r1.apk"
download_if_missing "$KMOD_URL/kmod-crypto-ghash-6.12.122-r1.apk"
download_if_missing "$KMOD_URL/kmod-crypto-gcm-6.12.122-r1.apk"
download_if_missing "$KMOD_URL/kmod-crypto-chacha20poly1305-6.12.122-r1.apk"
download_if_missing "$KMOD_URL/kmod-crypto-lib-chacha20-6.12.122-r1.apk"
download_if_missing "$KMOD_URL/kmod-crypto-lib-poly1305-6.12.122-r1.apk"
download_if_missing "$KMOD_URL/kmod-ovpn-backports-6.12.122.7.3.0.2026111400-r1.apk"
download_if_missing "$TARGET_PKGS/libatomic1-14.3.0-r5.apk"
download_if_missing "$PKG_BASE/libopenssl3-3.5.10-r1.apk"
download_if_missing "$PKG_BASE/libnl-core200-3.12.0-r1.apk"
download_if_missing "$PKG_BASE/libnl-genl200-3.12.0-r1.apk"
download_if_missing "$PKG_FEED/libcap-ng-0.8.4-r2.apk"
download_if_missing "$PKG_FEED/liblzo2-2.10-r5.apk"
download_if_missing "$PKG_FEED/liblz4-1-1.10.0-r1.apk"
download_if_missing "$PKG_FEED/openvpn-openssl-2.7.10-r1.apk"

echo "Uploading packages to $TARGET..."
ssh -o BatchMode=yes "$TARGET" "rm -rf /tmp/kayos-apks && mkdir -p /tmp/kayos-apks"
COPYFILE_DISABLE=1 tar -C "$CACHE_DIR" -cf - . | ssh -o BatchMode=yes "$TARGET" "tar -C /tmp/kayos-apks -xf -"

echo "Installing OpenVPN packages on $TARGET..."
ssh -o BatchMode=yes "$TARGET" '
set -eu
apk add --no-network --allow-untrusted /tmp/kayos-apks/*.apk
rm -rf /tmp/kayos-apks
modprobe tun 2>/dev/null || insmod tun 2>/dev/null || true
ls -l /dev/net/tun
openvpn --version | head -n 2
'
