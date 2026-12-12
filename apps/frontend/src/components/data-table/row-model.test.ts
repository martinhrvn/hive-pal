import { describe, expect, it } from 'vitest';
import {
  filterRows,
  nextSorting,
  pageCount,
  paginateRows,
  sortRows,
} from './row-model';
import type { DataTableColumn } from './types';

interface Hive {
  name: string;
  frames: number | null;
  installed: Date | null;
  notes?: string;
}

const hives: Hive[] = [
  { name: 'Hive 10', frames: 8, installed: new Date('2024-05-01') },
  { name: 'hive 2', frames: null, installed: null, notes: 'Včely pokojné' },
  { name: 'Hive 1', frames: 12, installed: new Date('2023-04-01') },
];

const columns: DataTableColumn<Hive>[] = [
  { id: 'name', header: 'Name', accessorFn: hive => hive.name },
  {
    id: 'frames',
    header: 'Frames',
    accessorFn: hive => hive.frames,
    enableGlobalFilter: false,
  },
  { id: 'installed', header: 'Installed', accessorFn: hive => hive.installed },
  { id: 'notes', header: 'Notes', accessorFn: hive => hive.notes },
  { id: 'actions', header: 'Actions' },
];

const names = (rows: Hive[]) => rows.map(hive => hive.name);

describe('sortRows', () => {
  it('sorts text naturally and ignores case', () => {
    const sorted = sortRows(hives, [{ id: 'name', desc: false }], columns);
    expect(names(sorted)).toEqual(['Hive 1', 'hive 2', 'Hive 10']);
  });

  it('sorts numbers and dates descending', () => {
    expect(
      names(sortRows(hives, [{ id: 'frames', desc: true }], columns))[0],
    ).toBe('Hive 1');
    expect(
      names(sortRows(hives, [{ id: 'installed', desc: true }], columns))[0],
    ).toBe('Hive 10');
  });

  it('keeps empty values last in both directions', () => {
    for (const desc of [false, true]) {
      const sorted = sortRows(hives, [{ id: 'frames', desc }], columns);
      expect(names(sorted).at(-1)).toBe('hive 2');
    }
  });

  it('returns the incoming order when unsorted or not sortable', () => {
    expect(names(sortRows(hives, [], columns))).toEqual(names(hives));
    expect(
      names(sortRows(hives, [{ id: 'actions', desc: false }], columns)),
    ).toEqual(names(hives));
  });

  it('uses a column sortingFn when given', () => {
    const byLength: DataTableColumn<Hive>[] = [
      {
        id: 'name',
        header: 'Name',
        sortingFn: (a, b) => a.name.length - b.name.length,
      },
    ];
    const sorted = sortRows(hives, [{ id: 'name', desc: true }], byLength);
    expect(names(sorted)[0]).toBe('Hive 10');
  });
});

describe('filterRows', () => {
  it('matches any filterable column, ignoring case and diacritics', () => {
    expect(names(filterRows(hives, 'HIVE 1', columns))).toEqual([
      'Hive 10',
      'Hive 1',
    ]);
    expect(names(filterRows(hives, 'vcely', columns))).toEqual(['hive 2']);
  });

  it('skips columns that opt out and returns everything for a blank term', () => {
    expect(filterRows(hives, '12', columns)).toEqual([]);
    expect(filterRows(hives, '  ', columns)).toHaveLength(3);
  });
});

describe('pagination', () => {
  it('slices a page and counts pages', () => {
    expect(names(paginateRows(hives, { pageIndex: 1, pageSize: 2 }))).toEqual([
      'Hive 1',
    ]);
    expect(pageCount(3, 2)).toBe(2);
    expect(pageCount(0, 25)).toBe(1);
  });
});

describe('nextSorting', () => {
  it('cycles ascending, descending, unsorted', () => {
    const column = columns[0];
    const first = nextSorting([], column);
    expect(first).toEqual([{ id: 'name', desc: false }]);
    const second = nextSorting(first, column);
    expect(second).toEqual([{ id: 'name', desc: true }]);
    expect(nextSorting(second, column)).toEqual([]);
  });

  it('starts descending for sortDescFirst and replaces another column', () => {
    const frames = { ...columns[1], sortDescFirst: true };
    expect(nextSorting([{ id: 'name', desc: false }], frames)).toEqual([
      { id: 'frames', desc: true },
    ]);
  });
});
