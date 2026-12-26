const PAGE_LOADED_AT = Date.now();
const SHARE_FOR_MS = 5_000;

/**
 * For lists that many components of one page read. Components that mount while
 * the page is still filling in share the response that just arrived instead of
 * each refetching it. Mutations invalidate these lists, which overrides this.
 *
 * Data from before this page load comes from the persisted cache and is always
 * stale: that cache is written with a delay, so a refresh right after a change
 * restores the list as it was before the change.
 */
export const sharedListStaleTime = (query: {
  state: { dataUpdatedAt: number };
}) => (query.state.dataUpdatedAt < PAGE_LOADED_AT ? 0 : SHARE_FOR_MS);
