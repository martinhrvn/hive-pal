import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router';
import { IsRestoringProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProtectedRoute } from './protected-route';

const mocks = vi.hoisted(() => ({ isLoggedIn: true }));
vi.mock('@/context/auth-context', () => ({
  useAuth: () => ({ isLoggedIn: mocks.isLoggedIn, isLoading: false }),
}));
vi.mock('@/hooks/use-apiary', () => ({ useApiarySelectionSync: () => {} }));
vi.mock('@/hooks/use-release-notes-notification.tsx', () => ({
  useReleaseNotesNotification: () => {},
}));
vi.mock('@/pages/landing-page.tsx', () => ({ LandingPage: () => 'landing' }));

describe('ProtectedRoute', () => {
  let container: HTMLElement;
  let root: Root;

  const render = (isRestoring: boolean) =>
    act(() =>
      root.render(
        <IsRestoringProvider value={isRestoring}>
          <MemoryRouter>
            <ProtectedRoute>page</ProtectedRoute>
          </MemoryRouter>
        </IsRestoringProvider>,
      ),
    );

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    mocks.isLoggedIn = true;
    container = document.createElement('div');
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    vi.unstubAllGlobals();
  });

  it('holds the page back until the persisted cache is restored', () => {
    render(true);
    expect(container.textContent).toBe('');
    render(false);
    expect(container.textContent).toBe('page');
  });

  it('does not make logged-out visitors wait for the cache', () => {
    mocks.isLoggedIn = false;
    render(true);
    expect(container.textContent).toBe('landing');
  });
});
