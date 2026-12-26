/**
 * For lists that many components of one page read. Components that mount while
 * the page is still filling in share the response that just arrived instead of
 * each refetching it. Mutations invalidate these lists, which overrides this.
 */
export const SHARED_LIST_STALE_TIME = 5_000;
