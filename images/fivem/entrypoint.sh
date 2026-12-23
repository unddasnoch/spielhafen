#!/bin/sh
set -eu
mkdir -p /run/fivem
while [ ! -s /run/fivem/server.cfg ]; do sleep 1; done
exec /opt/cfx/server/run.sh +exec /run/fivem/server.cfg
