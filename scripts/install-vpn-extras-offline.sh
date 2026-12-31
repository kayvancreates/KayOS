#!/bin/sh
set -eu

TARGET="${1:-root@192.168.1.1}"
SCRIPT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
CACHE_DIR="$SCRIPT_DIR/../firmware-cache/vpn-extras-25.12.7"
mkdir -p "$CACHE_DIR"

BASE_URL="https://downloads.openwrt.org/releases/25.12.7"
KMOD_URL="$BASE_URL/targets/ipq40xx/chromium/kmods/6.12.122-1-82c6f194f8470c4affe052043c255a90"
PKG_BASE="$BASE_URL/packages/arm_cortex-a7_neon-vfpv4/base"
PKG_FEED="$BASE_URL/packages/arm_cortex-a7_neon-vfpv4/packages"

download_if_missing() {
  url="$1"
  file="$CACHE_DIR/$(basename "$url")"
  echo "Downloading/resuming $(basename "$url")..."
  for i in 1 2 3 4 5 6 7 8 9 10; do
    if curl -fL --http1.1 -C - --max-time 120 -o "$file" "$url"; then
      return 0
    fi
    sleep 1
  done
  return 1
}

download_if_missing "$KMOD_URL/kmod-crypto-kpp-6.12.122-r1.apk"
download_if_missing "$KMOD_URL/kmod-crypto-lib-curve25519-6.12.122-r1.apk"
download_if_missing "$KMOD_URL/kmod-crypto-lib-chacha20poly1305-6.12.122-r1.apk"
download_if_missing "$KMOD_URL/kmod-inet-diag-6.12.122-r1.apk"
download_if_missing "$KMOD_URL/kmod-wireguard-6.12.122-r1.apk"
download_if_missing "$PKG_BASE/ip-tiny-6.18.0-r2.apk"
download_if_missing "$PKG_BASE/wireguard-tools-1.0.20260223-r1.apk"
download_if_missing "$PKG_FEED/sing-box-1.13.21-r2.apk"

echo "Uploading packages to $TARGET..."
ssh -o BatchMode=yes "$TARGET" "rm -rf /tmp/kayos-extras && mkdir -p /tmp/kayos-extras"
COPYFILE_DISABLE=1 tar -C "$CACHE_DIR" -cf - . | ssh -o BatchMode=yes "$TARGET" "tar -C /tmp/kayos-extras -xf -"

echo "Installing WireGuard & Sing-box on $TARGET..."
ssh -o BatchMode=yes "$TARGET" '
set -eu
apk add --no-network --allow-untrusted /tmp/kayos-extras/*.apk
rm -rf /tmp/kayos-extras
wg --version
sing-box version | head -n 2
'
