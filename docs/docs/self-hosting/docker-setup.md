---
sidebar_position: 2
title: Docker Setup
description: Run Hive-Pal with Docker Compose. Covers customizing the compose file, override examples, choosing a compose file, HTTPS, AI, and production vs development.
keywords: [hive-pal docker, docker compose setup, docker compose override, self-hosted beekeeping, single container deployment]
---

import DockerCompose from '../_docker-compose.mdx';

# Docker Setup

This page is the reference for running Hive-Pal with Docker Compose. If you are new to Docker, start with the [Installation Guide](../installation), which explains the basics.

## Production or Development?

| | Production (self-hosting) | Development |
|---|---|---|
| **Use it to** | Keep your own records | Change Hive-Pal's code |
| **App runs** | In a container, from the published image | From source on your machine (`pnpm dev`) |
| **Docker runs** | The app and PostgreSQL | Only PostgreSQL and MinIO (`pnpm db:up`) |
| **Address** | The port you publish, e.g. `http://localhost` | Web app on `5173`, API on `3000` |
| **Settings** | `.env` next to `docker-compose.yaml` | `apps/backend/.env` and `apps/frontend/.env` |
| **Guide** | This page | [Manual Setup](./manual-setup) |

## Quick Start

<DockerCompose />

Open the address from `BETTER_AUTH_URL` and log in with the admin account.

## Customizing the Setup

Most settings only need a line in `.env`; see [Configuration](./configuration) for all of them. To change the containers themselves, create a `docker-compose.override.yaml` in the same folder. Compose merges it into `docker-compose.yaml` automatically, so your changes stay separate from the original file.

This example changes the port, stores uploads in a folder you can browse, sets up email, and passes the password in from `.env`:

```yaml title="docker-compose.override.yaml"
services:
  app:
    # !override replaces the list. Without it, port 80 would stay published too.
    ports: !override
      - '127.0.0.1:8080:3000' # only reachable from this machine, for a reverse proxy
    environment:
      DISABLE_REGISTRATION: 'true'
      SMTP_HOST: smtp.example.com
      SMTP_PORT: '587'
      SMTP_SECURE: 'false'
      SMTP_USER: hive@example.com
      SMTP_PASS: ${SMTP_PASS:?Set it in .env}
      FROM_EMAIL: hive@example.com
    volumes:
      - ./uploads:/data/uploads # replaces the named volume at the same path
```

Check the merged result, then apply it:

```bash
docker compose config
docker compose up -d
```

`docker compose config` prints your secrets, so don't paste its output into a bug report.

:::note How settings reach the container
- `env_file: .env` passes every line of `.env` to the app. Values under `environment` win over it.
- `${NAME}` inside a compose file is also filled in from `.env`.
- If a value contains `$`, put it in single quotes: `ADMIN_PASSWORD='pa$$word'`.
- Changes apply only after `docker compose up -d`. `docker compose restart` keeps the old values.
:::

## Compose Files in the Repository

You don't need the repository to run Hive-Pal; the two files above are enough. If you cloned it, these files are in the root:

| File | Use it for | App image | Host ports |
|------|------------|-----------|------------|
| `docker-compose.prod.yaml` | Production, similar to the quick start | Published image | App `80` |
| `docker-compose.traefik.yaml` | Production with automatic HTTPS through Traefik | Published image | `80` and `443` |
| `docker-compose.yaml` | Building the image from your checkout | Built locally | App `3000`, database `6543` |
| `docker-compose.preview.yml` | The project's own preview deployments | Built locally | None |

They read `.env` in the repository root, so copy the template first:

```bash
cp .env.example .env    # then fill it in
docker compose -f docker-compose.prod.yaml up -d
```

Some differences from the quick start:

- The app service is called `backend`, not `app`. Use that name in commands such as `docker compose logs`.
- Only the variables listed under `environment` in the file reach the app. To use others, such as `OIDC_*`, add them with an override file.
- The production and Traefik files keep data in `/data/hive-pal-data` on the host instead of named volumes.

Three more files cover optional parts:

