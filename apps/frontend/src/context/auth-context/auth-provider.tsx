import React, {
  useEffect,
  useMemo,
  useCallback,
  useRef,
  useState,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { AuthContext } from '@/context/auth-context/auth-context.ts';
import { authClient, useSession } from '@/lib/auth-client';
import { usePrerender } from '@/context/prerender-context';
import {
  clearCachedUser,
  readCachedUser,
  writeCachedUser,
} from '@/lib/session-cache';

export const APIARY_SELECTION = 'hive_pal_apiary_selection';
// When set to 'true', the app shows data across ALL of the user's apiaries
// instead of filtering to the single selected apiary (APIARY_SELECTION).
export const VIEW_ALL_APIARIES = 'hive_pal_view_all_apiaries';
const LEGACY_TOKEN_KEY = 'hive_pal_auth_token';

interface AuthProviderProps {
  children: React.ReactNode;
}

const sanitizeRedirect = (url: string, fallback = '/'): string => {
  if (!url || !url.startsWith('/') || url.startsWith('//')) return fallback;
  return url;
};

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const queryClient = useQueryClient();
  const { data: session, isPending, error } = useSession();
  const sessionUser = session?.user ?? null;

  // A prerendered public page is a logged-out render by construction (the
  // backend only serves it to visitors without a session cookie). Treat the
  // very first session check as already resolved there, so the hydrating
  // client render matches the server markup instead of flashing a spinner.
  const prerendered = usePrerender() !== null;
  const [settledOnce, setSettledOnce] = useState(false);
  useEffect(() => {
    if (!isPending) setSettledOnce(true);
  }, [isPending]);

  // While the session check is in flight, or failed without an answer (offline,
  // server error), carry on as the user it last confirmed. Returning users then
  // see their cached data without waiting a roundtrip for the check.
  const [cachedUser, setCachedUser] = useState(readCachedUser);
  const isUnanswered = isPending || (!!error && error.status !== 401);
  const user =
    sessionUser ?? (isUnanswered && !prerendered ? cachedUser : null);
  const isLoggedIn = !!user;
  const isSessionVerified = !!sessionUser;
  const isLoading = isPending && !user && (settledOnce || !prerendered);

  // Keep the cached user in step with what the server says, and never leave one
  // account's cached data around for the next.
  const lastUserId = useRef(cachedUser?.id ?? null);
  useEffect(() => {
    if (sessionUser) {
      if (lastUserId.current && lastUserId.current !== sessionUser.id) {
        void queryClient.resetQueries();
      }
      lastUserId.current = sessionUser.id;
      writeCachedUser(sessionUser);
    } else if (!isUnanswered) {
      if (lastUserId.current) queryClient.clear();
      lastUserId.current = null;
      clearCachedUser();
      setCachedUser(null);
    }
  }, [sessionUser, isUnanswered, queryClient]);

  // One-time cleanup of the legacy JWT token left over by the pre-Better-Auth client
  useEffect(() => {
    localStorage.removeItem(LEGACY_TOKEN_KEY);
  }, []);

  // Force password-change page if the flag is set
  useEffect(() => {
    if (
      sessionUser?.passwordChangeRequired &&
      window.location.pathname !== '/account/change-password'
    ) {
      window.location.href = '/account/change-password';
    }
  }, [sessionUser?.passwordChangeRequired]);

  // Accounts that skipped the signup form (SSO, created by an admin) must accept
  // the privacy policy once before using the app
  useEffect(() => {
    const path = window.location.pathname;
    if (
      sessionUser?.consentRequired &&
      !sessionUser.passwordChangeRequired &&
      path !== '/account/consent' &&
      !path.endsWith('/privacy-policy') &&
      !path.endsWith('/data-deletion')
    ) {
      window.location.href = '/account/consent';
    }
  }, [sessionUser?.consentRequired, sessionUser?.passwordChangeRequired]);

  const login = useCallback(
    async (username: string, password: string, from = '/') => {
      const result = await authClient.signIn.email({
        email: username,
        password,
      });
      if (result.error) {
        console.error('Login error:', result.error);
        return false;
      }
      const target = result.data?.user?.passwordChangeRequired
        ? '/account/change-password'
        : sanitizeRedirect(from);
      window.location.href = target;
      return true;
    },
    [],
  );

  const register = useCallback(
    async (
      email: string,
      password: string,
      name?: string,
      privacyPolicyConsent?: boolean,
      newsletterConsent?: boolean,
      redirectTo?: string,
    ) => {
      const now = new Date();
      const result = await authClient.signUp.email({
        email,
        password,
        name: name ?? email,
        privacyPolicyConsent: privacyPolicyConsent ?? false,
        privacyConsentTimestamp: privacyPolicyConsent ? now : undefined,
        newsletterConsent: newsletterConsent ?? false,
        newsletterConsentTimestamp: newsletterConsent ? now : undefined,
      } as never);
      if (result.error) {
        console.error('Registration error:', result.error);
        return false;
      }
      // Soft onboarding: land new users on the home page (a default apiary is
      // auto-created on the backend) rather than forcing the wizard.
      window.location.href = sanitizeRedirect(redirectTo ?? '/', '/');
      return true;
    },
    [],
  );

  const logout = useCallback(async () => {
    await authClient.signOut();
    queryClient.clear();
    clearCachedUser();
    localStorage.removeItem(APIARY_SELECTION);
    localStorage.removeItem(VIEW_ALL_APIARIES);
    localStorage.removeItem('hive-pal-query-cache');
    window.location.href = '/login';
  }, [queryClient]);

  const value = useMemo(
    () => ({
      user,
      isLoggedIn,
      isSessionVerified,
      isLoading,
      login,
      register,
      logout,
    }),
    [user, isLoggedIn, isSessionVerified, isLoading, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
