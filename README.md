# Hive Pal 🐝

[![Tests](https://github.com/martinhrvn/hive-pal/actions/workflows/check.yml/badge.svg)](https://github.com/martinhrvn/hive-pal/actions/workflows/check.yml)
[![Documentation](https://img.shields.io/badge/docs-docs.hivepal.app-f59e0b)](https://docs.hivepal.app)
[![Discord](https://img.shields.io/badge/discord-join%20the%20chat-5865F2?logo=discord&logoColor=white)](https://discord.gg/GswprNTtxv)
[![YouTube](https://img.shields.io/badge/youtube-%40HivePal-FF0000?logo=youtube&logoColor=white)](https://www.youtube.com/@HivePal)

A modern beekeeping management application designed for both mobile and desktop use. Track your apiaries, hives, inspections, and more with our intuitive interface.

📚 **Full documentation:** [docs.hivepal.app](https://docs.hivepal.app) — [installation](https://docs.hivepal.app/docs/installation), [self-hosting](https://docs.hivepal.app/docs/self-hosting/docker-setup), and the [user guide](https://docs.hivepal.app/docs/user-guide/overview).

## Features

- **AI Voice Inspections**: Record audio at the hive and let AI transcribe it and draft structured inspection notes — powered by open models (faster-whisper + Ollama) that you can self-host
- **Apiary Management**: Create and track multiple apiaries with location and weather information
- **Hive Tracking**: Monitor hives, their status, boxes, and frame configuration
- **Inspection Workflows**: Record detailed inspections with observations, photos, treatments, and actions
- **Batch Inspections**: Step through an entire apiary in one guided session
- **Scheduling & Calendar**: Plan inspections and see tasks across all apiaries on a unified calendar
- **Queen Management**: Track queen lineage, marking, performance, and replacement history
- **Harvest Tracking**: Record honey harvests, processing, and yields per hive and season
- **Equipment Planning**: Plan and account for boxes, frames, and gear across your hives
- **Reports & Analytics**: Surface colony-health and productivity trends over time
- **QR Codes**: Print and scan hive labels to jump straight to the right record
- **Collaboration**: Share apiaries with other beekeepers via invite links
- **Free Tools**: Browser-based calculators and planners (sugar syrup, varroa mites, winter feed, queen marking colors, queen rearing, splits, honey jars and more) — no signup required
- **Mobile-First & Offline-Ready**: Optimized for field use and installable as a PWA that keeps working without signal
- **Multilingual**: Available in multiple languages with community translations
- **Data Portability**: Import and export your data — your records stay yours
- **Open Source & Self-Hostable**: MIT-licensed and free to run on your own hardware
- **HiveHub Integration**: Claim and monitor self-hosted HiveHub (formerly HiveScale) devices with up to 18 hives each — weight, in-hive climate, traffic, sound, power and connectivity — plus inspection mode, audio recordings, firmware management and alert emails

## Getting Started

Hive Pal runs with [Docker](https://docs.docker.com/get-started/docker-overview/), which packages the app and its database so you don't have to install Node.js or PostgreSQL yourself. New to Docker? Follow the step-by-step [installation guide](https://docs.hivepal.app/docs/installation) instead.

### Prerequisites

- Docker with Docker Compose 2.24+ (`docker compose version`)

### Running with Docker Compose

Create a folder with two files. **`.env`** holds your settings and secrets:

```bash
# The address you open in the browser, without a trailing slash.
# Both must match it exactly, e.g. https://hive.example.com
BETTER_AUTH_URL=http://localhost
FRONTEND_URL=http://localhost

# Secrets: generate a separate value for each with: openssl rand -hex 32
BETTER_AUTH_SECRET=
JWT_SECRET=
POSTGRES_PASSWORD=

# First admin account, created on the first start (password: 8+ characters)
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=
```

**`docker-compose.yaml`** describes the containers:

```yaml
services:
  app:
    image: ghcr.io/martinhrvn/hive-pal:latest
    restart: unless-stopped
    ports:
      - '80:3000' # host port 80 -> port 3000 in the container
    env_file: .env # passes everything in .env to the app
    environment:
      DATABASE_URL: postgres://postgres:${POSTGRES_PASSWORD:?Set it in .env}@postgres:5432/beekeeper
      STORAGE_TYPE: local # keep photos and recordings in the uploads volume
    volumes:
      - uploads:/data/uploads
    depends_on:
      postgres:
        condition: service_healthy

  postgres:
    image: postgres:14
    restart: unless-stopped
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?Set it in .env}
      POSTGRES_DB: beekeeper
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ['CMD-SHELL', 'pg_isready -U postgres -d beekeeper']
      interval: 10s
      timeout: 5s
      retries: 5

volumes:
  postgres_data:
  uploads:
```

Then run:

```bash
docker compose up -d
```

Open the address from `BETTER_AUTH_URL` (http://localhost in the example) and sign in with the admin account. If something doesn't work, start with `docker compose logs app` and the [troubleshooting guide](https://docs.hivepal.app/docs/troubleshooting).

Anyone who can reach the site can sign up. Set `DISABLE_REGISTRATION=true` in `.env` for a private instance.

### Configuration

To change a setting, edit `.env` and run `docker compose up -d` again. The documentation covers:

- [All environment variables](https://docs.hivepal.app/docs/self-hosting/configuration): email, storage, single sign-on, AI and more
- [Docker setup](https://docs.hivepal.app/docs/self-hosting/docker-setup): override files, HTTPS, and which compose file in this repository to use
- [Backup and restore](https://docs.hivepal.app/docs/self-hosting/backup-restore) and [monitoring](https://docs.hivepal.app/docs/self-hosting/monitoring)
- [HiveHub integration](apps/hivescale/hivescale-integration.md)

### Updating

[Back up](https://docs.hivepal.app/docs/self-hosting/backup-restore) first, then run `docker compose pull && docker compose up -d`. Database migrations run automatically.

## Development

For working on Hive Pal itself. The app runs from source; Docker only provides the database.

### Prerequisites for Development

- Node.js 26+
- PNPM
- Docker

```bash
git clone https://github.com/martinhrvn/hive-pal.git
cd hive-pal
pnpm install

cp apps/backend/.env.example apps/backend/.env
cp apps/frontend/.env.example apps/frontend/.env

# Database: start PostgreSQL and MinIO, then create the tables
cd apps/backend
pnpm db:up
pnpm prisma:generate
pnpm prisma migrate dev
cd ../..

# Web app on http://localhost:5173, API on http://localhost:3000/api
pnpm dev
```

See [manual setup](https://docs.hivepal.app/docs/self-hosting/manual-setup) for details.

## Project Structure

```
/apps
  /frontend - React frontend application
  /backend - NestJS API server
  /ai-app - AI service for voice inspections and the assistant
  /hivescale - HiveHub integration notes and a compose overlay with the HiveHub variables
  /e2e - End-to-end tests with Playwright
/packages
  /shared-schemas - Shared Zod validation schemas
  /page-objects - Page objects for E2E testing
/docs - Documentation site (docs.hivepal.app)
```

## Technology Stack

### Frontend

- **Framework**: React 19 with TypeScript
- **Styling**: Tailwind CSS v4
- **UI Components**: shadcn/ui
- **State Management**: Zustand + React Query (TanStack Query)
- **Routing**: React Router
- **Build Tool**: Vite
- **Form Handling**: React Hook Form with Zod validation

### Backend

- **Framework**: NestJS with TypeScript
- **Database**: PostgreSQL 14
- **ORM**: Prisma
- **Authentication**: Better Auth (session cookies, passkey/WebAuthn support)
- **API Documentation**: Swagger/OpenAPI
- **Logging**: Winston with Loki integration
- **Monitoring**: Prometheus metrics, health checks

### DevOps & Tooling

- **Package Management**: PNPM with workspaces
- **Build System**: Turborepo for monorepo management
- **Containerization**: Docker with multi-stage builds
- **Testing**: Vitest, Playwright
- **CI/CD**: GitHub Actions

## Community

- **Discord**: Join the [Discord server](https://discord.gg/GswprNTtxv) for feature ideas, general beekeeping chat, and anything that doesn't quite fit a [GitHub issue](https://github.com/martinhrvn/hive-pal/issues)
- **YouTube**: Watch tutorials, guides, and tips on [@HivePal](https://www.youtube.com/@HivePal)

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Acknowledgments

- Inspired by beekeepers who needed a better way to track their hives
