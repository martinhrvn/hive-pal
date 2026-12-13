import { useCallback, useMemo, useState } from 'react';
import {
  DEFAULT_PAGE_SIZE,
  canSortColumn,
  filterRows,
  nextSorting,
  pageCount,
  paginateRows,
  sortRows,
} from './row-model';
import type {
  ColumnVisibilityState,
  DataTableInstance,
  PaginationState,
  SortingState,
  UseDataTableOptions,
} from './types';

const STORAGE_PREFIX = 'hive_pal_table_columns:';
const NO_ROWS: readonly never[] = [];

const readStoredVisibility = (key: string | null): ColumnVisibilityState => {
  if (!key) return {};
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as ColumnVisibilityState) : {};
  } catch {
    return {};
  }
};

const writeStoredVisibility = (
  key: string | null,
  value: ColumnVisibilityState | null,
) => {
  if (!key) return;
  try {
    if (typeof localStorage === 'undefined') return;
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable: keep the in-memory value */
  }
};

/**
 * The shared table engine: takes `data`, `columns` and the `features` to turn
 * on, and returns a table instance for `<DataTable table={table} />`.
 *
 * State the caller does not pass in `state` is kept here with `useState`. Pass
 * `state` + `on…Change` (and the `manual…` flags) when the server sorts, filters
 * or paginates. Column visibility is persisted to localStorage under the id
 * given in `features.columnVisibility`; only the user's overrides are stored,
 * so removed columns are ignored and new ones appear at their default.
 */
