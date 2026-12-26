import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const PAGE_LOAD = new Date('2026-06-01T12:00:00Z').getTime();
const SECOND = 1_000;

describe('sharedListStaleTime', () => {
  let client: QueryClient;
  let sharedListStaleTime: typeof import('./stale-time').sharedListStaleTime;

  beforeEach(async () => {
    vi.useFakeTimers({ now: PAGE_LOAD });
    vi.resetModules();
    ({ sharedListStaleTime } = await import('./stale-time'));
    client = new QueryClient();
  });

  afterEach(() => {
    client.clear();
    vi.useRealTimers();
  });

  /** Whether a component that starts reading the cached list requests it. */
  const refetchesOnMount = (updatedAt: number) => {
    const queryKey = ['list'];
    client.setQueryData(queryKey, ['cached'], { updatedAt });
    const queryFn = vi.fn().mockResolvedValue(['fresh']);
    new QueryObserver(client, {
      queryKey,
      queryFn,
      staleTime: sharedListStaleTime,
    }).subscribe(() => {})();
    return queryFn.mock.calls.length > 0;
  };

  it('refetches a list restored from just before the page load', () => {
    expect(refetchesOnMount(PAGE_LOAD - SECOND)).toBe(true);
  });

  it('shares a response that just arrived on this page', () => {
    vi.setSystemTime(PAGE_LOAD + 2 * SECOND);
    expect(refetchesOnMount(PAGE_LOAD + SECOND)).toBe(false);
  });

  it('refetches a response from earlier on this page', () => {
    vi.setSystemTime(PAGE_LOAD + 10 * SECOND);
    expect(refetchesOnMount(PAGE_LOAD + SECOND)).toBe(true);
  });
});
