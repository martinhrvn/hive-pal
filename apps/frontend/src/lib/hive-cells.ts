import type { HiveWithBoxesResponse } from 'shared-schemas';

export type PlaceableHive = Pick<
  HiveWithBoxesResponse,
  'id' | 'status' | 'positionRow' | 'positionCol'
>;

export type HiveCells<T extends PlaceableHive> = Map<string, T[]>;

export const cellKey = (row: number, col: number) => `${row}-${col}`;

/**
 * Hives by their cell on the apiary layout. A cell normally holds one hive, but
 * nothing in the data guarantees it, so callers get all of them and must not
 * drop any. Archived hives are left out; every other status, dead hives
 * included, can stand on the grid.
 */
export const groupHivesByCell = <T extends PlaceableHive>(
  hives: readonly T[],
) => {
  const cells: HiveCells<T> = new Map();
  const unpositioned: T[] = [];

  for (const hive of hives) {
    if (hive.status === 'ARCHIVED') continue;
    if (hive.positionRow == null || hive.positionCol == null) {
      unpositioned.push(hive);
      continue;
    }
    const key = cellKey(hive.positionRow, hive.positionCol);
    const cell = cells.get(key);
    if (cell) cell.push(hive);
    else cells.set(key, [hive]);
  }

  // The API returns hives in no fixed order; keep a shared cell stable.
  for (const cell of cells.values()) {
    if (cell.length > 1) cell.sort((a, b) => (a.id < b.id ? -1 : 1));
  }

  return { cells, unpositioned };
};
