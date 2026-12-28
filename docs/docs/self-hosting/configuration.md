---
sidebar_position: 4
title: Configuration
description: Complete environment-variable reference for Hive-Pal — database, Better Auth, email, file storage, AI, HiveHub, and error tracking.
keywords: [hive-pal configuration, environment variables, better auth, smtp, s3 storage, self-hosting]
---

# Configuration

Hive-Pal is configured with environment variables on the app container. With the setup from the [Installation Guide](../installation), add them to `.env` and run `docker compose up -d` to apply them. `docker compose restart` is not enough.

## Required

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | PostgreSQL connection string, e.g. `postgres://postgres:postgres@postgres:5432/beekeeper` |
| `BETTER_AUTH_SECRET` | Secret used to sign Better Auth sessions/cookies. The app doesn't start without it. Use 32+ random chars: `openssl rand -hex 32` |
| `JWT_SECRET` | Signs calendar feed links and HiveHub requests, and takes part in signing file links. Use a different value from `BETTER_AUTH_SECRET`: `openssl rand -hex 32` |
| `BETTER_AUTH_URL` | Public base URL where the app and `/api/auth/*` are served, e.g. `https://hive.example.com` |
| `FRONTEND_URL` | Public URL of the app. Used in email links and as a trusted auth origin |
| `ADMIN_EMAIL` | Initial admin account email (seeded on startup) |
| `ADMIN_PASSWORD` | Initial admin password, 8+ characters. Only used when the account is created; changing it later has no effect |

:::note Single-container deployments
Because the app serves the frontend and API from the same address, you do **not** need `VITE_API_URL`, `API_URL` or `ALLOWED_ORIGINS`. `VITE_API_URL` is only used by the development server.
:::

## Authentication

