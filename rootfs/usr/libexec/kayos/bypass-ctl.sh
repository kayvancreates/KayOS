#!/bin/sh
set -eu

CONF="/etc/kayos/bypass.conf"
BYPASS_DIR="/etc/kayos/bypass"
GIT_CIDRS="$BYPASS_DIR/git-cidrs.txt"
GIT_DOMAINS="$BYPASS_DIR/git-domains.txt"
DIRECT_MACS="$BYPASS_DIR/direct-macs.txt"
CATEGORIES_FILE="$BYPASS_DIR/categories.txt"
CUSTOM_FILE="$BYPASS_DIR/custom.txt"
DEFAULT_URL="https://raw.githubusercontent.com/Chocolate4U/Iran-clash-rules/release/ircidr.txt"
# OpenWrt 24.10+ gives each dnsmasq instance its own directory: /tmp/dnsmasq.<section>.d
DNSMASQ_CONF_DIR="$(uci -q get dhcp.@dnsmasq[0].confdir || true)"
DNSMASQ_CONF_DIR="${DNSMASQ_CONF_DIR%%,*}"
if [ -z "$DNSMASQ_CONF_DIR" ]; then
	dnsmasq_sec="$(uci -q -X show dhcp.@dnsmasq[0] | sed -n 's/^dhcp\.\([^.=]*\)=dnsmasq$/\1/p' | head -n 1)"
	DNSMASQ_CONF_DIR="/tmp/dnsmasq${dnsmasq_sec:+.$dnsmasq_sec}.d"
fi
DNSMASQ_BYPASS_CONF="${DNSMASQ_CONF_DIR}/kayos-bypass-domains.conf"

has_dnsmasq_nftset() {
	dnsmasq --version 2>&1 | grep -q ' nftset'
}

clean_host() {
	echo "$1" | sed 's|^[A-Za-z]*://||; s|[/?#].*$||; s|:[0-9]*$||; s|^\*\.||'
}

remove_dnsmasq_domains() {
	if [ -f "$DNSMASQ_BYPASS_CONF" ]; then
		rm -f "$DNSMASQ_BYPASS_CONF"
		/etc/init.d/dnsmasq restart >/dev/null 2>&1 || true
	fi
}

mkdir -p "$BYPASS_DIR"

load_conf() {
	BYPASS_ENABLED=0
	BYPASS_URL="$DEFAULT_URL"
	UPDATED_AT=0
	if [ -f "$CONF" ]; then
		. "$CONF"
	fi
}

save_conf() {
	cat > "$CONF" <<EOF
BYPASS_ENABLED=${BYPASS_ENABLED}
BYPASS_URL='${BYPASS_URL}'
UPDATED_AT=${UPDATED_AT}
EOF
	chmod 600 "$CONF"
}

cleanup_rules() {
	nft delete table inet kayos_bypass 2>/dev/null || true
	ip rule del fwmark 0x2a lookup 200 prio 100 2>/dev/null || true
	ip route flush table 200 2>/dev/null || true
}

ensure_fw_allow() {
	if [ "$(uci -q get firewall.kayos_bypass_allow)" != "rule" ]; then
		uci set firewall.kayos_bypass_allow='rule'
		uci set firewall.kayos_bypass_allow.name='KayOS-Bypass-Allow'
		uci set firewall.kayos_bypass_allow.family='ipv4'
		uci set firewall.kayos_bypass_allow.src='lan'
		uci set firewall.kayos_bypass_allow.dest='wan'
		uci set firewall.kayos_bypass_allow.proto='all'
		uci set firewall.kayos_bypass_allow.mark='0x2a'
		uci set firewall.kayos_bypass_allow.target='ACCEPT'
		uci commit firewall
		/etc/init.d/firewall reload >/dev/null 2>&1 || true
	fi
}

# Same exception for the isolated guest network, only once it exists
ensure_fw_allow_guest() {
	[ "$(uci -q get firewall.kayos_guest_zone)" = "zone" ] || return 0
	[ "$(uci -q get firewall.kayos_bypass_allow_guest)" != "rule" ] || return 0
	uci set firewall.kayos_bypass_allow_guest='rule'
	uci set firewall.kayos_bypass_allow_guest.name='KayOS-Bypass-Allow-Guest'
	uci set firewall.kayos_bypass_allow_guest.family='ipv4'
	uci set firewall.kayos_bypass_allow_guest.src='kayos_guest'
	uci set firewall.kayos_bypass_allow_guest.dest='wan'
	uci set firewall.kayos_bypass_allow_guest.proto='all'
	uci set firewall.kayos_bypass_allow_guest.mark='0x2a'
	uci set firewall.kayos_bypass_allow_guest.target='ACCEPT'
	uci commit firewall
	/etc/init.d/firewall reload >/dev/null 2>&1 || true
}

