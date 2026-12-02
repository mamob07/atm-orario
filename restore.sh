#!/bin/bash
set -e

# ATM Orario Milano - Restore Script
# Usage: ./restore.sh <backup_file>

BACKUP_FILE=${1}

if [ -z "$BACKUP_FILE" ]; then
    echo "Usage: ./restore.sh <backup_file>"
    echo "Available backups:"
    ls -la ./backups/atm_backup_*.sqlite3.gz 2>/dev/null || echo "No backups found"
    exit 1
fi

if [ ! -f "$BACKUP_FILE" ]; then
    echo "❌ Backup file not found: $BACKUP_FILE"
    exit 1
fi

echo "⚠️  This will REPLACE the current database!"
read -p "Are you sure? (yes/no): " CONFIRM

if [ "$CONFIRM" != "yes" ]; then
    echo "Aborted."
    exit 1
fi

echo "🔄 Restoring database..."

# Decompress if needed
if [[ "$BACKUP_FILE" == *.gz ]]; then
    echo "📦 Decompressing..."
    gunzip -c "$BACKUP_FILE" > /tmp/restore.sqlite3
    RESTORE_FILE="/tmp/restore.sqlite3"
else
    RESTORE_FILE="$BACKUP_FILE"
fi

# Stop backend to avoid corruption
echo "🛑 Stopping backend..."
docker-compose stop backend

# Copy database to container
echo "📋 Copying database..."
docker cp "$RESTORE_FILE" atm-backend:/data/atm.db

# Restart backend
echo "▶️ Starting backend..."
docker-compose start backend

# Wait for health
sleep 5

# Verify
echo "🔍 Verifying..."
docker-compose exec -T backend sqlite3 /data/atm.db "SELECT COUNT(*) FROM users;"

echo "✅ Restore complete!"