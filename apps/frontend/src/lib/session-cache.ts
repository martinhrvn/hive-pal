import type { AuthUser } from '@/context/auth-context/auth-context';

const SESSION_USER_KEY = 'hive-pal-session-user';
// Matches the backend session lifetime (`session.expiresIn` in better-auth.ts):
// past this age the session has expired, so there is nothing to be hopeful about.
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

interface CachedSession {
  user: AuthUser;
  savedAt: number;
}

/**
 * The user confirmed by the last session check on this device. It is only a
 * rendering hint that lets the app paint cached data while the real check is in
 * flight; the backend still authorizes every request.
 */
export function readCachedUser(now = Date.now()): AuthUser | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(SESSION_USER_KEY);
    if (!raw) return null;
    const cached = JSON.parse(raw) as Partial<CachedSession> | null;
    if (!cached?.user?.id || typeof cached.savedAt !== 'number') return null;
    return now - cached.savedAt < MAX_AGE_MS ? cached.user : null;
  } catch {
    return null;
  }
}

export function writeCachedUser(user: AuthUser, now = Date.now()): void {
  // These accounts are sent to a mandatory page before they may use the app, so
  // never render the app for them ahead of the session check.
  if (user.passwordChangeRequired || user.consentRequired) {
    clearCachedUser();
    return;
  }
  const { id, email, name, role } = user;
  try {
    localStorage.setItem(
      SESSION_USER_KEY,
      JSON.stringify({ user: { id, email, name, role }, savedAt: now }),
    );
  } catch {
    // Storage full or unavailable: the next load just waits for the check.
  }
}

export function clearCachedUser(): void {
  try {
    localStorage.removeItem(SESSION_USER_KEY);
  } catch {
    // Storage unavailable, so nothing was cached either.
  }
}
