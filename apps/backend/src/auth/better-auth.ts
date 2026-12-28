import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import {
  magicLink,
  admin,
  customSession,
  genericOAuth,
  jwt,
} from 'better-auth/plugins';
import { adminAc, userAc } from 'better-auth/plugins/admin/access';
import { passkey } from '@better-auth/passkey';
import { mcp } from '@better-auth/mcp';
import {
  APIError,
  createAuthMiddleware,
  getSessionFromCtx,
} from 'better-auth/api';
import {
  hashPassword as scryptHash,
  verifyPassword as scryptVerify,
} from 'better-auth/crypto';
import * as bcrypt from 'bcrypt';
import { PASSWORD_MIN_LENGTH } from 'shared-schemas';
import { PrismaPg } from '@prisma/adapter-pg';
import { Prisma, PrismaClient } from '../generated/prisma/client.js';
import { authDeps } from './auth-deps';
import { UserLoginEvent } from '../events/auth.events';
import {
  LOCAL_LOGIN_PATHS,
  isLocalLoginDisabled,
  loadOidcConfig,
} from './oidc-config';
import { isRegistrationDisabled } from './registration-config';
import { secureSsoAccountLink } from './sso-linking';
import { enabledSocialProviders, loadSocialProviders } from './social-config';
import {
  MCP_SCOPES,
  loadMcpConfig,
  nativeLoopbackRegistration,
} from './mcp-config';

// Optional string[] fields of the OAuth provider models, stored as Json?
// because Prisma lists can't be NULL. The plugin writes an explicit null for
// "not set" (e.g. a resource with no scope restriction), which Prisma only
// accepts for Json columns as Prisma.DbNull.
const NULLABLE_LIST_FIELDS: Record<string, readonly string[]> = {
  OauthClient: [
    'scopes',
    'contacts',
    'postLogoutRedirectUris',
    'grantTypes',
    'responseTypes',
  ],
  OauthResource: ['allowedScopes'],
  OauthRefreshToken: ['resources', 'requestedUserInfoClaims'],
  OauthAccessToken: ['resources', 'requestedUserInfoClaims'],
  OauthConsent: ['resources', 'requestedUserInfoClaims'],
};

const nullListsToDbNull = (fields: readonly string[], data: unknown): void => {
  if (Array.isArray(data)) {
    data.forEach((row) => nullListsToDbNull(fields, row));
    return;
  }
  if (!data || typeof data !== 'object') return;
  const row = data as Record<string, unknown>;
  for (const field of fields) {
    if (row[field] === null) row[field] = Prisma.DbNull;
  }
};

const prismaForAuth = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
}).$extends({
  query: {
    $allModels: {
      $allOperations({ model, args, query }) {
        const fields = NULLABLE_LIST_FIELDS[model];
        if (fields && args && typeof args === 'object') {
          const writes = args as Record<string, unknown>;
          for (const key of ['data', 'create', 'update']) {
            nullListsToDbNull(fields, writes[key]);
          }
        }
        return query(args);
      },
    },
  },
});

const isBcryptHash = (hash: string): boolean =>
  hash.startsWith('$2a$') || hash.startsWith('$2b$') || hash.startsWith('$2y$');

// Whether auth cookies get the `Secure` attribute.
//
// Browsers silently drop `Secure` cookies sent over plain http on every host
// except localhost, so a deployment served over http (e.g. a LAN host/IP
// behind a TLS-less reverse proxy) MUST issue non-Secure cookies or login
// breaks with no server-side error (the session cookie is set but never stored
// or replayed by the browser).
//
// Precedence:
//   1. BETTER_AUTH_SECURE_COOKIES=true|false — explicit override
//   2. otherwise: Secure only when BETTER_AUTH_URL is https:// — i.e. derived
//      from the protocol the app is actually served over (this also matches
//      Better Auth's own default behaviour).
const useSecureCookies =
  process.env.BETTER_AUTH_SECURE_COOKIES !== undefined
    ? process.env.BETTER_AUTH_SECURE_COOKIES.toLowerCase() === 'true'
    : (process.env.BETTER_AUTH_URL ?? '').startsWith('https://');

