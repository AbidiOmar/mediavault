#!/usr/bin/env bash
# Nightly offsite copy of MediaVault's data/ folder with restic (encrypted, deduplicated, keeps history).
# Config lives in ~/.config/mediavault-backup.env (see backup.env.example).
set -euo pipefail
CONF="${MV_BACKUP_ENV:-$HOME/.config/mediavault-backup.env}"
[ -r "$CONF" ] && . "$CONF"
: "${DATA_DIR:?Set DATA_DIR in $CONF}"
: "${RESTIC_REPOSITORY:?Set RESTIC_REPOSITORY in $CONF}"
: "${RESTIC_PASSWORD_FILE:?Set RESTIC_PASSWORD_FILE in $CONF}"
export RESTIC_REPOSITORY RESTIC_PASSWORD_FILE

# Tell the app how the last run went (Backup page). Written atomically so the app never reads half a file.
STATUS="$DATA_DIR/offsite-status.json"
status() {
  { printf '{"ok":%s,"time":"%s","note":"%s"}\n' "$1" "$(date -u +%FT%TZ)" "$2" > "$STATUS.tmp" \
    && mv -f "$STATUS.tmp" "$STATUS"; } 2>/dev/null || true
}
trap 'status false "backup failed"' ERR

# Refuse to run if the backup drive is not mounted (otherwise restic could write onto the system disk).
if [ -n "${REQUIRE_MOUNT:-}" ] && ! mountpoint -q "$REQUIRE_MOUNT"; then
  status false "backup drive not mounted"
  echo "backup drive not mounted: $REQUIRE_MOUNT" >&2
  exit 1
fi

restic snapshots >/dev/null 2>&1 || restic init

rc=0
restic backup "$DATA_DIR" --tag mediavault --host "${RESTIC_HOST:-$(hostname)}" --exclude-caches \
  --exclude "$STATUS" --exclude '*.tmp' || rc=$?
# restic exit 3 = some files could not be read (e.g. changed while being read). The snapshot exists.
if [ "$rc" -ne 0 ] && [ "$rc" -ne 3 ]; then
  status false "backup failed (restic exit $rc)"
  exit "$rc"
fi

restic forget --tag mediavault --keep-daily 14 --keep-weekly 8 --keep-monthly 12 --prune
restic check --read-data-subset=5%
if [ "$rc" -eq 3 ]; then status true "ok, some files changed during the backup"; else status true "ok"; fi
echo "mediavault backup finished $(date -u +%FT%TZ)"
