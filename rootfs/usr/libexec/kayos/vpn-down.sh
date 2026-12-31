#!/bin/sh
(
	[ -x /usr/libexec/kayos/vpn-dns.sh ] && /usr/libexec/kayos/vpn-dns.sh disable
	[ -x /usr/libexec/kayos/led-ctl.sh ] && /usr/libexec/kayos/led-ctl.sh apply
) >/dev/null 2>&1 &
exit 0