| File | Purpose |
|------|---------|
| `apps/backend/docker-compose.yml` | PostgreSQL and MinIO for development (`pnpm db:up`) |
| `apps/hivescale/docker-compose.hivescale.yaml` | Passes the HiveHub settings to the app. Add it with a second `-f`. It doesn't run HiveHub itself; see [HiveHub](../user-guide/hivescale) |
| `apps/ai-app/docker-compose.worker.yml` | The AI worker with an Ollama server. Run it on its own; see [Enabling Voice Inspections](#enabling-voice-inspections-ai-worker) |

## How the Container Works

One Node.js process in the app container serves everything on port `3000`:

- **`/api/*`**: the REST API, with sign-in under `/api/auth/*` and Swagger documentation at `/api`
- **everything else**: the web app

On every start, the container:

1. Waits for the database to accept connections.
2. Applies pending database migrations.
3. Creates the `ADMIN_EMAIL` account, or makes sure an existing one is an admin. It never changes an existing password.
4. Starts the app.

Updating the image and recreating the container is therefore all an update needs.

## Persistent Data

| Path in the container | Contents |
|------|---------|
| `/var/lib/postgresql/data` (postgres) | The database |
| `/data/uploads` (app) | Photos, documents and recordings when `STORAGE_TYPE=local` |

With S3-compatible storage (`STORAGE_TYPE=s3`) only the database needs a volume. See [File Storage](./configuration#file-storage).

:::danger
`docker compose down` keeps your data. `docker compose down -v` **deletes the volumes and all your records**.
:::

## Enabling Voice Inspections (AI Worker)

Recording audio only needs [file storage](./configuration#file-storage). Transcribing recordings and drafting inspection fields from them needs a separate AI service, the `ghcr.io/martinhrvn/hivepal-ai` image built from `apps/ai-app`. It transcribes audio with [faster-whisper](https://github.com/SYSTRAN/faster-whisper) and drafts the inspection with an LLM: a local [Ollama](https://ollama.com/) model by default, or OpenAI or Anthropic.

There are two ways to connect it, set with `AI_PROCESSING_MODE` on the app:

| Mode | How it works | Use it when |
|------|--------------|-------------|
| **Pull** | A worker polls Hive-Pal for jobs and posts results back. Only outbound HTTPS from the worker is needed | The AI machine is somewhere else, e.g. a home desktop with a GPU, or is not always on |
| **Push** (default) | Hive-Pal sends each recording to the AI service over HTTP | The AI service runs next to Hive-Pal, e.g. in the same compose file |

The [Apiary Assistant](../user-guide/assistant) always calls the AI service over HTTP, so it needs the push setup even if recordings are processed in pull mode.

### Pull mode

1. Add to the `app` service and restart it:

   ```yaml
   AI_ENABLED: 'true'
   AI_PROCESSING_MODE: pull # or 'auto': pull, with push as fallback
   # With STORAGE_TYPE=local the worker downloads recordings from the app:
   BACKEND_PUBLIC_URL: https://hive.example.com
   JWT_SECRET: replace_me_with_a_random_string
   ```

2. Sign in as the admin, open **Admin → Worker Tokens** (`/admin/worker-tokens`), create a token and copy it. It is shown only once.

3. On the AI machine, from a checkout of the repository:

   ```bash
   cd apps/ai-app
   cp .env.worker.example .env
   # set HIVEPAL_URL (e.g. https://hive.example.com) and WORKER_TOKEN (hpw_...)
   docker compose -f docker-compose.worker.yml up -d --build
   ```

   This starts the worker and an Ollama server, and pulls the `OLLAMA_MODEL` once. The first start also downloads the Whisper model, so it can take a few minutes.

4. Within about 30 seconds the token turns **Online** in **Admin → Worker Tokens**. Follow progress with `docker compose -f docker-compose.worker.yml logs -f hivepal-worker`.

### Push mode

Add the AI service and Ollama next to the app in your compose file:

```yaml
services:
  app:
    environment:
      # ...existing variables
      AI_ENABLED: 'true'
      AI_SERVICE_BASE_URL: http://hivepal-ai:8008
      AI_API_KEY: replace_me_with_a_random_string

  hivepal-ai:
    image: ghcr.io/martinhrvn/hivepal-ai:latest
    environment:
      AI_API_KEY: replace_me_with_a_random_string # same value as on the app
      OLLAMA_URL: http://ollama:11434/api/chat
      OLLAMA_MODEL: qwen3.5:4b
      WHISPER_MODEL: small
      WHISPER_COMPUTE_TYPE: int8
    volumes:
      - ai_data:/data
    depends_on:
      - ollama
    restart: unless-stopped

  ollama:
    image: ollama/ollama:latest
    volumes:
      - ollama_data:/root/.ollama
    restart: unless-stopped

volumes:
  ai_data:
  ollama_data:
```

Start it, then pull the model once:

```bash
docker compose up -d
docker compose exec ollama ollama pull qwen3.5:4b
docker compose exec hivepal-ai curl -s http://localhost:8008/health
```

### Choosing models

- The default `qwen3.5:4b` with Whisper `small` / `int8` runs on a CPU. On a slow machine use a smaller model such as `qwen2.5:3b`, and on a GPU a larger one such as `qwen3:8b`. Set the same `OLLAMA_MODEL` on the AI service and in the `ollama pull` command.
- To use a hosted LLM instead of Ollama, set `AI_PROVIDER=openai` with `OPENAI_API_KEY`, or `AI_PROVIDER=anthropic` with `ANTHROPIC_API_KEY`, on the AI service or worker, and drop the Ollama container. Transcription still runs locally.

All worker variables are listed in [`apps/ai-app/readme.md`](https://github.com/martinhrvn/hive-pal/blob/main/apps/ai-app/readme.md), and the app-side variables in [Configuration → AI](./configuration#ai-voice-inspections--assistant).

## Reverse Proxy & HTTPS

Passkeys and [AI assistants (MCP)](./configuration#ai-assistants-mcp) need HTTPS, and anything reachable from the internet should use it. There are two common ways.

### Traefik (included)

`docker-compose.traefik.yaml` gets a Let's Encrypt certificate for you. Your domain must point to the server, and ports `80` and `443` must be reachable from the internet. In `.env` set:

```bash
DOMAIN=hive.example.com
ACME_EMAIL=you@example.com
BETTER_AUTH_SECRET=...
JWT_SECRET=...
POSTGRES_PASSWORD=...
ADMIN_EMAIL=...
ADMIN_PASSWORD=...
STORAGE_TYPE=local
```

The app's URLs are derived from `DOMAIN`. Leave `DATABASE_URL` unset, so that the bundled database and your `POSTGRES_PASSWORD` are used. The file also publishes the Traefik dashboard at `traefik.<DOMAIN>` without a password; remove its labels or protect it.

### Your own proxy

Publish the app only on the local machine, as in the [override example](#customizing-the-setup), and forward to it from nginx, Caddy or similar. For nginx:

```nginx
server {
    listen 443 ssl;
    server_name hive.example.com;

    ssl_certificate     /etc/ssl/certs/hive.example.com.pem;
    ssl_certificate_key /etc/ssl/private/hive.example.com.key;

    client_max_body_size 50m;  # photo and audio uploads

    location / {
        proxy_pass http://127.0.0.1:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Then set in `.env`:

```bash
BETTER_AUTH_URL=https://hive.example.com
FRONTEND_URL=https://hive.example.com
PASSKEY_RP_ID=hive.example.com
```

## Everyday Commands

Run these in the folder with your compose file:

```bash
docker compose ps                 # what is running
docker compose logs -f app        # follow the app's log
docker compose up -d              # start, or apply changed settings
docker compose down               # stop (keeps your data)
```

To update, [back up](./backup-restore) first, then:

```bash
docker compose pull
docker compose up -d
```

For uptime monitoring use `/api/health`; see [Monitoring](./monitoring). If something doesn't work, see [Troubleshooting](../troubleshooting).
