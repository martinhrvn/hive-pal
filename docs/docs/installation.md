---
sidebar_position: 2
sidebar_label: Installation
description: Install Hive-Pal on your own server with a single Docker container and PostgreSQL. Covers the compose file, required environment variables, and first login.
keywords: [hive-pal installation, docker setup, self-hosted beekeeping, better auth, single container]
---

import Head from '@docusaurus/Head';
import DockerCompose from './_docker-compose.mdx';

<Head>
  <script type="application/ld+json">
    {JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'HowTo',
      name: 'Install Hive-Pal with Docker',
      description:
        'Deploy Hive-Pal as a single Docker container with a PostgreSQL database.',
      step: [
        { '@type': 'HowToStep', name: 'Create .env and docker-compose.yaml', text: 'Put your settings and secrets in .env, and define the app (ghcr.io/martinhrvn/hive-pal:latest) and a PostgreSQL 14 service in docker-compose.yaml.' },
        { '@type': 'HowToStep', name: 'Start the application', text: 'Run docker compose up -d. The app waits for the database, runs migrations, and seeds the admin user automatically.' },
        { '@type': 'HowToStep', name: 'Access the application', text: 'Open the app in your browser and log in with the admin credentials you configured.' },
      ],
    })}
  </script>
</Head>

# Installation Guide

This guide gets Hive-Pal running on your own computer or server with Docker. You don't need to have used Docker before.

## What You Need to Know About Docker

[Docker](https://docs.docker.com/get-started/docker-overview/) runs applications in **containers**: packages that already include everything the application needs. [Docker Compose](https://docs.docker.com/compose/) starts several containers together from one file. Hive-Pal uses two:

- **`app`**: Hive-Pal itself. One container serves both the website and the API.
- **`postgres`**: the PostgreSQL database that stores your records.

You don't have to install Node.js, PostgreSQL or anything else. Your data lives in Docker **volumes**, which are kept when containers are updated or recreated.

## 1. Install Docker

- **Windows or macOS**: install [Docker Desktop](https://docs.docker.com/desktop/), which includes Compose.
- **Linux**: install [Docker Engine](https://docs.docker.com/engine/install/) with the Compose plugin.

Check that both commands print a version:

```bash
docker --version
docker compose version
```

## 2. Configure and Start Hive-Pal

<DockerCompose />

The first start takes a minute or two. The app waits for the database, creates its tables and then creates your admin account. Follow along with `docker compose logs -f app` until you see `Application listening on port 3000`.

## 3. Sign In

Open the address you set in `BETTER_AUTH_URL` (`http://localhost` in the example) and log in with `ADMIN_EMAIL` and `ADMIN_PASSWORD`.

If the page doesn't load or you can't sign in, see [Troubleshooting](./troubleshooting).

:::caution Before others can reach your server
- Put Hive-Pal behind HTTPS. See [Reverse Proxy & HTTPS](./self-hosting/docker-setup#reverse-proxy--https).
- Anyone who can open the site can create an account. For a private instance set `DISABLE_REGISTRATION=true`. See [Managing users](./self-hosting/configuration#managing-users).
- Set up [backups](./self-hosting/backup-restore).
:::

## Settings You Must Set

| Variable | Description |
|----------|-------------|
| `BETTER_AUTH_URL` | The address you open in the browser, e.g. `https://hive.example.com` |
| `FRONTEND_URL` | The same address. Used for links in emails |
| `BETTER_AUTH_SECRET` | Signs login sessions. The app does not start without it. Changing it signs everyone out |
| `JWT_SECRET` | Signs calendar feeds and HiveHub requests |
| `POSTGRES_PASSWORD` | Database password. Only applied when the database is first created |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | First admin account. The password is only used when the account is created |

Everything else, such as email, S3 storage, single sign-on and AI, is optional and described in [Configuration](./self-hosting/configuration). Add a setting to `.env`, then run `docker compose up -d` again to apply it.

## Updating

[Back up your database](./self-hosting/backup-restore) first, then:

```bash
docker compose pull
docker compose up -d
```

Database migrations run automatically on start.

## Next Steps

- [Docker Setup](./self-hosting/docker-setup): customizing the compose file, HTTPS, and how the container works
- [Quick Start](./getting-started/quickstart): your first apiary and hive
- [Manual Setup](./self-hosting/manual-setup): run from source to develop Hive-Pal