Hive-Pal authenticates with [Better Auth](https://www.better-auth.com/). Beyond the required `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL`:

| Variable | Description | Default |
|----------|-------------|---------|
| `PASSKEY_RP_ID` | WebAuthn relying-party ID for passkeys. Set to your domain in production | `localhost` |
| `COOKIE_DOMAIN` | Set when frontend and backend share a parent domain across subdomains (e.g. `.example.com`) | — |
| `BETTER_AUTH_SECURE_COOKIES` | Overrides whether session cookies are sent only over HTTPS. By default this follows `BETTER_AUTH_URL`: on for `https://`, off for `http://` | — |
| `DISABLE_REGISTRATION` | Turn off public sign-up (email and password, magic link, Google, Facebook). Admins create accounts instead; see [Managing users](#managing-users) | `false` |

:::caution Always set JWT_SECRET
`JWT_SECRET` isn't used for signing in, but without it calendar feed links are signed with a default value that is public in the source code, so anyone could forge one.
:::

### Managing users

A fresh install lets anyone who can reach it create an account. For a private instance, you have two options.

**Accounts managed in Hive-Pal.** Set `DISABLE_REGISTRATION=true`. The sign-up page and every "create account" link disappear, and new visitors can only sign in. Admins create accounts under **Admin → Users → Create user**, either:

- with a **temporary password** that you pass on. The user has to choose a new password the first time they sign in.
- with an **emailed setup link** (needs [email](#email) configured). The user picks their own password; the link is valid for 72 hours.

The same page lets admins search and filter users, reset passwords, promote users to admin, ban and unban them, and delete accounts. The account in `ADMIN_EMAIL` is created on startup and stays an admin even with registration disabled.

**Accounts managed by your identity provider.** Configure [single sign-on](#single-sign-on-oidc--authentik) and leave `OIDC_ALLOW_SIGNUP=true`. People your provider lets in get an account on their first sign-in. `DISABLE_REGISTRATION` does not affect OIDC sign-up, so you can combine both: no public sign-up, with SSO creating accounts.

Users created by an admin or through SSO are asked to accept the privacy policy once, after their first sign-in.

### Single sign-on (OIDC / Authentik)

Hive-Pal can sign users in through any OpenID Connect provider. It has been designed with [Authentik](https://goauthentik.io/) in mind. SSO is enabled as soon as the issuer (or discovery URL), client ID and client secret are set.

| Variable | Description | Default |
|----------|-------------|---------|
| `OIDC_ISSUER` | Issuer URL of the provider. Authentik: `https://auth.example.com/application/o/<app-slug>/` | — |
| `OIDC_DISCOVERY_URL` | Full discovery URL; overrides the one derived from `OIDC_ISSUER` | `<OIDC_ISSUER>/.well-known/openid-configuration` |
| `OIDC_CLIENT_ID` | Client ID of the OAuth2/OpenID provider | — |
| `OIDC_CLIENT_SECRET` | Client secret of the OAuth2/OpenID provider | — |
| `OIDC_PROVIDER_ID` | Internal provider ID, used in the redirect URI | `authentik` |
| `OIDC_SCOPES` | Requested scopes (space- or comma-separated) | `openid profile email` |
| `OIDC_BUTTON_LABEL` | Text of the login button | `Sign in with SSO` |
| `OIDC_ALLOW_SIGNUP` | Create a Hive-Pal account on the first SSO login when no account with that email exists. With `false`, only existing users can sign in via SSO | `true` |
| `DISABLE_LOCAL_LOGIN` | Disable password, magic-link and passkey sign-in as well as email sign-up, so that only SSO remains. Ignored while SSO is not configured | `false` |

**How users are matched:** accounts are matched **by email address** (case-insensitive). The provider's email claim is trusted even when it doesn't send `email_verified=true`, so make sure users can't change their own email address in Authentik.

When SSO is linked implicitly to an existing account whose email was never verified (typically an account registered with a password), the password, passkeys and sessions of that account are removed. This prevents someone from pre-registering an account with another person's email and keeping access after that person's first SSO login. The owner keeps all data and can still set a password again via "Forgot password". Accounts with a verified email (older accounts, magic-link users), and accounts linked by their owner from **Settings → Linked accounts**, keep their password. Google and Facebook sign-in (see below) follow the same rules.

Users created through SSO, Google or Facebook are asked once to accept the privacy policy after their first login.

#### Authentik setup

1. In Authentik, go to **Applications → Providers** and create an **OAuth2/OpenID Provider**:
   - **Client type:** Confidential
   - **Redirect URIs (strict):** `<BETTER_AUTH_URL>/api/auth/callback/authentik`, e.g. `https://hive.example.com/api/auth/callback/authentik`. If you changed `OIDC_PROVIDER_ID`, use that value instead of `authentik`.
   - **Scopes:** keep the default `openid`, `email` and `profile` mappings.
2. Create an **Application** that uses this provider and note its **slug**. Bind users or groups to it to control who may sign in.
3. Configure Hive-Pal:

   ```bash
   OIDC_ISSUER=https://auth.example.com/application/o/<app-slug>/
   OIDC_CLIENT_ID=<client id>
   OIDC_CLIENT_SECRET=<client secret>
   OIDC_BUTTON_LABEL="Sign in with Authentik"
   # OIDC_ALLOW_SIGNUP=false     # only allow existing Hive-Pal users
   # DISABLE_LOCAL_LOGIN=true    # SSO only
   ```

4. Restart Hive-Pal. The login page now shows the SSO button.

:::tip
Keep local login enabled until you have confirmed that SSO works. Users with `ADMIN_EMAIL` get the admin role no matter how they sign in.
:::

### Google and Facebook sign-in

Each provider is enabled as soon as its client ID and secret are set. The login and registration pages then show a **Continue with Google** / **Continue with Facebook** button, and users can link or unlink these accounts under **Settings → Linked accounts**. Both can be used alongside password login and OIDC SSO.

| Variable | Description | Default |
|---|---|---|
| `GOOGLE_CLIENT_ID` | OAuth client ID from the Google Cloud console | — |
| `GOOGLE_CLIENT_SECRET` | OAuth client secret | — |
| `FACEBOOK_CLIENT_ID` | Facebook app ID | — |
| `FACEBOOK_CLIENT_SECRET` | Facebook app secret | — |

Redirect URIs to register with the provider:

- Google: `<BETTER_AUTH_URL>/api/auth/callback/google`
- Facebook: `<BETTER_AUTH_URL>/api/auth/callback/facebook`

Accounts are matched **by email address**, as with OIDC. Google sign-in only links to an existing account when Google reports the address as verified. Facebook sends only confirmed addresses but never says so, so Hive-Pal trusts the email Facebook returns. Users whose Facebook account has no email address can't sign in with it.

#### Google setup

1. In the [Google Cloud console](https://console.cloud.google.com/apis/credentials), configure the **OAuth consent screen** (scopes `openid`, `email`, `profile`).
2. Create an **OAuth client ID** of type **Web application** and add the redirect URI above under **Authorized redirect URIs**.
3. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` and restart Hive-Pal.

#### Facebook setup

1. In [Meta for Developers](https://developers.facebook.com/apps/), create an app with the **Authenticate and request data from users with Facebook Login** use case, and add the `email` permission.
2. Under **Facebook Login → Settings**, add the redirect URI above to **Valid OAuth Redirect URIs**.
3. Copy the **App ID** and **App secret** from **App settings → Basic** into `FACEBOOK_CLIENT_ID` and `FACEBOOK_CLIENT_SECRET` and restart Hive-Pal. The app must be switched to **Live** mode before people outside your developer team can sign in.
4. Before going Live, Facebook asks for a **Privacy Policy URL** and a **User data deletion** URL under **App settings → Basic**. Use `<FRONTEND_URL>/privacy-policy` and choose **Data deletion instructions URL** with `<FRONTEND_URL>/data-deletion`. Both pages name the hivepal.app operator and contact address, so self-hosted instances should point Facebook at their own pages instead.

### AI assistants (MCP)

Hive-Pal serves an [MCP](https://modelcontextprotocol.io/) endpoint at `<BETTER_AUTH_URL>/api/mcp` and acts as the OAuth server MCP clients sign in through (see [Connecting AI assistants](../user-guide/mcp.md)).

| Variable | Description | Default |
|----------|-------------|---------|
| `MCP_ENABLED` | Set to `false` to turn off the MCP endpoint and the OAuth provider | `true` |

MCP requires `BETTER_AUTH_URL` to be `https://` (plain `http://` works only on `localhost`), so it is switched off automatically on deployments served over plain http. If a reverse proxy sits in front of Hive-Pal, it must also forward `/.well-known/oauth-protected-resource`, `/.well-known/oauth-authorization-server` and `/.well-known/openid-configuration` to the backend.

## Email

Email powers magic-link sign-in and password-reset messages. Hive-Pal supports **Resend** or **SMTP** and auto-selects based on what's configured. Without email, password and passkey login still work, but magic links and password resets do not.

| Variable | Description |
|----------|-------------|
| `MAIL_PROVIDER` | Force a provider: `resend`, `smtp`, or `none`. Auto-selects if unset |
| `FROM_EMAIL` | Sender address for outgoing mail |
| `RESEND_API_KEY` | API key for the Resend provider |
| `SMTP_HOST` | SMTP server hostname |
| `SMTP_PORT` | SMTP server port (e.g. `587` or `465`) |
| `SMTP_USER` | SMTP username |
| `SMTP_PASS` | SMTP password (for Gmail, use an App Password) |
| `SMTP_SECURE` | `true` for port 465 (SSL), `false` for 587 (TLS) |
| `SMTP_REJECT_UNAUTHORIZED` | Reject invalid TLS certs. Default `true`; set `false` for self-signed certs |

## File Storage

Hive-Pal stores uploaded audio recordings and photos in either the local filesystem or S3-compatible object storage. Choose with `STORAGE_TYPE`.

| Variable | Description | Default |
|----------|-------------|---------|
| `STORAGE_TYPE` | `local` or `s3` | `s3` |
| `STORAGE_LOCAL_PATH` | Directory for local storage. In Docker this is backed by the `uploads` volume | `/data/uploads` |
| `AUDIO_MAX_FILE_SIZE` | Max request size for audio uploads, in bytes | `52428800` (50 MB) |
| `PHOTO_MAX_FILE_SIZE` | Max size of a photo, in bytes | `10485760` (10 MB) |
| `DOCUMENT_MAX_FILE_SIZE` | Max size of a document, in bytes | `20971520` (20 MB) |
| `MAX_IMPORT_SIZE_BYTES` | Max size of an account import file, in bytes | 2 GB |
| `INSPECTION_AUDIO_MAX_FILE_SIZE` | Max size of a single inspection recording, in bytes. A recording must fit under both limits, so with the defaults the effective limit is 10 MB | `10485760` (10 MB) |
| `BACKEND_PUBLIC_URL` | Public URL of the app, used to build absolute download links for locally stored files. Needed when something outside the container downloads files, such as a [pull-mode AI worker](#ai-voice-inspections--assistant) | — |

### Local storage

The simplest option — no external services. Mount a volume at `/data/uploads`:

```bash
STORAGE_TYPE=local
STORAGE_LOCAL_PATH=/data/uploads
```

### How files reach the browser

With either storage type, photos, documents and recordings load from the app's own origin at `/api/storage/files/...`. The app streams them from storage. The URLs are signed and time-limited (HMAC-SHA256 with `JWT_SECRET`, falling back to `BETTER_AUTH_SECRET`). Each URL stays the same for a few hours and is sent with a matching `Cache-Control: public, max-age=…`, so browsers and a CDN in front of the app can cache it. A cached copy never outlives its URL's expiry, which is at most 7 hours.

If your CDN skips the cache for `/api/*`, add an exception for `/api/storage/files/*` to get the benefit.

### S3-compatible storage

Use AWS S3, MinIO, or any S3-compatible service:

```bash
STORAGE_TYPE=s3
S3_ENDPOINT=https://s3.us-east-1.amazonaws.com  # or your MinIO endpoint
S3_REGION=us-east-1
S3_BUCKET=hivepal-uploads
S3_ACCESS_KEY_ID=your_key
S3_SECRET_ACCESS_KEY=your_secret
```

Browsers never talk to the bucket, so it needs no public access or CORS rules. Only the app and, in pull mode, the AI worker download from it directly, using pre-signed URLs.

## HiveHub Integration

Hive-Pal can show live data from a separate HiveHub (formerly HiveScale) backend.

| Variable | Description | Default |
|----------|-------------|---------|
| `HIVEHUB_API_BASE_URL` | Base URL of the HiveHub backend | — |
| `HIVEHUB_SERVICE_API_KEY` | Shared key Hive-Pal sends to HiveHub. Must equal `HIVEPAL_SERVICE_API_KEY` on HiveHub | — |
| `JWT_SECRET` | Signs the user tokens Hive-Pal forwards. Must equal `HIVEPAL_JWT_SECRET` on HiveHub | — |
| `HIVESCALE_SD_IMPORT_MAX_FILE_SIZE` | Max SD-import upload, in bytes | 250 MB |
| `HIVEHUB_FIRMWARE_MAX_FILE_SIZE` | Max firmware upload, in bytes | 16 MB |

The older names `HIVESCALE_API_BASE_URL` and `HIVESCALE_SERVICE_API_KEY` still work. HiveHub stores the measurements and device roles; Hive-Pal only forwards requests from signed-in users. See the [HiveHub guide](../user-guide/hivescale).

## AI (Voice Inspections & Assistant)

Voice inspections (transcribing recordings and drafting inspection fields from them) and the [Apiary Assistant](../user-guide/assistant) need a separate AI service: the `ghcr.io/martinhrvn/hivepal-ai` image, built from `apps/ai-app`. The setup steps are in [Docker Setup → Enabling Voice Inspections](./docker-setup#enabling-voice-inspections-ai-worker). This section lists the variables on the **app** container.

| Variable | Description | Default |
|----------|-------------|---------|
| `AI_ENABLED` | Set to `true` to turn on AI analysis and the Assistant. Otherwise both return "AI is disabled" | — |
| `AI_PROCESSING_MODE` | How audio jobs reach the AI service: `push` (the app calls the AI service over HTTP), `pull` (a worker polls the app for jobs) or `auto` (pull, but the app pushes any job no worker has claimed after `AI_PULL_FALLBACK_MINUTES`) | `push` |
| `AI_SERVICE_BASE_URL` | URL of the AI service, used by push mode and the Assistant | `http://hivepal-ai:8008` |
| `AI_API_KEY` | Shared secret sent as a Bearer token to the AI service. Must match `AI_API_KEY` on the AI service. In push mode, jobs stay pending until it is set | — |
| `AI_REQUEST_TIMEOUT_MS` | Timeout for calls to the AI service, in milliseconds | `300000` (5 min) |
| `AI_PULL_FALLBACK_MINUTES` | In `auto` mode, how long a job waits for a worker before the app pushes it | `10` |
| `WORKER_JOB_LEASE_MS` | How long a pull worker holds a claimed job before it is requeued. Raise it if long recordings take longer than this to transcribe | `300000` (5 min) |
| `OLLAMA_MODEL` | Model the Assistant asks the AI service to use. If unset, the AI service uses its own default | — |

:::info Pull mode and local storage
A pull worker downloads recordings from the app. With `STORAGE_TYPE=local`, set `BACKEND_PUBLIC_URL` to a URL the worker can reach, and set `JWT_SECRET`, which signs the download links. Otherwise the worker receives a relative link it cannot download. With S3 the worker gets a pre-signed S3 URL instead.
:::

## Error Tracking (Optional)

Configure [Sentry](https://sentry.io/) to monitor errors in production.

| Variable | Description |
|----------|-------------|
| `SENTRY_DSN` | Backend Sentry DSN |
| `SENTRY_ENVIRONMENT` | Backend environment label (e.g. `production`) |
| `VITE_SENTRY_DSN` | Frontend Sentry DSN |
| `VITE_SENTRY_ENVIRONMENT` | Frontend environment label |

## Other

| Variable | Description | Default |
|----------|-------------|---------|
| `NODE_ENV` | Runtime mode. The image already sets it | `production` |
| `PORT` | Port the app listens on inside the container. Leave it alone and change the published port instead; the health check expects `3000` | `3000` |
| `DB_HOST`, `DB_PORT` | Database address the container waits for on startup | From `DATABASE_URL` |
| `LOG_LEVEL` | Detail of the log output, e.g. `warn`, `info`, `debug` | `info` |
| `LOKI_HOST` | Grafana Loki address to send logs to; see [Monitoring](./monitoring#logs) | — |
| `METRICS_PORT` | Internal port for Prometheus metrics; see [Monitoring](./monitoring#metrics) | `9100` |
| `VITE_FARO_URL`, `VITE_FARO_ENVIRONMENT` | Browser performance monitoring; see [Monitoring](./monitoring#frontend-observability-web-vitals) | — |

## Best Practices

- Never commit secrets to version control — use an `.env` file or your orchestrator's secret store.
- Generate `BETTER_AUTH_SECRET` and `JWT_SECRET` separately with `openssl rand -hex 32` and keep them stable. Changing the first signs everyone out; changing the second breaks calendar subscriptions.
- Set `BETTER_AUTH_URL`, `FRONTEND_URL`, and `PASSKEY_RP_ID` to your real public domain before going live. `BETTER_AUTH_URL` also determines the SSO redirect URI.
- Configure email so users can reset passwords and use magic links.
