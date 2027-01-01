#!/bin/sh
# Ends open panel sessions, so a changed password also signs out remembered devices.
# Usage: session-ctl.sh drop <root|user> [session id to keep]
# Must run in the background: rpcd owns the sessions and cannot answer while it waits for us.

user="$2"
keep="$3"

case "$1:$user" in
	drop:root|drop:user) ;;
	*) echo "Usage: $0 drop <root|user> [keep]" >&2; exit 1 ;;
esac

ubus -t 10 wait_for session >/dev/null 2>&1

ubus call session list 2>/dev/null | awk -F'"' -v user="$user" '
	$2 == "ubus_rpc_session" { sid = $4 }
	$2 == "username" && $4 == user { print sid }
' | while read -r sid; do
	[ -n "$sid" ] && [ "$sid" != "$keep" ] || continue
	ubus call session destroy "{\"ubus_rpc_session\":\"$sid\"}" >/dev/null 2>&1
done
exit 0