remove_fw_allow() {
	if [ "$(uci -q get firewall.kayos_bypass_allow)" = "rule" ]; then
		uci -q delete firewall.kayos_bypass_allow || true
		uci -q delete firewall.kayos_bypass_allow_guest || true
		uci commit firewall
		/etc/init.d/firewall reload >/dev/null 2>&1 || true
	fi
}

apply_rules() {
	load_conf
	cleanup_rules

	has_direct_macs=0
	tmp_macs="/tmp/kayos-bypass-macs.tmp"
	: > "$tmp_macs"
	if [ -f "$DIRECT_MACS" ]; then
		grep -oE '^([0-9a-fA-F]{2}:){5}[0-9a-fA-F]{2}$' "$DIRECT_MACS" | tr 'A-Z' 'a-z' | sort -u > "$tmp_macs" || true
		[ -s "$tmp_macs" ] && has_direct_macs=1
	fi

	has_categories=0
	tmp_cat_doms="/tmp/kayos-bypass-catdoms.tmp"
	: > "$tmp_cat_doms"
	if [ "$BYPASS_ENABLED" = "1" ] && [ -s "$CATEGORIES_FILE" ]; then
		for cat_id in $(tr ',' ' ' < "$CATEGORIES_FILE"); do
			case "$cat_id" in
				banking)
					printf '%s\n' shaparak.ir bmi.ir bankmellat.ir bsi.ir tejaratbank.ir samanbank.ir sb24.ir blubank.com blubank.ir bpi.ir refah-bank.ir banksepah.ir parsian-bank.ir zarinpal.com idpay.ir >> "$tmp_cat_doms"
					;;
				streaming)
					printf '%s\n' digikala.com snapp.ir snappfood.ir tapsi.ir aparat.com filimo.com namava.ir telewebion.com divar.ir torob.com nobitex.ir balad.ir neshan.org >> "$tmp_cat_doms"
					;;
				gaming)
					printf '%s\n' playstation.net playstation.com xboxlive.com steampowered.com steamcommunity.com epicgames.com riotgames.com battle.net >> "$tmp_cat_doms"
					;;
			esac
		done
		sort -u "$tmp_cat_doms" -o "$tmp_cat_doms"
		[ -s "$tmp_cat_doms" ] && has_categories=1
	fi

	if [ "$BYPASS_ENABLED" != "1" ] && [ "$has_direct_macs" != "1" ]; then
		rm -f "$tmp_macs" "$tmp_cat_doms"
		remove_fw_allow
		remove_dnsmasq_domains
		return 0
	fi
	ensure_fw_allow
	ensure_fw_allow_guest

	# Setup policy routing table 200 pointing to the physical (non-VPN) uplink gateway
	gw=""
	dev=""
	def_line="$(ip -4 route show default | grep -Ev ' dev (tun|wg|kayos_wg)' | head -n 1 || true)"
	if [ -n "$def_line" ]; then
		gw="$(echo "$def_line" | awk '{for(i=1;i<=NF;i++) if($i=="via") print $(i+1)}')"
		dev="$(echo "$def_line" | awk '{for(i=1;i<=NF;i++) if($i=="dev") print $(i+1)}')"
	fi

	# Fallback: query ubus for wwan/wan gateway if main table default was replaced by VPN
	if [ -z "$gw" ] || [ -z "$dev" ]; then
		for iface in wwan wan; do
			info="$(ubus call "network.interface.${iface}" status 2>/dev/null || true)"
			[ -n "$info" ] || continue
			found_dev="$(echo "$info" | awk -F'"' '/"l3_device":/{print $4; exit}')"
			found_gw="$(echo "$info" | awk -F'"' '/"nexthop":/{if($4!="0.0.0.0" && $4!="::"){print $4; exit}}')"
			if [ -n "$found_dev" ] && [ -n "$found_gw" ] && [ "$found_gw" != "0.0.0.0" ]; then
				dev="$found_dev"
				gw="$found_gw"
				break
			fi
		done
	fi

	if [ -n "$gw" ] && [ -n "$dev" ]; then
		# Switch to loose rp_filter (2) so return packets from bypassed sites via wan/wwan
		# are NOT silently dropped while VPN owns the main default route.
		sysctl -w net.ipv4.conf.all.rp_filter=2 >/dev/null 2>&1 || true
		sysctl -w net.ipv4.conf.default.rp_filter=2 >/dev/null 2>&1 || true
		sysctl -w "net.ipv4.conf.${dev}.rp_filter=2" >/dev/null 2>&1 || true

		ip -4 route show dev br-lan | while read -r r; do
			[ -n "$r" ] && ip route replace $r dev br-lan table 200 2>/dev/null || true
		done
		ip -4 route show dev "$dev" | grep -v '^default' | while read -r r; do
			[ -n "$r" ] && ip route replace $r dev "$dev" table 200 2>/dev/null || true
		done
		ip route replace default via "$gw" dev "$dev" table 200 2>/dev/null || true
		ip rule add fwmark 0x2a lookup 200 prio 100 2>/dev/null || true
	fi

	# Collect valid IPv4 CIDRs from git list + custom list only when global bypass is enabled
	tmp_list="/tmp/kayos-bypass-cidrs.tmp"
	: > "$tmp_list"

	if [ "$BYPASS_ENABLED" = "1" ]; then
		if [ -f "$GIT_CIDRS" ]; then
			grep -oE '^([0-9]{1,3}\.){3}[0-9]{1,3}/[0-9]{1,2}$' "$GIT_CIDRS" >> "$tmp_list" || true
		fi

		if [ -f "$CUSTOM_FILE" ]; then
			while IFS= read -r raw || [ -n "$raw" ]; do
				item="$(echo "$raw" | tr -d '\r' | sed 's/^[ \t]*//;s/[ \t]*$//')"
				[ -z "$item" ] && continue
				case "$item" in
					\#*) continue ;;
				esac
				# Accept a pasted web address: https://my.site.ir/page -> my.site.ir
				if ! echo "$item" | grep -qE '^([0-9]{1,3}\.){3}[0-9]{1,3}/[0-9]{1,2}$'; then
					item="$(clean_host "$item")"
				fi
				if echo "$item" | grep -qE '^([0-9]{1,3}\.){3}[0-9]{1,3}/[0-9]{1,2}$'; then
					echo "$item" >> "$tmp_list"
				elif echo "$item" | grep -qE '^([0-9]{1,3}\.){3}[0-9]{1,3}$'; then
					echo "${item}/32" >> "$tmp_list"
				elif echo "$item" | grep -qE '^[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'; then
					# Also match by name, so subdomains and changing addresses are covered
					echo "$item" >> "$tmp_cat_doms"
					has_categories=1
					nslookup "$item" 2>/dev/null | awk '/^Address [0-9]+: /{print $3}' | grep -E '^([0-9]{1,3}\.){3}[0-9]{1,3}$' | sed 's|$|/32|' >> "$tmp_list" || true
				fi
			done < "$CUSTOM_FILE"
		fi
	fi

	sort -u "$tmp_list" -o "$tmp_list"
	count="$(wc -l < "$tmp_list" | tr -d ' ')"
	if [ "$count" -eq 0 ] && [ "$has_direct_macs" != "1" ] && [ "$has_categories" != "1" ]; then
		rm -f "$tmp_list" "$tmp_macs" "$tmp_cat_doms"
		return 0
	fi

	nft_file="/tmp/kayos-bypass.nft"
	{
		echo "table inet kayos_bypass {"
		if [ "$count" -gt 0 ]; then
			echo "  set bypass_v4 {"
			echo "    type ipv4_addr"
			echo "    flags interval"
			echo "    auto-merge"
			echo "    elements = {"
			awk '{printf "      %s,\n", $1}' "$tmp_list"
			echo "    }"
			echo "  }"
		fi
		echo "  set bypass_dyn_v4 {"
		echo "    type ipv4_addr"
		echo "    flags timeout"
		echo "    timeout 1h"
		echo "  }"
		if [ "$has_direct_macs" = "1" ]; then
			echo "  set bypass_macs {"
			echo "    type ether_addr"
			echo "    elements = {"
			awk '{printf "      %s,\n", $1}' "$tmp_macs"
			echo "    }"
			echo "  }"
		fi
		echo "  chain prerouting {"
		echo "    type filter hook prerouting priority mangle; policy accept;"
		[ "$has_direct_macs" = "1" ] && echo "    iifname \"br-lan\" ether saddr @bypass_macs meta mark set 0x2a ct mark set 0x2a"
		[ "$count" -gt 0 ] && echo "    iifname { \"br-lan\", \"br-kguest\" } ip daddr @bypass_v4 meta mark set 0x2a ct mark set 0x2a"
		echo "    iifname { \"br-lan\", \"br-kguest\" } ip daddr @bypass_dyn_v4 meta mark set 0x2a ct mark set 0x2a"
		echo "    iifname { \"br-lan\", \"br-kguest\" } ct mark 0x2a meta mark set 0x2a"
		echo "  }"
		echo "}"
	} > "$nft_file"

	nft -f "$nft_file"
	rm -f "$nft_file" "$tmp_list" "$tmp_macs"

	# Populate dnsmasq-full nftset rules for Iran-hosted domains & active category domains
	if [ "$BYPASS_ENABLED" = "1" ] && has_dnsmasq_nftset && { [ -s "$GIT_DOMAINS" ] || [ "$has_categories" = "1" ]; }; then
		mkdir -p "$DNSMASQ_CONF_DIR"
		tmp_dns="/tmp/kayos-bypass-domains.tmp"
		tmp_all_doms="/tmp/kayos-bypass-alldoms.tmp"
		: > "$tmp_all_doms"
		[ -s "$GIT_DOMAINS" ] && cat "$GIT_DOMAINS" >> "$tmp_all_doms"
		[ -s "$tmp_cat_doms" ] && cat "$tmp_cat_doms" >> "$tmp_all_doms"
		sort -u "$tmp_all_doms" -o "$tmp_all_doms"
		{
			echo "nftset=/ir/4#inet#kayos_bypass#bypass_dyn_v4"
			awk '
				BEGIN { n=0; line="" }
				/^[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/ {
					line = line "/" $0
					n++
					if (n >= 40) {
						print "nftset=" line "/4#inet#kayos_bypass#bypass_dyn_v4"
						n=0; line=""
					}
				}
				END {
					if (n > 0) print "nftset=" line "/4#inet#kayos_bypass#bypass_dyn_v4"
				}
			' "$tmp_all_doms"
		} > "$tmp_dns"
		rm -f "$tmp_all_doms"
		# dnsmasq only reads conf-dir files at startup; a reload just clears its cache,
		# which is enough to refill the nft set when the domain list is unchanged.
		if cmp -s "$tmp_dns" "$DNSMASQ_BYPASS_CONF"; then
			rm -f "$tmp_dns"
			/etc/init.d/dnsmasq reload >/dev/null 2>&1 || true
		else
			mv "$tmp_dns" "$DNSMASQ_BYPASS_CONF"
			/etc/init.d/dnsmasq restart >/dev/null 2>&1 || true
		fi
	else
		remove_dnsmasq_domains
	fi
	rm -f "$tmp_cat_doms"
}

