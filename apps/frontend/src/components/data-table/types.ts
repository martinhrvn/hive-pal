import type { ReactNode } from 'react';

/**
 * Types for the shared table system. Names and state shapes follow TanStack
 * Table (`accessorFn`, `enableSorting`, `SortingState`, `manualSorting`, …) so
 * the engine can be swapped for it later without touching the pages.
 */

/** A value a column exposes for sorting, filtering and default rendering. */
export type AccessorValue = string | number | boolean | Date | null | undefined;

export type SortDirection = 'asc' | 'desc';

export interface ColumnSort {
  id: string;
  desc: boolean;
}

/** At most one entry today; an array to match TanStack's shape. */
export type SortingState = ColumnSort[];

export interface PaginationState {
  /** Zero-based. */
  pageIndex: number;
  pageSize: number;
}

/** Map of column id → whether it is currently visible. */
export type ColumnVisibilityState = Record<string, boolean>;

export interface DataTableState {
  sorting: SortingState;
  globalFilter: string;
  pagination: PaginationState;
  columnVisibility: ColumnVisibilityState;
}

export interface DataTableHeaderContext<T> {
  column: DataTableColumn<T>;
  /** Current sort direction of this column, or `false` when unsorted. */
  sorted: SortDirection | false;
  toggleSorting: () => void;
}

export interface DataTableCellContext<T> {
  row: T;
  /** Result of the column's `accessorFn`, when it has one. */
  value: AccessorValue;
}

export interface DataTableColumnMeta {
  /** Label in the column-visibility menu when `header` is not a string. */
  menuLabel?: string;
  headerClassName?: string;
  cellClassName?: string;
  /** Right-aligns header and cells; use for numeric columns. */
  align?: 'right';
  /** Hidden until the user enables it (only meaningful when hideable). */
  defaultHidden?: boolean;
}

export interface DataTableColumn<T> {
  /** Stable id: React key, sort id and localStorage visibility key. */
  id: string;
  /**
   * Header content. A plain node gets the standard (sortable) header; pass a
   * function to render the header yourself.
   */
  header: ReactNode | ((context: DataTableHeaderContext<T>) => ReactNode);
  /**
   * The column's value for a row. Used for sorting, for the search filter and
   * as the default cell content, so return what the user sees (a hive name,
   * not its id). Return a `Date` or number for dates so they sort correctly.
   */
  accessorFn?: (row: T) => AccessorValue;
  /** Cell content. Defaults to the accessor value. */
  cell?: (context: DataTableCellContext<T>) => ReactNode;
  /** Defaults to `true` when the column has an `accessorFn` or `sortingFn`. */
  enableSorting?: boolean;
  /** Defaults to `true` when the column has an `accessorFn`. */
  enableGlobalFilter?: boolean;
  /** Whether the user may hide this column. Defaults to `true`. */
  enableHiding?: boolean;
  /** Ascending comparator replacing the default accessor comparison. */
  sortingFn?: (a: T, b: T) => number;
  /** First click sorts descending (useful for scores and counts). */
  sortDescFirst?: boolean;
  meta?: DataTableColumnMeta;
}

export interface DataTableFeatures {
  /** Clickable headers cycling ascending → descending → unsorted. */
  sorting?: boolean;
  /** A search input filtering rows by their column values. */
  filtering?: boolean;
  /** Pager under the table. `true` uses the default page size. */
  pagination?: boolean | { pageSize?: number };
  /**
   * User-toggleable columns. The value is the table id the choice is persisted
   * under in localStorage; it must be unique and stable.
   */
  columnVisibility?: string;
}

export interface UseDataTableOptions<T> {
  data: readonly T[] | undefined;
  /** Pass a stable (memoised) array. */
  columns: DataTableColumn<T>[];
  getRowId: (row: T, index: number) => string;
  features?: DataTableFeatures;
  /** Starting values for state the table manages itself. */
  initialState?: Partial<Pick<DataTableState, 'sorting' | 'globalFilter'>>;
  /**
   * Controlled state. A slice given here is owned by the caller: pair it with
   * the matching `on…Change` handler (e.g. to keep it in the URL and feed it to
   * React Query).
   */
  state?: Partial<Omit<DataTableState, 'columnVisibility'>>;
  onSortingChange?: (sorting: SortingState) => void;
  onGlobalFilterChange?: (globalFilter: string) => void;
  onPaginationChange?: (pagination: PaginationState) => void;
  /** `data` is already sorted by the server; the table only shows the state. */
  manualSorting?: boolean;
  /** `data` is already filtered by the server. */
  manualFiltering?: boolean;
  /**
   * `data` is one page from the server; requires `rowCount`. The caller also
   * returns to the first page itself when the sort or search changes.
   */
  manualPagination?: boolean;
  /** Total rows across all pages, for `manualPagination`. */
  rowCount?: number;
}

export interface DataTableInstance<T> {
  features: Required<Pick<DataTableFeatures, 'sorting' | 'filtering'>> & {
    pagination: boolean;
    columnVisibility: boolean;
  };
  getState: () => DataTableState;
  getAllColumns: () => DataTableColumn<T>[];
  getVisibleColumns: () => DataTableColumn<T>[];
  getHideableColumns: () => DataTableColumn<T>[];
  /** Rows to render: filtered, sorted and cut to the current page. */
  getRows: () => T[];
  getRowId: (row: T, index: number) => string;
  /** Rows before any filtering (the size of `data`). */
  getTotalRowCount: () => number;
  /** Rows after filtering, across all pages. */
  getRowCount: () => number;
  getPageCount: () => number;
  getColumnCanSort: (column: DataTableColumn<T>) => boolean;
  getColumnSorted: (columnId: string) => SortDirection | false;
  toggleSorting: (columnId: string) => void;
  setSorting: (sorting: SortingState) => void;
  setGlobalFilter: (globalFilter: string) => void;
  setPageIndex: (pageIndex: number) => void;
  isColumnVisible: (columnId: string) => boolean;
  setColumnVisible: (columnId: string, visible: boolean) => void;
  resetColumnVisibility: () => void;
  /** True when the user has changed visibility away from the defaults. */
  isColumnVisibilityCustomised: () => boolean;
}

/** The label a column contributes to the visibility menu. */
export const columnMenuLabel = <T>(column: DataTableColumn<T>): string =>
  column.meta?.menuLabel ??
  (typeof column.header === 'string' ? column.header : column.id);
