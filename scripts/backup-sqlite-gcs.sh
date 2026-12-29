#!/usr/bin/env bash
set -euo pipefail

# Safe SQLite (WAL-aware) backup to Google Cloud Storage
# Usage: GCS_BUCKET=gs://my-glowbeauty-backups ./scripts/backup-sqlite-gcs.sh

APP_DIR="${APP_DIR:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"
DB_FILE="${SQLITE_DB_PATH:-$APP_DIR/data/glowbeauty.sqlite}"
GCS_BUCKET="${GCS_BUCKET:?Error: define GCS_BUCKET (ej. gs://glowbeauty-backups)}"
TMP_DIR="$(mktemp -d)"
TIMESTAMP="$(date +%Y%m%d-%H%M%S)"
BACKUP_FILE="$TMP_DIR/glowbeauty-$TIMESTAMP.sqlite"

trap 'rm -rf "$TMP_DIR"' EXIT

if [[ ! -f "$DB_FILE" ]]; then
  echo "No se encontró la base de datos en $DB_FILE" >&2
  exit 1
fi

if command -v sqlite3 >/dev/null 2>&1; then
  # Online-safe SQLite backup (handles WAL transactions cleanly)
  sqlite3 "$DB_FILE" ".backup '$BACKUP_FILE'"
  INTEGRITY_CHECK="$(sqlite3 "$BACKUP_FILE" "PRAGMA integrity_check;")"
else
  # Fallback using Node 22 built-in sqlite VACUUM INTO
  node -e "const { DatabaseSync } = require('node:sqlite'); const db = new DatabaseSync(process.argv[1]); db.exec(\"VACUUM INTO '\" + process.argv[2].replace(/'/g, \"''\") + \"'\"); db.close();" "$DB_FILE" "$BACKUP_FILE"
  INTEGRITY_CHECK="$(node -e "const { DatabaseSync } = require('node:sqlite'); const db = new DatabaseSync(process.argv[1]); const row = db.prepare('PRAGMA integrity_check;').get(); db.close(); console.log(Object.values(row || {})[0] || '');" "$BACKUP_FILE")"
fi

if [[ "$INTEGRITY_CHECK" != "ok" ]]; then
  echo "Error: PRAGMA integrity_check falló ('$INTEGRITY_CHECK')" >&2
  exit 1
fi

gzip -f "$BACKUP_FILE"
gcloud storage cp "$BACKUP_FILE.gz" "${GCS_BUCKET%/}/glowbeauty-$TIMESTAMP.sqlite.gz"
echo "Backup completado: ${GCS_BUCKET%/}/glowbeauty-$TIMESTAMP.sqlite.gz"
