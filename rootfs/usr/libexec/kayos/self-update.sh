#!/bin/sh
# KayOS Self-Updater (triggered from System -> Check for Updates)
set -eu

URL="https://raw.githubusercontent.com/kayvancreates/KayOS/main/install.sh"
TMP="/tmp/kayos-install.sh"
rm -f "$TMP"

if command -v uclient-fetch >/dev/null 2>&1; then
	uclient-fetch -q -T 25 -O "$TMP" "$URL"
elif command -v wget >/dev/null 2>&1; then
	wget -q -T 25 -O "$TMP" "$URL"
elif command -v curl >/dev/null 2>&1; then
	curl -fsSL --max-time 25 -o "$TMP" "$URL"
else
	echo "No HTTP client available" >&2
	exit 1
fi

sh "$TMP"
rm -f "$TMP"