update_list() {
	load_conf
	url="${BYPASS_URL:-$DEFAULT_URL}"
	case "$url" in
		https://*) ;;
		*) echo "Only https:// URLs are allowed" >&2; exit 1 ;;
	esac

	tmp_dl="/tmp/kayos-bypass-dl.tmp"
	tmp_clean="/tmp/kayos-bypass-clean.tmp"
	rm -f "$tmp_dl" "$tmp_clean"

	if command -v uclient-fetch >/dev/null 2>&1; then
		uclient-fetch -q -T 30 -O "$tmp_dl" "$url" || { rm -f "$tmp_dl"; echo "Download failed (check internet connection)" >&2; exit 1; }
	else
		wget -q -T 30 -O "$tmp_dl" "$url" || { rm -f "$tmp_dl"; echo "Download failed (check internet connection)" >&2; exit 1; }
	fi

	# 1. Check if downloaded file is an IPv4 CIDR list (e.g., Chocolate4U, ipverse)
	grep -oE '([0-9]{1,3}\.){3}[0-9]{1,3}/[0-9]{1,2}' "$tmp_dl" | sort -u > "$tmp_clean" || true
	count="$(wc -l < "$tmp_clean" | tr -d ' ')"
	if [ "$count" -ge 10 ]; then
		rm -f "$tmp_dl"
		mv "$tmp_clean" "$GIT_CIDRS"
		UPDATED_AT="$(date +%s)"
		save_conf
		apply_rules
		echo "OK:$count"
		return 0
	fi

	# 2. Otherwise parse as domain list (e.g., bootmortis/iran-hosted-domains domains.txt / clash_rules_other.txt)
	sed 's/\r$//; s/#.*//; s/^[ \t]*//; s/[ \t]*$//; s/^+\.//; s/^\.//' "$tmp_dl" \
		| grep -E '^[A-Za-z0-9]([A-Za-z0-9-]*\.)+[A-Za-z]{2,}$' \
		| grep -vE '\.ir$' \
		| tr 'A-Z' 'a-z' \
		| sort -u > "$tmp_clean" || true
	rm -f "$tmp_dl"

	count="$(wc -l < "$tmp_clean" | tr -d ' ')"
	if [ "$count" -lt 10 ]; then
		rm -f "$tmp_clean"
		echo "Downloaded list contained fewer than 10 valid CIDRs or domains" >&2
		exit 1
	fi

	mv "$tmp_clean" "$GIT_DOMAINS"
	UPDATED_AT="$(date +%s)"
	save_conf
	apply_rules
	echo "OK:$count"
}

cmd="${1:-}"
case "$cmd" in
	apply)
		apply_rules
		;;
	update)
		update_list
		;;
	refresh-route)
		load_conf
		if [ "$BYPASS_ENABLED" = "1" ] || [ -s "$DIRECT_MACS" ]; then
			apply_rules
		fi
		;;
	*)
		echo "usage: $0 {apply|update|refresh-route}" >&2
		exit 1
		;;
esac
