#!/bin/sh
# KayOS Self-Updater (triggered from System -> Check for Updates)
# Installs the latest published GitHub Release, only when it is newer than the
# installed version and its checksum matches.
set -eu

REPO="kayvancreates/KayOS"
API_URL="https://api.github.com/repos/${REPO}/releases/latest"
BACKEND="/usr/share/rpcd/ucode/kayos"
WORK="/tmp/kayos-selfupdate"

fetch() {
	if command -v uclient-fetch >/dev/null 2>&1; then
		uclient-fetch -q -T 45 -O "$2" "$1"
	elif command -v wget >/dev/null 2>&1; then
		wget -q -T 45 -O "$2" "$1"
	elif command -v curl >/dev/null 2>&1; then
		curl -fsSL --max-time 45 -o "$2" "$1"
	else
		echo "No HTTP client available" >&2
		return 1
	fi
}

fail() {
	echo "Update stopped: $1" >&2
	exit 1
}

# Succeeds when version $1 is newer than version $2 (1.10.0 > 1.9.0)
is_newer() {
	awk -v a="$1" -v b="$2" 'BEGIN {
		split(a, x, "."); split(b, y, ".")
		for (i = 1; i <= 3; i++) {
			if (x[i] + 0 > y[i] + 0) exit 0
			if (x[i] + 0 < y[i] + 0) exit 1
		}
		exit 1
	}'
}

# Wrapped in a function so the shell has read it all before this file is replaced
main() {
	rm -rf "$WORK"
	mkdir -p "$WORK"
	trap 'rm -rf "$WORK"' EXIT

	installed="$(sed -n "s/^const KAYOS_VERSION = '\([0-9.]*\)';.*/\1/p" "$BACKEND" | head -n 1)"
	[ -n "$installed" ] || fail "cannot read the installed version"

	fetch "$API_URL" "$WORK/latest.json" || fail "cannot reach GitHub"
	tag="$(sed -n 's/.*"tag_name"[ ]*:[ ]*"\([^"]*\)".*/\1/p' "$WORK/latest.json" | head -n 1)"
	latest="${tag#v}"
	echo "$latest" | grep -qE '^[0-9]+\.[0-9]+\.[0-9]+$' || fail "unexpected release name"

	if ! is_newer "$latest" "$installed"; then
		echo "Already up to date (installed $installed, latest release $latest)."
		return 0
	fi

	name="kayos-${tag}.tar.gz"
	base="https://github.com/${REPO}/releases/download/${tag}"
	fetch "$base/$name" "$WORK/$name" || fail "download failed"
	fetch "$base/SHA256SUMS.txt" "$WORK/SHA256SUMS.txt" || fail "checksum download failed"
	want="$(awk -v n="$name" '$2 == n || $2 == "*" n {print $1; exit}' "$WORK/SHA256SUMS.txt")"
	got="$(sha256sum "$WORK/$name" | awk '{print $1}')"
	[ -n "$want" ] && [ "$want" = "$got" ] || fail "checksum does not match"

	mkdir -p "$WORK/src"
	tar -xzf "$WORK/$name" -C "$WORK/src"
	[ -f "$WORK/src/install.sh" ] || fail "installer missing from release"
	echo "Updating KayOS $installed -> $latest"
	KAYOS_ARCHIVE="$WORK/$name" KAYOS_BUILD="$tag" sh "$WORK/src/install.sh"
}

main "$@"
exit 0
