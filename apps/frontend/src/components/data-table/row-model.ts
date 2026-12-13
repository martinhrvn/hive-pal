import type {
  AccessorValue,
  DataTableColumn,
  PaginationState,
  SortingState,
} from './types';

export const DEFAULT_PAGE_SIZE = 25;

export const canSortColumn = <T>(column: DataTableColumn<T>): boolean =>
  column.enableSorting ?? Boolean(column.accessorFn ?? column.sortingFn);

const canFilterColumn = <T>(column: DataTableColumn<T>): boolean =>
  column.enableGlobalFilter ?? Boolean(column.accessorFn);

const isEmpty = (value: AccessorValue): value is null | undefined | '' =>
  value === null || value === undefined || value === '';

const toComparable = (value: Exclude<AccessorValue, null | undefined>) => {
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'boolean') return Number(value);
  return value;
};

/** Ascending comparison of two non-empty accessor values. */
export const compareValues = (
  a: Exclude<AccessorValue, null | undefined>,
  b: Exclude<AccessorValue, null | undefined>,
): number => {
  const left = toComparable(a);
  const right = toComparable(b);
  if (typeof left === 'number' && typeof right === 'number') {
    return left - right;
  }
  return String(left).localeCompare(String(right), undefined, {
    numeric: true,
    sensitivity: 'base',
  });
};

/**
 * Sorts by the first entry of `sorting`. Empty values (null, undefined, '')
 * go last in both directions. The sort is stable, so rows that compare equal
 * keep their incoming order.
 */
export function sortRows<T>(
  rows: readonly T[],
  sorting: SortingState,
  columns: DataTableColumn<T>[],
): T[] {
  const sort = sorting[0];
  const column = sort && columns.find(candidate => candidate.id === sort.id);
  if (!sort || !column || !canSortColumn(column)) return [...rows];

  const direction = sort.desc ? -1 : 1;
  const { sortingFn, accessorFn } = column;
  if (sortingFn) {
    return [...rows].sort((a, b) => direction * sortingFn(a, b));
  }
  if (!accessorFn) return [...rows];

  return rows
    .map(row => ({ row, value: accessorFn(row) }))
    .sort((a, b) => {
      const aEmpty = isEmpty(a.value);
      const bEmpty = isEmpty(b.value);
      if (aEmpty || bEmpty) return Number(aEmpty) - Number(bEmpty);
      return (
        direction *
        compareValues(
          a.value as Exclude<AccessorValue, null | undefined>,
          b.value as Exclude<AccessorValue, null | undefined>,
        )
      );
    })
    .map(entry => entry.row);
}

/** Lower-cases and strips diacritics so "vcely" finds "Včely". */
const normalise = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

/**
 * Keeps rows where any filterable column's text contains the search term.
 * Only string and number accessor values are searched.
 */
export function filterRows<T>(
  rows: readonly T[],
  globalFilter: string,
  columns: DataTableColumn<T>[],
): T[] {
  const needle = normalise(globalFilter.trim());
  if (needle === '') return [...rows];

  const accessors = columns
    .filter(canFilterColumn)
    .map(column => column.accessorFn)
    .filter(accessorFn => accessorFn !== undefined);

  return rows.filter(row =>
    accessors.some(accessorFn => {
      const value = accessorFn(row);
      return (
        (typeof value === 'string' || typeof value === 'number') &&
        normalise(String(value)).includes(needle)
      );
    }),
  );
}

export const pageCount = (rowCount: number, pageSize: number): number =>
  Math.max(1, Math.ceil(rowCount / pageSize));

export function paginateRows<T>(
  rows: readonly T[],
  { pageIndex, pageSize }: PaginationState,
): T[] {
  const start = pageIndex * pageSize;
  return rows.slice(start, start + pageSize);
}

/** The state after a header click: first direction → the other → unsorted. */
export function nextSorting<T>(
  sorting: SortingState,
  column: DataTableColumn<T>,
): SortingState {
  const firstDesc = column.sortDescFirst ?? false;
  const current = sorting[0]?.id === column.id ? sorting[0] : undefined;
  if (!current) return [{ id: column.id, desc: firstDesc }];
  if (current.desc === firstDesc) return [{ id: column.id, desc: !firstDesc }];
  return [];
}