const frontendUrl = process.env.FRONTEND_URL ?? 'http://localhost:5173';
const mcpConfig = loadMcpConfig();
if (!mcpConfig.enabled && process.env.MCP_ENABLED?.toLowerCase() !== 'false') {
  console.warn(
    `[auth] MCP is disabled: its resource URL ${mcpConfig.resource} must be https (or a loopback host in development).`,
  );
}

const oidc = loadOidcConfig();
const localLoginDisabled = isLocalLoginDisabled(process.env, oidc);
if (
  !oidc.enabled &&
  process.env.DISABLE_LOCAL_LOGIN?.toLowerCase() === 'true'
) {
  console.warn(
    '[auth] DISABLE_LOCAL_LOGIN is ignored because OIDC is not fully configured (OIDC_ISSUER/OIDC_DISCOVERY_URL, OIDC_CLIENT_ID, OIDC_CLIENT_SECRET).',
  );
}

// Admin-created accounts (POST /api/users, scripts/seed-admin.ts) bypass this:
// the admin plugin's createUser has no sign-up gate.
const registrationDisabled = isRegistrationDisabled();

const socialProviders = loadSocialProviders();
// Providers whose sign-in proves the user owns the account's email address.
const ssoProviderIds: string[] = [
  ...(oidc.enabled ? [oidc.providerId] : []),
  ...enabledSocialProviders(socialProviders),
];

