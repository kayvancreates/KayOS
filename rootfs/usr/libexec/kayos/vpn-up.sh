#!/bin/sh
(
	sleep 1
	[ -x /usr/libexec/kayos/vpn-dns.sh ] && /usr/libexec/kayos/vpn-dns.sh enable
	[ -x /usr/libexec/kayos/bypass-ctl.sh ] && /usr/libexec/kayos/bypass-ctl.sh refresh-route
	[ -x /usr/libexec/kayos/led-ctl.sh ] && /usr/libexec/kayos/led-ctl.sh apply
) >/dev/null 2>&1 &
exit 0
