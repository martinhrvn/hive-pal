import { describe, expect, it } from 'vitest';
import { groupHivesByApiary } from './hive-groups';

const apiaries = [
  { id: 'z', name: 'Zahrada', role: 'OWNER' as const },
  { id: 'l', name: 'Les', role: 'VIEWER' as const },
  { id: 'h', name: 'Home', role: 'OWNER' as const },
  { id: 'a', name: 'Alm', role: 'EDITOR' as const },
  { id: 'e', name: 'Empty', role: 'OWNER' as const },
];
const hives = [
  { id: 'h10', name: 'Hive 10', apiaryId: 'h' },
  { id: 'h2', name: 'Hive 2', apiaryId: 'h' },
  { id: 'z1', name: 'Z1', apiaryId: 'z' },
  { id: 'a1', name: 'A1', apiaryId: 'a' },
  { id: 'l1', name: 'L1', apiaryId: 'l' },
];
const names = (options: { editableOnly?: boolean; excludeHiveId?: string }) =>
  groupHivesByApiary({ hives, apiaries, activeApiaryId: 'h', ...options }).map(
    group => [group.apiary.name, ...group.hives.map(hive => hive.name)],
  );

describe('groupHivesByApiary', () => {
  it('puts the active apiary first and sorts names naturally', () => {
    expect(names({})).toEqual([
      ['Home', 'Hive 2', 'Hive 10'],
      ['Alm', 'A1'],
      ['Les', 'L1'],
      ['Zahrada', 'Z1'],
    ]);
  });

  it('leaves out view-only apiaries, and apiaries left without a hive', () => {
    expect(names({ editableOnly: true, excludeHiveId: 'z1' })).toEqual([
      ['Home', 'Hive 2', 'Hive 10'],
      ['Alm', 'A1'],
    ]);
  });
});
