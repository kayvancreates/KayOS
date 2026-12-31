#!/bin/sh
set -eu

CONF="/etc/kayos/led.conf"
LED_MODE="auto"
LED_COLOR="#007aff"
LED_BRIGHTNESS=80

if [ -f "$CONF" ]; then
	. "$CONF"
fi

find_led() {
	pat="$1"
	for d in /sys/class/leds/*; do
		[ -d "$d" ] || continue
		b="$(basename "$d")"
		if echo "$b" | grep -qiE "$pat"; then
			echo "$d"
			return 0
		fi
	done
	return 1
}

RED_LED="$(find_led 'red' || true)"
GREEN_LED="$(find_led 'green' || true)"
BLUE_LED="$(find_led 'blue' || true)"

set_led_val() {
	dir="$1"
	val="$2"
	[ -n "$dir" ] && [ -d "$dir" ] || return 0
	max="$(cat "$dir/max_brightness" 2>/dev/null || echo 255)"
	[ -n "$max" ] || max=255
	scaled=$(( val * LED_BRIGHTNESS * max / 25500 ))
	[ "$scaled" -gt "$max" ] && scaled="$max"
	[ "$scaled" -lt 0 ] && scaled=0
	echo none > "$dir/trigger" 2>/dev/null || true
	echo "$scaled" > "$dir/brightness" 2>/dev/null || true
}

apply_hex() {
	hex="$(echo "$1" | tr -d '#' | tr 'a-f' 'A-F')"
	[ "${#hex}" -eq 6 ] || hex="007AFF"
	r=$(( 0x$(echo "$hex" | cut -c1-2) ))
	g=$(( 0x$(echo "$hex" | cut -c3-4) ))
	b=$(( 0x$(echo "$hex" | cut -c5-6) ))
	set_led_val "$RED_LED" "$r"
	set_led_val "$GREEN_LED" "$g"
	set_led_val "$BLUE_LED" "$b"
}

case "${1:-apply}" in
	apply)
		if [ "$LED_MODE" = "night" ]; then
			LED_BRIGHTNESS=0
			set_led_val "$RED_LED" 0
			set_led_val "$GREEN_LED" 0
			set_led_val "$BLUE_LED" 0
		elif [ "$LED_MODE" = "custom" ]; then
			apply_hex "$LED_COLOR"
		else
			# Auto status mode
			if ip -4 addr show dev tun0 2>/dev/null | grep -q 'inet ' || ip -4 addr show dev kayos_wg 2>/dev/null | grep -q 'inet '; then
				apply_hex "#007AFF"
			elif ip -4 route show default 2>/dev/null | grep -vq ' dev tun'; then
				apply_hex "#64D2FF"
			else
				apply_hex "#FF7A00"
			fi
		fi
		;;
	*)
		echo "usage: $0 {apply}" >&2
		exit 1
		;;
esac
