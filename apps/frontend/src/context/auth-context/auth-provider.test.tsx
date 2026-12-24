import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readCachedUser, writeCachedUser } from '@/lib/session-cache';
import { AuthProvider } from './auth-provider';
import { useAuth } from './use-auth';

const mocks = vi.hoisted(() => ({
  session: {} as { data: unknown; isPending: boolean; error: unknown },
}));
vi.mock('@/lib/auth-client', () => ({
  authClient: {},
  useSession: () => mocks.session,
}));

const alice = { id: 'alice', email: 'alice@example.com' };
const bob = { id: 'bob', email: 'bob@example.com' };
const pending = { data: null, isPending: true, error: null };
const signedOut = { data: null, isPending: false, error: null };
const signedIn = (user: object) => ({
  data: { user },
  isPending: false,
  error: null,
});

describe('AuthProvider', () => {
  let root: Root;
  let queryClient: QueryClient;
  let auth: ReturnType<typeof useAuth>;

  function Probe() {
    const value = useAuth();
    auth = value;
    return null;
  }

  const render = (session: typeof mocks.session) => {
    mocks.session = session;
    act(() =>
      root.render(
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <Probe />
          </AuthProvider>
        </QueryClientProvider>,
      ),
    );
  };

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    localStorage.clear();
    queryClient = new QueryClient();
    queryClient.setQueryData(['hives'], ['cached hive']);
    root = createRoot(document.createElement('div'));
  });

  afterEach(() => {
    act(() => root.unmount());
    vi.unstubAllGlobals();
  });

  it('waits for the check when no user is cached', () => {
    render(pending);
    expect(auth).toMatchObject({ isLoggedIn: false, isLoading: true });
  });

  it('carries on as the cached user while the check is in flight', () => {
    writeCachedUser(alice);
    render(pending);
    expect(auth).toMatchObject({
      isLoggedIn: true,
      isSessionVerified: false,
      isLoading: false,
      user: alice,
    });

    render(signedIn(alice));
    expect(auth.isSessionVerified).toBe(true);
    expect(queryClient.getQueryData(['hives'])).toEqual(['cached hive']);
  });

  it('keeps the cached user when the server cannot be reached', () => {
    writeCachedUser(alice);
    render({ data: null, isPending: false, error: new TypeError('offline') });
    expect(auth.isLoggedIn).toBe(true);
    expect(readCachedUser()).not.toBeNull();
  });

  it('signs out and drops cached data once the session is gone', () => {
    writeCachedUser(alice);
    render(pending);
    render(signedOut);
    expect(auth).toMatchObject({ isLoggedIn: false, isLoading: false });
    expect(readCachedUser()).toBeNull();
    expect(queryClient.getQueryData(['hives'])).toBeUndefined();

    // A later re-check must not bring the old user back.
    render(pending);
    expect(auth.isLoggedIn).toBe(false);
  });

  it('drops cached data when another user turns out to be signed in', () => {
    writeCachedUser(alice);
    render(pending);
    render(signedIn(bob));
    expect(auth.user).toEqual(bob);
    expect(queryClient.getQueryData(['hives'])).toBeUndefined();
    expect(readCachedUser()?.id).toBe('bob');
  });
});