export function useDataTable<T>({
  data,
  columns,
  getRowId,
  features,
  initialState,
  state,
  onSortingChange,
  onGlobalFilterChange,
  onPaginationChange,
  manualSorting = false,
  manualFiltering = false,
  manualPagination = false,
  rowCount,
}: UseDataTableOptions<T>): DataTableInstance<T> {
  const rows = data ?? NO_ROWS;
  const sortingEnabled = features?.sorting ?? false;
  const filteringEnabled = features?.filtering ?? false;
  const paginationFeature = features?.pagination ?? false;
  const paginationEnabled = paginationFeature !== false;
  const defaultPageSize =
    (typeof paginationFeature === 'object' && paginationFeature.pageSize) ||
    DEFAULT_PAGE_SIZE;
  const visibilityId = features?.columnVisibility ?? null;
  const storageKey = visibilityId ? `${STORAGE_PREFIX}${visibilityId}` : null;

  const [internalSorting, setInternalSorting] = useState<SortingState>(
    initialState?.sorting ?? [],
  );
  const [internalFilter, setInternalFilter] = useState(
    initialState?.globalFilter ?? '',
  );
  const [internalPagination, setInternalPagination] = useState<PaginationState>(
    { pageIndex: 0, pageSize: defaultPageSize },
  );
  const [storedVisibility, setStoredVisibility] =
    useState<ColumnVisibilityState>(() => readStoredVisibility(storageKey));

  const sorting = state?.sorting ?? internalSorting;
  const globalFilter = state?.globalFilter ?? internalFilter;
  const requestedPagination = state?.pagination ?? internalPagination;

  const setPagination = useCallback(
    (next: PaginationState) => {
      setInternalPagination(next);
      onPaginationChange?.(next);
    },
    [onPaginationChange],
  );

  const setPageIndex = useCallback(
    (pageIndex: number) =>
      setPagination({ pageIndex, pageSize: requestedPagination.pageSize }),
    [setPagination, requestedPagination.pageSize],
  );

  // A new sort or search starts again from the first page. With
  // `manualPagination` the caller owns the page and resets it in its own
  // change handler, so one user action stays one state update (two URL
  // updates in the same tick would overwrite each other).
  const resetPage = useCallback(() => {
    if (
      paginationEnabled &&
      !manualPagination &&
      requestedPagination.pageIndex !== 0
    ) {
      setPageIndex(0);
    }
  }, [
    paginationEnabled,
    manualPagination,
    requestedPagination.pageIndex,
    setPageIndex,
  ]);

  const setSorting = useCallback(
    (next: SortingState) => {
      setInternalSorting(next);
      onSortingChange?.(next);
      resetPage();
    },
    [onSortingChange, resetPage],
  );

  const setGlobalFilter = useCallback(
    (next: string) => {
      setInternalFilter(next);
      onGlobalFilterChange?.(next);
      resetPage();
    },
    [onGlobalFilterChange, resetPage],
  );

  const columnVisibility = useMemo<ColumnVisibilityState>(() => {
    const result: ColumnVisibilityState = {};
    for (const column of columns) {
      result[column.id] =
        column.enableHiding === false
          ? true
          : (storedVisibility[column.id] ?? !column.meta?.defaultHidden);
    }
    return result;
  }, [columns, storedVisibility]);

  const visibleColumns = useMemo(
    () => columns.filter(column => columnVisibility[column.id]),
    [columns, columnVisibility],
  );
  const hideableColumns = useMemo(
    () => columns.filter(column => column.enableHiding !== false),
    [columns],
  );

  const setColumnVisible = useCallback(
    (columnId: string, visible: boolean) => {
      const next = { ...storedVisibility, [columnId]: visible };
      setStoredVisibility(next);
      writeStoredVisibility(storageKey, next);
    },
    [storedVisibility, storageKey],
  );

  const resetColumnVisibility = useCallback(() => {
    setStoredVisibility({});
    writeStoredVisibility(storageKey, null);
  }, [storageKey]);

  const filteredRows = useMemo(
    () =>
      filteringEnabled && !manualFiltering
        ? filterRows(rows, globalFilter, columns)
        : rows,
    [rows, globalFilter, columns, filteringEnabled, manualFiltering],
  );

  const sortedRows = useMemo(
    () =>
      sortingEnabled && !manualSorting
        ? sortRows(filteredRows, sorting, columns)
        : filteredRows,
    [filteredRows, sorting, columns, sortingEnabled, manualSorting],
  );

  const filteredRowCount = manualPagination
    ? (rowCount ?? rows.length)
    : sortedRows.length;
  const pages = pageCount(filteredRowCount, requestedPagination.pageSize);
  // Clamp instead of resetting state, so a shrinking list never shows an
  // empty page.
  const pageIndex = Math.min(requestedPagination.pageIndex, pages - 1);
  const pageSize = requestedPagination.pageSize;

  const pageRows = useMemo(
    () =>
      paginationEnabled && !manualPagination
        ? paginateRows(sortedRows, { pageIndex, pageSize })
        : [...sortedRows],
    [sortedRows, paginationEnabled, manualPagination, pageIndex, pageSize],
  );

  return useMemo<DataTableInstance<T>>(() => {
    const tableState = {
      sorting,
      globalFilter,
      pagination: { pageIndex, pageSize },
      columnVisibility,
    };
    return {
      features: {
        sorting: sortingEnabled,
        filtering: filteringEnabled,
        pagination: paginationEnabled,
        columnVisibility: visibilityId !== null,
      },
      getState: () => tableState,
      getAllColumns: () => columns,
      getVisibleColumns: () => visibleColumns,
      getHideableColumns: () => hideableColumns,
      getRows: () => pageRows,
      getRowId,
      getTotalRowCount: () => rows.length,
      getRowCount: () => filteredRowCount,
      getPageCount: () => pages,
      getColumnCanSort: column => sortingEnabled && canSortColumn(column),
      getColumnSorted: columnId => {
        const sort = sorting[0];
        if (sort?.id !== columnId) return false;
        return sort.desc ? 'desc' : 'asc';
      },
      toggleSorting: columnId => {
        const column = columns.find(candidate => candidate.id === columnId);
        if (column) setSorting(nextSorting(sorting, column));
      },
      setSorting,
      setGlobalFilter,
      setPageIndex,
      isColumnVisible: columnId => Boolean(columnVisibility[columnId]),
      setColumnVisible,
      resetColumnVisibility,
      isColumnVisibilityCustomised: () =>
        hideableColumns.some(
          column => storedVisibility[column.id] !== undefined,
        ),
    };
  }, [
    sorting,
    globalFilter,
    pageIndex,
    pageSize,
    columnVisibility,
    sortingEnabled,
    filteringEnabled,
    paginationEnabled,
    visibilityId,
    columns,
    visibleColumns,
    hideableColumns,
    pageRows,
    getRowId,
    rows.length,
    filteredRowCount,
    pages,
    setSorting,
    setGlobalFilter,
    setPageIndex,
    setColumnVisible,
    resetColumnVisibility,
    storedVisibility,
  ]);
}
