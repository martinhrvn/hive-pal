import { describe, expect, it } from 'vitest';
import { filterHiveGroups, groupHivesByApiary } from './hive-groups';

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

describe('hasLayout', () => {
  it('needs a hive with both coordinates, zero included', () => {
    const groups = groupHivesByApiary({
      hives: [
        { id: 'h', name: 'H', apiaryId: 'h', positionRow: 0, positionCol: 0 },
        { id: 'a', name: 'A', apiaryId: 'a', positionRow: 1 },
      ],
      apiaries,
      activeApiaryId: 'h',
    });
    expect(groups.map(group => group.hasLayout)).toEqual([true, false]);
  });
});

describe('filterHiveGroups', () => {
  const groups = groupHivesByApiary({
    hives: [...hives, { id: 'u', name: 'Úľ 1', apiaryId: 'z' }],
    apiaries,
    activeApiaryId: 'h',
  });
  const search = (term: string) =>
    filterHiveGroups(groups, term).map(group => [
      group.apiary.name,
      ...group.hives.map(hive => hive.name),
    ]);

  it('matches hive names, ignoring case and diacritics', () => {
    expect(search(' HIVE 1')).toEqual([['Home', 'Hive 10']]);
    expect(search('ul')).toEqual([['Zahrada', 'Úľ 1']]);
  });

  it('keeps every hive of an apiary whose name matches', () => {
    expect(search('zahr')).toEqual([['Zahrada', 'Úľ 1', 'Z1']]);
  });

  it('keeps everything for a blank search and nothing without a match', () => {
    expect(filterHiveGroups(groups, '  ')).toEqual(groups);
    expect(search('xyz')).toEqual([]);
  });
});
