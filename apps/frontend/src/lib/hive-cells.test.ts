import { describe, expect, it } from 'vitest';
import { HiveStatus } from 'shared-schemas';
import { cellKey, groupHivesByCell } from './hive-cells';

const hive = (
  id: string,
  position?: [number, number],
  status = HiveStatus.ACTIVE,
) => ({ id, status, positionRow: position?.[0], positionCol: position?.[1] });

const ids = (hives: { id: string }[] | undefined) => hives?.map(h => h.id);

describe('groupHivesByCell', () => {
  it('keeps every hive of a shared cell, in the same order each time', () => {
    const a = hive('a', [1, 2]);
    const b = hive('b', [1, 2]);

    expect(ids(groupHivesByCell([a, b]).cells.get(cellKey(1, 2)))).toEqual([
      'a',
      'b',
    ]);
    expect(ids(groupHivesByCell([b, a]).cells.get(cellKey(1, 2)))).toEqual([
      'a',
      'b',
    ]);
  });

  it('leaves out archived hives and keeps dead ones', () => {
    const { cells, unpositioned } = groupHivesByCell([
      hive('archived', [0, 0], HiveStatus.ARCHIVED),
      hive('dead', [0, 0], HiveStatus.DEAD),
      hive('archived-unplaced', undefined, HiveStatus.ARCHIVED),
      hive('unplaced'),
    ]);

    expect(ids(cells.get(cellKey(0, 0)))).toEqual(['dead']);
    expect(ids(unpositioned)).toEqual(['unplaced']);
  });
});
