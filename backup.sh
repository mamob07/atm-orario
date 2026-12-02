#!/bin/bash
set -e

# ATM Orario Milano - Backup Script
# Usage: ./backup.sh [backup_dir]

BACKUP_DIR=${1:-./backups}
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_FILE="${BACKUP_DIR}/atm_backup_${TIMESTAMP}.sqlite3"

echo "💾 Creating backup..."

# Create backup directory
mkdir -p "$BACKUP_DIR"

# Get the SQLite database from the backend container
docker-compose exec -T backend sqlite3 /data/atm.db ".backup $BACKUP_FILE"

if [ $? -eq 0 ]; then
    echo "✅ Backup created: $BACKUP_FILE"

    # Compress
    gzip "$BACKUP_FILE"
    echo "✅ Backup compressed: ${BACKUP_FILE}.gz"

    # Keep only last 30 backups
    ls -t "${BACKUP_DIR}"/atm_backup_*.sqlite3.gz 2>/dev/null | tail -n +31 | xargs -r rm
    echo "🧹 Old backups cleaned (keeping last 30)"
else
    echo "❌ Backup failed!"
    exit 1
fi