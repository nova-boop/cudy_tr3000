#!/bin/sh
# FakeHTTP nftables helper.
#
# Creates an isolated table (inet fakehttp_bypass) that queues only TCP
# handshake packets (SYN + early ACKs) for the configured targets. The table
# is independent from fw4 and is deleted on stop.

CFG=fakehttp
NFT_BIN="${NFT_BIN:-/usr/sbin/nft}"
[ -x "$NFT_BIN" ] || NFT_BIN=nft

cfg_get() {
	uci -q get "$CFG.main.$1"
}

resolve_iface() {
	local iface
	iface=$(cfg_get out_iface)
	[ -n "$iface" ] || iface=$(ip route show default 2>/dev/null | awk '/^default/ {print $5; exit}')
	echo "$iface"
}

# parse_target <target> <default_port>
# Sets THOST and TPORT. Supports:
#   host | host:port | IPv4 | IPv4:port | [IPv6] | [IPv6]:port | bare IPv6
parse_target() {
	THOST=""
	TPORT="$2"
	case "$1" in
		\[*\]:*) THOST=${1%]:*}; THOST=${THOST#[}; TPORT=${1##*]:} ;;
		\[*\])   THOST=${1#[}; THOST=${THOST%]} ;;
		*:*:*)   THOST="$1" ;;
		*:*)     THOST=${1%:*}; TPORT=${1##*:} ;;
		*)       THOST="$1" ;;
	esac
	case "$TPORT" in ''|*[!0-9]*) TPORT="$2" ;; esac
}

# resolve_hosts <host> <enable_ipv6>
# Prints "4 <ip>" / "6 <ip>" lines.
resolve_hosts() {
	case "$1" in
		*:*)
			if [ "$2" = "1" ]; then echo "6 $1"; fi
			;;
		*[!0-9.]*)
			resolveip -4 -t 3 "$1" 2>/dev/null | while read -r ip; do
				[ -n "$ip" ] && echo "4 $ip"
			done
			if [ "$2" = "1" ]; then
				resolveip -6 -t 3 "$1" 2>/dev/null | while read -r ip; do
					[ -n "$ip" ] && echo "6 $ip"
				done
			fi
			;;
		*)
			echo "4 $1"
			;;
	esac
}

emit_rules() {
	local iface="$1" nfq="$2" oif="" fam ip port famkw
	[ -n "$iface" ] && oif="oifname \"$iface\" "

	sort -u "$ENTRIES" | while read -r fam ip port; do
		[ -n "$ip" ] || continue
		case "$fam" in
			6) famkw="ip6" ;;
			*) famkw="ip" ;;
		esac
		echo "		${oif}${famkw} daddr ${ip} tcp dport ${port} tcp flags & (syn | fin | rst) == syn counter queue num ${nfq} bypass"
		echo "		${oif}${famkw} daddr ${ip} tcp dport ${port} tcp flags & (syn | ack | fin | rst) == ack ct packets 2-4 counter queue num ${nfq} bypass"
	done
}

do_start() {
	local iface nfq mark mask v6 defport t tmp

	iface=$(resolve_iface)
	nfq=$(cfg_get nfqueue_num); nfq=${nfq:-512}
	mark=$(cfg_get fwmark); mark=${mark:-0x8000}
	mask=$(cfg_get fwmask); mask=${mask:-$mark}
	v6=$(cfg_get enable_ipv6); v6=${v6:-1}
	defport=$(cfg_get default_port); defport=${defport:-443}

	case "$nfq" in ''|*[!0-9]*) echo "fakehttp: invalid nfqueue_num '$nfq'" >&2; return 1 ;; esac
	case "$mark" in 0[xX]*|[0-9]*) ;; *) echo "fakehttp: invalid fwmark '$mark'" >&2; return 1 ;; esac
	case "$mask" in 0[xX]*|[0-9]*) ;; *) echo "fakehttp: invalid fwmask '$mask'" >&2; return 1 ;; esac

	ENTRIES=$(mktemp) || return 1
	tmp=$(mktemp) || { rm -f "$ENTRIES"; return 1; }

	for t in $(cfg_get target); do
		parse_target "$t" "$defport"
		[ -n "$THOST" ] || continue
		resolve_hosts "$THOST" "$v6" | while read -r fam ip; do
			[ -n "$ip" ] && echo "$fam $ip $TPORT"
		done >> "$ENTRIES"
	done

	{
		echo "table inet fakehttp_bypass {"
		echo "	chain output {"
		echo "		type filter hook output priority filter - 10; policy accept;"
		echo "		meta mark and $mask == $mark return"
		emit_rules "$iface" "$nfq"
		echo "	}"
		echo "	chain forward {"
		echo "		type filter hook forward priority filter - 10; policy accept;"
		echo "		meta mark and $mask == $mark return"
		emit_rules "$iface" "$nfq"
		echo "	}"
		echo "}"
	} > "$tmp"

	"$NFT_BIN" delete table inet fakehttp_bypass 2>/dev/null || true
	if ! "$NFT_BIN" -f "$tmp"; then
		echo "fakehttp: failed to load nft rules" >&2
		rm -f "$tmp" "$ENTRIES"
		return 1
	fi
	rm -f "$tmp" "$ENTRIES"
}

do_stop() {
	"$NFT_BIN" delete table inet fakehttp_bypass 2>/dev/null || true
	"$NFT_BIN" delete table inet fakehttp_debug 2>/dev/null || true
}

do_status() {
	"$NFT_BIN" list table inet fakehttp_bypass 2>/dev/null || echo "Rule table not active"
}

# 诊断模式：在独立的调试表里统计所有出站 SYN（不排队、不影响转发），
# 用来区分“没有 SYN 到达”与“SYN 到达但没命中目标 IP/端口”。
# 调试表独立于 fakehttp_bypass，不会干扰真实规则，stop 时一并清除。
do_debug_on() {
	local iface tmp
	iface=$(resolve_iface)
	tmp=$(mktemp) || return 1

	{
		echo "table inet fakehttp_debug {"
		echo "	chain output {"
		echo "		type filter hook output priority filter - 20; policy accept;"
		if [ -n "$iface" ]; then
			echo "		oifname \"$iface\" counter"
		else
			echo "		counter"
		fi
		echo "	}"
		echo "	chain forward {"
		echo "		type filter hook forward priority filter - 20; policy accept;"
		if [ -n "$iface" ]; then
			echo "		oifname \"$iface\" counter"
		else
			echo "		counter"
		fi
		echo "	}"
		echo "}"
	} > "$tmp"

	"$NFT_BIN" delete table inet fakehttp_debug 2>/dev/null || true
	if ! "$NFT_BIN" -f "$tmp"; then
		echo "fakehttp: failed to load debug rules" >&2
		rm -f "$tmp"
		return 1
	fi
	rm -f "$tmp"
	echo "fakehttp: debug rules installed (all outbound packets counted)"
}

do_debug_off() {
	"$NFT_BIN" delete table inet fakehttp_debug 2>/dev/null || true
	echo "fakehttp: debug rules removed"
}

do_debug_status() {
	"$NFT_BIN" list table inet fakehttp_debug 2>/dev/null || echo "Debug rules not active"
}

case "$1" in
	start)  do_start ;;
	stop)   do_stop ;;
	status) do_status ;;
	iface)  resolve_iface ;;
	debug)  do_debug_on ;;
	"debug off")   do_debug_off ;;
	"debug status") do_debug_status ;;
	*) echo "Usage: $0 {start|stop|status|iface|debug [off|status]}" >&2; exit 1 ;;
esac
