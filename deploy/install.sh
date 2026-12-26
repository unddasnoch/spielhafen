#!/usr/bin/env bash
# Weiterleitung auf das Installationsskript im Projektstamm (gleiche Optionen und Prüfungen).
set -euo pipefail
exec "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/install.sh" "$@"
