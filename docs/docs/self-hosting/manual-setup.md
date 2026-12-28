---
sidebar_position: 3
title: Manual Setup
description: Run Hive-Pal from source using the PNPM/Turborepo monorepo — for development and customization.
keywords: [manual installation, hive-pal from source, pnpm, turborepo, nodejs setup, postgresql]
---

# Manual Setup

Running from source is intended for **development and customization**. For production self-hosting, the [single-container Docker setup](./docker-setup) is strongly recommended — it builds the frontend and backend together and runs migrations for you.

## Prerequisites

- **Node.js 26+**
- **PNPM** (`npm install -g pnpm`)
- **Docker**, used for the local database. `pnpm dev` starts it for you

## 1. Clone and Install

```bash
git clone https://github.com/martinhrvn/hive-pal.git
cd hive-pal
pnpm install
```

This is a PNPM workspace managed by Turborepo. The app lives in `apps/frontend` and `apps/backend`; shared Zod schemas are in `packages/shared-schemas`.

## 2. Database

The quickest way to get a database is the bundled Docker compose helper:

```bash
cd apps/backend
pnpm db:up          # starts PostgreSQL (port 6543) and MinIO (9000, console 9001) in Docker
```

PostgreSQL is published on `6543` so it doesn't clash with a PostgreSQL already running on your machine. MinIO is S3-compatible storage for audio and photos; create a bucket in its console (`minioadmin` / `minioadmin`) and use the `S3_*` values from `apps/backend/.env.example`, or set `STORAGE_TYPE=local` instead.

## 3. Configure Environment

Copy the templates:

```bash
cp apps/backend/.env.example apps/backend/.env
cp apps/frontend/.env.example apps/frontend/.env
```

The values work for local development as they are. At minimum the backend needs:

```bash
DATABASE_URL="postgresql://postgres:postgres@localhost:6543/beekeeper?schema=public"
BETTER_AUTH_SECRET=replace_me_with_a_random_string   # openssl rand -hex 32
JWT_SECRET=replace_me_with_another_random_string
BETTER_AUTH_URL=http://localhost:3000
FRONTEND_URL=http://localhost:5173
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=changeme123
```

See [Configuration](./configuration) for the full list. For the frontend dev server set `VITE_API_URL=http://localhost:3000` in `apps/frontend/.env`.

## 4. Generate Client and Run Migrations

From `apps/backend`:

```bash
pnpm prisma:generate   # generate the Prisma client
pnpm prisma migrate dev  # apply migrations to the database
pnpm seed              # optional: seed test data
```

## 5. Start the App

From the repository root:

```bash
pnpm dev
```

This starts both services:

- **Frontend** — `http://localhost:5173`
- **Backend API** — `http://localhost:3000/api`
- **API docs (Swagger)** — `http://localhost:3000/api`

### Optional: AI worker for voice inspections

To try transcription and analysis locally, run the AI worker in pull mode against your dev backend. Add to `apps/backend/.env`:

```bash
AI_ENABLED=true
AI_PROCESSING_MODE=pull
```

Restart the backend, create a token under **Admin → Worker Tokens** (`http://localhost:5173/admin/worker-tokens`), then start the worker and an Ollama server with Docker:

```bash
cd apps/ai-app
cp .env.worker.example .env
# set HIVEPAL_URL=http://localhost:3000 and WORKER_TOKEN=hpw_...
docker compose -f docker-compose.worker.yml -f docker-compose.worker.host.yml up -d --build
```

The `docker-compose.worker.host.yml` overlay puts the worker on the host network, so it can reach the dev backend and MinIO on `localhost`. Host networking only works on Linux; on macOS or Windows, run `python worker.py` on the host instead (`pip install -r requirements.txt`, plus `ffmpeg` and a local Ollama). See [Docker Setup → Enabling Voice Inspections](./docker-setup#enabling-voice-inspections-ai-worker) for push mode and model choices.

## Building for Production

To produce production builds without Docker:

```bash
turbo build
```

In production the backend serves the frontend's static build from its own `static/` directory (the same arrangement the Docker image uses). You'll need a process manager and reverse proxy to run it reliably — at which point the [Docker image](./docker-setup) does all of this for you, so prefer it unless you have a specific reason not to.

## Updating

```bash
git pull origin main
pnpm install
cd apps/backend && pnpm prisma migrate deploy
turbo build
```
