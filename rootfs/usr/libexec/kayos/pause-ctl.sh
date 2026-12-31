#!/bin/sh
# KayOS Instant Pause
# OpenWrt's firewall always lets already-open connections continue, so a paused
# device could keep streaming. This drops its traffic before that shortcut.
set -eu

sync_pause() {
	macs="$(uci -q show firewall | sed -n "s/^firewall\.kayos_[a-z]*_[0-9a-f]*\.src_mac='\([0-9a-fA-F:]\{17\}\)'$/\1/p" | sort -u | tr '\n' ',' | sed 's/,$//')"
	if [ -z "$macs" ]; then
		nft delete table inet kayos_pause 2>/dev/null || true
		return 0
	fi
	# Declared, deleted and rebuilt in one transaction, so there is never a gap
	nft -f - <<EOF
table inet kayos_pause
delete table inet kayos_pause
table inet kayos_pause {
	chain forward {
		type filter hook forward priority filter - 5; policy accept;
		ether saddr { $macs } drop
	}
}
EOF
}

case "${1:-}" in
	sync) sync_pause ;;
	*) echo "usage: $0 {sync}" >&2; exit 1 ;;
esac
