#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="/home/rhoka/homeserver/jurnal-kelas/backups"
RETENTION_DAYS=14
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
TMP_FILE="${BACKUP_DIR}/.jurnalkita_${TIMESTAMP}.sql.gz.tmp"
FINAL_FILE="${BACKUP_DIR}/jurnalkita_${TIMESTAMP}.sql.gz"

mkdir -p "${BACKUP_DIR}"
chmod 700 "${BACKUP_DIR}"

docker exec jurnal-postgres sh -c 'pg_dump -U "${POSTGRES_USER:-jurnal}" -d "${POSTGRES_DB:-jurnalkita}" --no-owner --no-acl' \
  | gzip -9 > "${TMP_FILE}"

# Verify gzip archive integrity and non-empty output
gzip -t "${TMP_FILE}"
if [ ! -s "${TMP_FILE}" ]; then
  rm -f "${TMP_FILE}"
  echo "Backup failed: empty output" >&2
  exit 1
fi

mv "${TMP_FILE}" "${FINAL_FILE}"
chmod 600 "${FINAL_FILE}"

# Prune backups older than RETENTION_DAYS
find "${BACKUP_DIR}" -maxdepth 1 -type f -name 'jurnalkita_*.sql.gz' -mtime +${RETENTION_DAYS} -delete

echo "Backup OK: ${FINAL_FILE} ($(du -h "${FINAL_FILE}" | cut -f1))"
