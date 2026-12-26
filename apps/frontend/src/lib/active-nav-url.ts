/**
 * The navigation entry the current page belongs to: the longest URL that is the
 * page itself or a parent of it. So `/hives/123` belongs to `/hives`, while
 * `/inspections/schedule` belongs to its own entry rather than `/inspections`.
 */
export function findActiveNavUrl(
  pathname: string,
  urls: string[],
): string | undefined {
  let active: string | undefined;
  for (const url of urls) {
    const matches =
      pathname === url || (url !== '/' && pathname.startsWith(`${url}/`));
    if (matches && url.length > (active?.length ?? 0)) active = url;
  }
  return active;
}
