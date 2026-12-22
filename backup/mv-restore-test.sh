#!/usr/bin/env bash
# Proves the offsite copy is usable: restores the latest snapshot to a temp folder and checks library.json.
set -euo pipefail
CONF="${MV_BACKUP_ENV:-$HOME/.config/mediavault-backup.env}"
[ -r "$CONF" ] && . "$CONF"
export RESTIC_REPOSITORY RESTIC_PASSWORD_FILE
T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT
restic restore latest --tag mediavault --target "$T"
LIB="$(find "$T" -name library.json | head -1)"
python3 - "$LIB" <<'PY'
import json, sys
d = json.load(open(sys.argv[1]))
print("restored library.json with", len(d["entries"]), "entries")
PY
