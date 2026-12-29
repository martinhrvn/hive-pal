import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

/**
 * This year, or null while a prerendered page hydrates: the build may have run
 * last year, so the static HTML must not depend on it.
 */
export const useCurrentYear = (): number | null =>
  useSyncExternalStore(
    subscribe,
    () => new Date().getFullYear(),
    () => null,
  );
