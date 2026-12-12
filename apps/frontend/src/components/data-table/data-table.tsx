import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ListPagination } from '@/components/common/list-pagination';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { ColumnVisibilityMenu } from './column-visibility-menu';
import { DataTableColumnHeader } from './data-table-column-header';
import { DataTableSearch } from './data-table-search';
import type { DataTableColumn, DataTableInstance } from './types';

const SKELETON_ROWS = ['a', 'b', 'c', 'd', 'e'];

interface DataTableProps<T> {
  /** The instance returned by `useDataTable`. */
  readonly table: DataTableInstance<T>;
  /** Extra toolbar controls (status selects, …), placed after the search. */
  readonly toolbar?: ReactNode;
  readonly caption?: ReactNode;
  /** Shown instead of the table when there is no data at all. */
  readonly emptyState?: ReactNode;
  /** Shows placeholder rows under the header while data loads. */
  readonly isLoading?: boolean;
  readonly searchPlaceholder?: string;
  /**
   * Set to `false` when the page lays out the search and column menu itself
   * (with `DataTableSearch` / `ColumnVisibilityMenu`), e.g. beside tabs.
   */
  readonly showToolbar?: boolean;
  /** Shown under the table, left of the pager (a row count, …). */
  readonly footer?: ReactNode;
  readonly className?: string;
}

const cellClassName = <T,>(column: DataTableColumn<T>) =>
  cn(
    column.meta?.align === 'right' && 'text-right tabular-nums',
    column.meta?.cellClassName,
  );

/**
 * Renders a `useDataTable` instance with the shadcn table primitives: a
 * toolbar (search, custom controls, column menu), the table with sortable
 * headers, and a pager. Which parts appear follows the table's `features`.
 */
export function DataTable<T>({
  table,
  toolbar,
  caption,
  emptyState,
  isLoading = false,
  searchPlaceholder,
  showToolbar = true,
  footer,
  className,
}: DataTableProps<T>) {
  const { t } = useTranslation('common');
  const columns = table.getVisibleColumns();
  const rows = table.getRows();
  const { pagination } = table.getState();
  const hasToolbar =
    showToolbar &&
    (table.features.filtering ||
      table.features.columnVisibility ||
      Boolean(toolbar));
  const hasNoData = !isLoading && table.getTotalRowCount() === 0;

  const renderBody = () => {
    if (isLoading) {
      return SKELETON_ROWS.map(row => (
        <TableRow key={row} className="hover:bg-transparent">
          {columns.map(column => (
            <TableCell key={column.id} className={cellClassName(column)}>
              <Skeleton className="inline-block h-4 w-full max-w-28" />
            </TableCell>
          ))}
        </TableRow>
      ));
    }
    if (rows.length === 0) {
      return (
        <TableRow className="hover:bg-transparent">
          <TableCell
            colSpan={columns.length}
            className="h-24 text-center text-muted-foreground"
          >
            <p>{t('table.noResults')}</p>
            {table.getState().globalFilter !== '' && (
              <Button
                variant="link"
                size="sm"
                onClick={() => table.setGlobalFilter('')}
              >
                {t('table.clearSearch')}
              </Button>
            )}
          </TableCell>
        </TableRow>
      );
    }
    return rows.map((row, index) => (
      // `relative` lets a RowLink in any cell stretch over the row.
      <TableRow key={table.getRowId(row, index)} className="relative">
        {columns.map(column => {
          const value = column.accessorFn?.(row);
          return (
            <TableCell key={column.id} className={cellClassName(column)}>
              {column.cell ? column.cell({ row, value }) : (value as ReactNode)}
            </TableCell>
          );
        })}
      </TableRow>
    ));
  };

  return (
    <div className={cn('space-y-4', className)}>
      {hasToolbar && (
        <div className="flex flex-wrap items-center gap-2">
          {table.features.filtering && (
            <DataTableSearch table={table} placeholder={searchPlaceholder} />
          )}
          {toolbar}
          {table.features.columnVisibility && (
            <div className="ml-auto">
              <ColumnVisibilityMenu table={table} />
            </div>
          )}
        </div>
      )}
      {hasNoData && emptyState ? (
        emptyState
      ) : (
        <Table containerClassName="scroll-shadow-x" aria-busy={isLoading}>
          {caption && <TableCaption>{caption}</TableCaption>}
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              {columns.map(column => (
                <DataTableColumnHeader
                  key={column.id}
                  table={table}
                  column={column}
                />
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>{renderBody()}</TableBody>
        </Table>
      )}
      {(Boolean(footer) || table.features.pagination) && !hasNoData && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>{footer}</div>
          {table.features.pagination && (
            <ListPagination
              page={pagination.pageIndex + 1}
              pageSize={pagination.pageSize}
              total={table.getRowCount()}
              onPageChange={page => table.setPageIndex(page - 1)}
            />
          )}
        </div>
      )}
    </div>
  );
}
