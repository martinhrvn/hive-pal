---
sidebar_position: 5
title: Backup & Restore
description: Back up and restore a Docker-based Hive-Pal installation, including the PostgreSQL database and uploaded files.
keywords: [hive-pal backup, database backup, data restore, postgresql backup, beekeeping data]
---

# Backup & Restore

A complete backup has three parts:

| What | Where it lives |
|---|---|
| **Database** | The `postgres` container |
| **Uploaded files** (photos, documents, recordings) | `/data/uploads` in the `app` container with `STORAGE_TYPE=local`, or your S3 bucket |
| **Settings** | `.env` and your compose files |

Run the commands below in the folder with your compose file. They use the service names from the [Installation Guide](../installation); with a compose file from the repository, replace `app` with `backend`.

## Back Up

```bash
mkdir -p backups

# Database
docker compose exec -T postgres pg_dump -U postgres beekeeper | gzip > backups/db_$(date +%F).sql.gz

# Uploaded files (only with STORAGE_TYPE=local)
docker compose exec -T app tar -cz -C /data/uploads . > backups/uploads_$(date +%F).tar.gz

# Settings
cp .env docker-compose*.yaml backups/
```

Hive-Pal can keep running while you do this. The backup contains your secrets, so store it somewhere safe, with a copy on another machine.

### Every night

Save this as `backup.sh` next to your compose file and make it executable with `chmod +x backup.sh`:

```bash title="backup.sh"
#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p backups

docker compose exec -T postgres pg_dump -U postgres beekeeper | gzip > "backups/db_$(date +%F).sql.gz"
docker compose exec -T app tar -cz -C /data/uploads . > "backups/uploads_$(date +%F).tar.gz"

# Delete backups older than 30 days
find backups -name '*.gz' -mtime +30 -delete
```

Then run it at 2 AM with `crontab -e`:

```bash
0 2 * * * /path/to/hive-pal/backup.sh
```

## Restore

:::caution
This replaces everything currently in Hive-Pal. If there is anything worth keeping, back it up first.
:::

On a new server, first put `.env` and your compose files back. Then:

```bash
# 1. Stop the app and make sure the database is running
docker compose stop app
docker compose up -d --wait postgres

# 2. Replace the database
docker compose exec -T postgres dropdb -U postgres --if-exists beekeeper
docker compose exec -T postgres createdb -U postgres beekeeper
gunzip -c backups/db_2026-01-31.sql.gz | docker compose exec -T postgres psql -U postgres -q -v ON_ERROR_STOP=1 beekeeper

# 3. Start the app (it applies newer database migrations by itself)
docker compose up -d

# 4. Restore uploaded files
docker compose exec -T app tar -xz -C /data/uploads < backups/uploads_2026-01-31.tar.gz
```

Use a Hive-Pal version that is the same as or newer than the one that made the backup.

## Test Your Backup

Now and then, check that a backup can really be restored. This loads it into a temporary database next to the real one:

```bash
docker compose exec -T postgres createdb -U postgres restore_test
gunzip -c backups/db_2026-01-31.sql.gz | docker compose exec -T postgres psql -U postgres -q -v ON_ERROR_STOP=1 restore_test
docker compose exec -T postgres psql -U postgres -c '\dt' restore_test
docker compose exec -T postgres dropdb -U postgres restore_test
```

## Exporting Your Own Records

To move your records to another Hive-Pal instance, or keep a personal copy without server access, use [Import & Export](../user-guide/import-export) in the app.
