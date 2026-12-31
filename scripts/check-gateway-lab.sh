#!/bin/sh
# Run in an isolated Linux test container with iproute2 and the compiled test.
set -eu
test "$(ls /sys/class/net)" = lo
ip address add 192.168.97.1/32 dev lo
ip address add 192.168.97.2/32 dev lo
SH_ISOLATED_LAB=1 /tmp/network.test -test.run '^TestGatewayLab$' -test.v -test.count=3
