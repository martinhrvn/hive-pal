import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const notify = vi.hoisted(() => vi.fn());
vi.mock('@/lib/auth-client', () => ({
  authClient: { $store: { notify } },
  useSession: vi.fn(),
}));

const failWith = (status: number) => (config: InternalAxiosRequestConfig) =>
  Promise.reject(
    new AxiosError('failed', undefined, config, undefined, {
      status,
      statusText: '',
      headers: {},
      data: null,
      config,
    }),
  );

describe('apiClient on 401', () => {
  beforeEach(() => {
    notify.mockClear();
    vi.resetModules();
  });

  it('re-checks the session once for a burst of failed reads', async () => {
    const { apiClient } = await import('./client');
    const adapter = failWith(401);
    await Promise.allSettled([
      apiClient.get('/api/hives', { adapter }),
      apiClient.get('/api/todos', { adapter }),
    ]);
    expect(notify).toHaveBeenCalledExactlyOnceWith('$sessionSignal');
  });

  it('leaves the page alone when a save fails', async () => {
    const { apiClient } = await import('./client');
    await expect(
      apiClient.post('/api/inspections', {}, { adapter: failWith(401) }),
    ).rejects.toThrow();
    expect(notify).not.toHaveBeenCalled();
  });

  it('ignores other errors', async () => {
    const { apiClient } = await import('./client');
    await expect(
      apiClient.get('/api/hives', { adapter: failWith(403) }),
    ).rejects.toThrow();
    expect(notify).not.toHaveBeenCalled();
  });
});
