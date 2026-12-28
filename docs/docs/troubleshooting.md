---
sidebar_position: 3
sidebar_label: Troubleshooting
description: Solutions to common Hive-Pal issues including Docker problems, database errors, and login troubles.
keywords: [hive-pal troubleshooting, beekeeping app issues, docker errors, database problems]
---

import Head from '@docusaurus/Head';

<Head>
  <script type="application/ld+json">
    {JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: [
        {
          '@type': 'Question',
          name: 'Why will my Hive-Pal Docker containers not start?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Run docker compose ps -a and docker compose logs app. The most common causes are a missing BETTER_AUTH_SECRET, a host port that is already in use, and a database password that does not match the one the database was created with.',
          },
        },
        {
          '@type': 'Question',
          name: 'Why can I not log in with valid credentials?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Hive-Pal uses Better Auth. Ensure BETTER_AUTH_SECRET is set and stable, and that BETTER_AUTH_URL and FRONTEND_URL match the public URL you are accessing. For cross-subdomain setups, set COOKIE_DOMAIN.',
          },
        },
        {
          '@type': 'Question',
          name: 'Why are magic links or password reset emails not arriving?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'These require a configured mail provider (SMTP or Resend). Confirm the mail variables are set, check the app logs for send errors, and verify FROM_EMAIL is allowed by your provider.',
          },
        },
      ],
    })}
  </script>
</Head>

# Troubleshooting

The commands here use the service names from the [Installation Guide](./installation): `app` and `postgres`. If you use a compose file from the repository, the app is called `backend`.

Start with these two. Most problems show up here:

```bash
docker compose ps -a         # is everything "Up"?
docker compose logs app      # what did the app say?
```

## Docker

### The app exits right after starting

Look at the last lines of `docker compose logs app`.

