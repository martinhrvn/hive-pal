import type { AdminMediaItem, AdminMediaSort } from 'shared-schemas';

const sortValue = (
  item: AdminMediaItem,
  sort: AdminMediaSort,
): string | number | null => {
  if (sort === 'createdAt') return new Date(item.createdAt).getTime();
  return item[sort] ?? null;
};

/**
 * Sorts the merged media list in memory (the items come from four tables, so
 * the database cannot order them together). Missing values go last in both
 * directions, and ties fall back to newest first.
 */
export function sortMediaItems(
  items: AdminMediaItem[],
  sort: AdminMediaSort,
  order: 'asc' | 'desc',
): AdminMediaItem[] {
  const direction = order === 'asc' ? 1 : -1;
  return [...items].sort((a, b) => {
    const left = sortValue(a, sort);
    const right = sortValue(b, sort);
    if (left === null || right === null) {
      if (left !== right) return left === null ? 1 : -1;
    } else if (left !== right) {
      const compared =
        typeof left === 'number' && typeof right === 'number'
          ? left - right
          : String(left).localeCompare(String(right), undefined, {
              sensitivity: 'base',
            });
      if (compared !== 0) return direction * compared;
    }
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}