export const auth = betterAuth({
  database: prismaAdapter(prismaForAuth, { provider: 'postgresql' }),
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL,
  trustedOrigins: [frontendUrl],
  // The jwt plugin's session-to-JWT endpoint isn't used; MCP access tokens
  // come from the OAuth provider's /oauth2/token.
  disabledPaths: mcpConfig.enabled ? ['/token'] : [],

  emailAndPassword: {
    enabled: true,
    autoSignIn: true,
    disableSignUp: registrationDisabled,
    minPasswordLength: PASSWORD_MIN_LENGTH,
    password: {
      hash: scryptHash,
      verify: async ({ password, hash }) => {
        if (isBcryptHash(hash)) {
          return bcrypt.compare(password, hash);
        }
        return scryptVerify({ password, hash });
      },
    },
    sendResetPassword: async ({ user, url }) => {
      await authDeps.mail.sendPasswordResetEmail(user.email, url);
    },
    // A password set through a reset or account-setup link is the user's own,
    // so a pending forced change (temp password from an admin) is satisfied.
    onPasswordReset: async ({ user }) => {
      await authDeps.prisma.user.update({
        where: { id: user.id },
        data: { passwordChangeRequired: false },
      });
    },
  },

  user: {
    additionalFields: {
      role: {
        type: 'string',
        required: false,
        defaultValue: 'USER',
        input: false,
      },
      passwordChangeRequired: {
        type: 'boolean',
        defaultValue: false,
        input: false,
      },
      lastLoginAt: { type: 'date', required: false, input: false },
      privacyPolicyConsent: { type: 'boolean', defaultValue: false },
      privacyConsentTimestamp: { type: 'date', required: false },
      newsletterConsent: { type: 'boolean', defaultValue: false },
      newsletterConsentTimestamp: { type: 'date', required: false },
    },
  },

  socialProviders: {
    ...(socialProviders.google && {
      google: {
        ...socialProviders.google,
        prompt: 'select_account',
        disableSignUp: registrationDisabled,
      },
    }),
    ...(socialProviders.facebook && {
      facebook: {
        ...socialProviders.facebook,
        disableSignUp: registrationDisabled,
      },
    }),
  },

  account: {
    accountLinking: {
      enabled: true,
      // The IdP is self-hosted and admin-controlled, so its email claim is
      // trusted for matching even when it doesn't send email_verified=true.
      // Facebook only returns confirmed addresses but never says so
      // (Better Auth reports them as unverified); Google sends
      // email_verified, so it needs no entry here.
      trustedProviders: [
        ...(oidc.enabled ? [oidc.providerId] : []),
        ...(socialProviders.facebook ? ['facebook'] : []),
      ],
      // Hive Pal has no email-verification step, so most local accounts are
      // unverified. Linking them is allowed; secureOidcAccountLink() strips
      // the local credentials of such accounts on an implicit link.
      requireLocalEmailVerified: false,
    },
  },

  session: {
    expiresIn: 60 * 60 * 24 * 7,
    cookieCache: { enabled: true, maxAge: 60 * 5 },
  },

  advanced: {
    // Apply the Secure decision globally so EVERY auth cookie agrees
    // (session_token, the session_data cache cookie, CSRF, etc.). Previously
    // only session_token carried an override, which left session_data Secure
    // while session_token wasn't (or vice versa) and silently broke sessions
    // over http. See the `useSecureCookies` definition above.
    useSecureCookies,
    cookies: {
      session_token: {
        attributes: {
          sameSite: 'lax',
          secure: useSecureCookies,
          ...(process.env.COOKIE_DOMAIN
            ? { domain: process.env.COOKIE_DOMAIN }
            : {}),
        },
      },
    },
  },

  hooks: {
    // Must stay async: Better Auth only honours errors from a rejected promise.
    // eslint-disable-next-line @typescript-eslint/require-await
    before: createAuthMiddleware(async (ctx) => {
      if (localLoginDisabled && LOCAL_LOGIN_PATHS.has(ctx.path)) {
        // Better Auth's APIError is how hooks reject a request.
        // eslint-disable-next-line @typescript-eslint/only-throw-error
        throw new APIError('FORBIDDEN', {
          message: 'Local login is disabled. Please sign in with SSO.',
        });
      }
      if (ctx.path === '/oauth2/register') {
        const defaults = nativeLoopbackRegistration(ctx.body);
        if (defaults) return { context: { body: defaults } };
      }
    }),
    after: createAuthMiddleware(async (ctx) => {
      // Lazy bcrypt → scrypt rehash on successful email sign-in
      if (
        ctx.path === '/sign-in/email' &&
        (ctx.context as { newSession?: { user: { id: string } } }).newSession
      ) {
        const plain = (ctx.body as { password?: string } | undefined)?.password;
        if (plain) {
          const userId = (
            ctx.context as { newSession: { user: { id: string } } }
          ).newSession.user.id;
          const account = await authDeps.prisma.account.findFirst({
            where: { userId, providerId: 'credential' },
          });
          if (account?.password && isBcryptHash(account.password)) {
            const newHash = await scryptHash(plain);
            await authDeps.prisma.account.update({
              where: { id: account.id },
              data: { password: newHash },
            });
          }
        }
      }

      // Admin resetting another user's password → mark target user as needing change
      if (ctx.path === '/admin/set-user-password') {
        const body = ctx.body as { userId?: string } | undefined;
        if (body?.userId) {
          await authDeps.prisma.user.update({
            where: { id: body.userId },
            data: { passwordChangeRequired: true },
          });
        }
      }

      // User changing their own password → clear the flag
      if (ctx.path === '/change-password') {
        const session = (ctx.context as { session?: { user?: { id: string } } })
          .session;
        if (session?.user?.id) {
          await authDeps.prisma.user.update({
            where: { id: session.user.id },
            data: { passwordChangeRequired: false },
          });
        }
      }
    }),
  },

  databaseHooks: {
    account: {
      create: {
        after: async (account, ctx) => {
          if (ssoProviderIds.length === 0) return;
          await secureSsoAccountLink({
            prisma: authDeps.prisma,
            providerIds: ssoProviderIds,
            account,
            isLinkedBySignedInOwner: async () => {
              // Manual linking (settings page) runs the OAuth callback with
              // the owner's session cookie; an implicit link at sign-in
              // has no session for this user.
              if (!ctx) return false;
              try {
                const session = await getSessionFromCtx(ctx);
                return session?.user.id === account.userId;
              } catch {
                return false;
              }
            },
          });
        },
      },
    },
    user: {
      create: {
        after: async (user) => {
          // Auto-create a default apiary so new users land in a usable app
          // instead of being forced through onboarding. Location is left null
          // intentionally — weather stays off until the user sets coordinates.
          await authDeps.prisma.apiary.create({
            data: {
              name: 'My Apiary',
              userId: user.id,
              settings: { inspectionType: 'data_driven' },
            },
          });
        },
      },
    },
    session: {
      create: {
        after: async (session) => {
          const dbUser = await authDeps.prisma.user.findUnique({
            where: { id: session.userId },
            select: { lastLoginAt: true, email: true, role: true },
          });
          if (!dbUser) return;
          const previousLoginAt = dbUser.lastLoginAt;
          // Self-heal the configured admin account: whoever logs in with
          // ADMIN_EMAIL always gets the ADMIN role, regardless of how/when the
          // account was created (covers signups that pre-date or bypass the
          // startup seed). Comparison is case-insensitive.
          const adminEmail = process.env.ADMIN_EMAIL?.toLowerCase();
          const promoteToAdmin =
            !!adminEmail &&
            dbUser.email.toLowerCase() === adminEmail &&
            dbUser.role !== 'ADMIN';
          await authDeps.prisma.user.update({
            where: { id: session.userId },
            data: {
              lastLoginAt: new Date(),
              ...(promoteToAdmin ? { role: 'ADMIN' } : {}),
            },
          });
          authDeps.eventEmitter.emit(
            'user.login',
            new UserLoginEvent(session.userId, dbUser.email, previousLoginAt),
          );
        },
      },
    },
  },

  plugins: [
    magicLink({
      sendMagicLink: async ({ email, url }) => {
        // disableSignUp is only checked when the link is opened, so without
        // this anyone could make the server email strangers a dead link.
        if (registrationDisabled) {
          const user = await authDeps.prisma.user.findUnique({
            where: { email: email.toLowerCase() },
            select: { id: true },
          });
          if (!user) return;
        }
        // Not awaited: the response time would reveal which addresses have an
        // account. MailService logs its own failures.
        void authDeps.mail.sendMagicLink(email, url);
      },
      expiresIn: 60 * 15,
      disableSignUp: registrationDisabled,
    }),
    passkey({
      rpID: process.env.PASSKEY_RP_ID ?? 'localhost',
      rpName: 'Hive Pal',
      origin: frontendUrl,
    }),
    ...(mcpConfig.enabled
      ? [
          jwt(),
          mcp({
            resource: mcpConfig.resource,
            // The login and consent pages are SPA routes on the frontend.
            loginPage: `${frontendUrl}/login`,
            consentPage: `${frontendUrl}/oauth/consent`,
            scopes: MCP_SCOPES,
            // MCP clients register themselves (RFC 7591) before the first login.
            allowDynamicClientRegistration: true,
            allowUnauthenticatedClientRegistration: true,
            clientRegistrationDefaultScopes: MCP_SCOPES,
          }),
        ]
      : []),
    ...(oidc.enabled
      ? [
          genericOAuth({
            config: [
              {
                providerId: oidc.providerId,
                discoveryUrl: oidc.discoveryUrl,
                clientId: oidc.clientId,
                clientSecret: oidc.clientSecret,
                scopes: oidc.scopes,
                pkce: true,
                disableSignUp: !oidc.allowSignup,
                mapProfileToUser: (profile) => {
                  const preferredUsername =
                    typeof profile.preferred_username === 'string'
                      ? profile.preferred_username
                      : undefined;
                  return {
                    name:
                      profile.name ||
                      preferredUsername ||
                      profile.email ||
                      undefined,
                  };
                },
              },
            ],
          }),
        ]
      : []),
    admin({
      defaultRole: 'USER',
      adminRoles: ['ADMIN'],
      // Permission checks look roles up by name, and the built-in table only
      // knows lowercase admin/user: without this, ADMIN may not set
      // passwords, ban, change roles or create users.
      roles: { ADMIN: adminAc, USER: userAc },
    }),
    customSession(async ({ user, session }) => {
      const dbUser = await authDeps.prisma.user.findUnique({
        where: { id: user.id },
        select: {
          passwordChangeRequired: true,
          role: true,
          privacyPolicyConsent: true,
        },
      });
      // The signup form records consent. Accounts that skipped it (created
      // through SSO or by an admin) are asked once after their first login.
      const consentRequired = !!dbUser && !dbUser.privacyPolicyConsent;
      return {
        user: {
          ...user,
          role: dbUser?.role ?? 'USER',
          passwordChangeRequired: dbUser?.passwordChangeRequired ?? false,
          consentRequired,
        },
        session,
      };
    }),
  ],
});

export type Auth = typeof auth;