| Message | Cause and fix |
|---|---|
| `You are using the default secret. Please set BETTER_AUTH_SECRET` | `BETTER_AUTH_SECRET` is missing. Generate one with `openssl rand -hex 32`, add it to `.env` and run `docker compose up -d` |
| `Waiting for database connection...` over and over | The database isn't running or `DATABASE_URL` has the wrong host. See [Database connection errors](#database-connection-errors) |
| `P1000: Authentication failed` | The database password is wrong. See [Database connection errors](#database-connection-errors) |

### "Port is already allocated" or "address already in use"

Another program uses the port. Find it, or choose a different host port, the number on the left:

```bash
sudo lsof -i :80
```

```yaml
ports:
  - '8080:3000'
```

Then include the port in `BETTER_AUTH_URL` and `FRONTEND_URL`, e.g. `http://localhost:8080`, and run `docker compose up -d`.

### "Permission denied" when running docker

On Linux your user may not be allowed to use Docker. Use `sudo docker ...`, or [add your user to the `docker` group](https://docs.docker.com/engine/install/linux-postinstall/) and log in again. Members of that group effectively have root access.

### "Permission denied" on uploads or the database folder

This doesn't normally happen with the named volumes from the Installation Guide. If you mount a host folder instead:

- **SELinux** (Fedora, RHEL): add `:z` to the mount, e.g. `./uploads:/data/uploads:z`.
- **Network shares** (NFS, SMB): the app container runs as root, and shares often block root. Keep the database on a local disk, and give the uploads share write access or use [S3 storage](./self-hosting/configuration#s3-compatible-storage).
- **`user:` in your compose file**: that user must own the uploads folder.

### I can't reach Hive-Pal from another device

1. Use the server's address, not `localhost`, e.g. `http://192.168.1.20`.
2. Set `BETTER_AUTH_URL` and `FRONTEND_URL` to that same address and run `docker compose up -d`. Otherwise the page may load but signing in fails.
3. Allow the port in the server's firewall.
4. Make sure the port isn't published only locally, as in `'127.0.0.1:8080:3000'`.

### A changed setting has no effect

`docker compose restart` keeps the old settings. Run `docker compose up -d`, which recreates the container. To see what the app received:

```bash
docker compose exec app printenv FRONTEND_URL
```

If the value is empty, your compose file doesn't pass that variable to the container. See [Customizing the Setup](./self-hosting/docker-setup#customizing-the-setup).

### Database connection errors

1. Check that `postgres` is `healthy` in `docker compose ps`.
2. In `DATABASE_URL`, the host must be the service name `postgres`, not `localhost`, and the port `5432`.
3. `POSTGRES_PASSWORD` only applies when the database is **first created**. If you changed it later, set the old value again, or change the password in the database to match:

   ```bash
   docker compose exec postgres psql -U postgres -c "ALTER USER postgres PASSWORD 'new-password';"
   ```

4. A password in `DATABASE_URL` must not contain characters such as `@`, `/`, `:` or `#` unless they are URL-encoded. `openssl rand -hex 32` gives a safe one.

## Signing In

### The admin account doesn't work

The admin account is created on the first start from `ADMIN_EMAIL` and `ADMIN_PASSWORD`. Check what happened:

```bash
docker compose logs app | grep -i admin
```

- `Created admin user`: the account exists. Sign in with the password that was in `.env` at that moment.
- `Promoted existing user`: the account already existed. Changing `ADMIN_PASSWORD` later doesn't change its password; use **Forgot password** or let another admin reset it.
- `not set — skipping`: add both variables and run `docker compose up -d`.
- `Admin seeding failed`: the reason is just above. The password needs at least 8 characters.

### I can't log in, or I'm logged out straight away

1. `BETTER_AUTH_URL` and `FRONTEND_URL` must match the address in your browser exactly, including `http`/`https` and the port.
2. If `BETTER_AUTH_URL` starts with `https://`, open the site over HTTPS. Browsers drop its session cookies on plain HTTP.
3. `BETTER_AUTH_SECRET` must stay the same. Changing it signs everyone out.
4. Set `COOKIE_DOMAIN` only if the web app and API run on different subdomains.
5. Clear the site's cookies and try again.

### Magic links or password resets not arriving

Both need a configured mail provider:

1. Confirm that the SMTP or Resend variables are set (see [Configuration → Email](./self-hosting/configuration#email)). `Email functionality disabled - no provider configured` in the app's log means they aren't.
2. Check the log for send errors.
3. Verify that `FROM_EMAIL` is an address your provider lets you send from.
4. With `DISABLE_REGISTRATION=true`, no magic link is sent to an address without an account. The login page shows the same message either way, so check that the account exists under **Admin → Users**.

### Passkeys not working

1. Use **HTTPS**. Browsers only allow passkeys on secure pages, except on `localhost`.
2. Set `PASSKEY_RP_ID` to your domain, e.g. `hive.example.com` without `https://`. It defaults to `localhost`.

## Uploads

### Photos or recordings can't be uploaded

1. Storage defaults to S3. If you don't use S3, set `STORAGE_TYPE=local`. `S3 storage not configured` in the log points to this.
2. Check the [size limits](./self-hosting/configuration#file-storage). Behind nginx, `client_max_body_size` must be large enough too.

## Using the App

### Hives or inspections seem to be missing

1. Check that the right apiary is selected.
2. Clear any filters.
3. On a shared apiary, another member may have changed the data.

### I can't add or edit records

1. On a shared apiary you may only have view access. Ask the owner.
2. Look for red error messages in the form.
3. Check `docker compose logs app` for errors.

### Pages load slowly

Check the server with `docker stats` and `df -h`, and compare it with the [requirements](./self-hosting/requirements). To see how large the database is:

```bash
docker compose exec postgres psql -U postgres -d beekeeper -c "SELECT pg_size_pretty(pg_database_size('beekeeper'));"
```

On a phone, also check the connection and try clearing the browser cache.

## Backups

See [Backup & Restore](./self-hosting/backup-restore).

## Getting More Help

Search the [GitHub issues](https://github.com/martinhrvn/hive-pal/issues), ask on [Discord](https://discord.gg/GswprNTtxv), or open a new issue with:

- what you did, what you expected and what happened
- the output of `docker compose ps -a` and the relevant lines from `docker compose logs app`
- your compose file, **with passwords and secrets removed**
