import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { TableHead } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import type {
  DataTableColumn,
  DataTableInstance,
  SortDirection,
} from './types';

const ARIA_SORT = {
  asc: 'ascending',
  desc: 'descending',
} as const;

const SORT_ICON = {
  asc: ArrowUp,
  desc: ArrowDown,
} as const;

/** What the next click on a header does, for its tooltip. */
const nextActionKey = <T,>(
  column: DataTableColumn<T>,
  sorted: SortDirection | false,
) => {
  const first: SortDirection = column.sortDescFirst ? 'desc' : 'asc';
  const second: SortDirection = first === 'asc' ? 'desc' : 'asc';
  if (sorted === false) return first;
  return sorted === first ? second : 'clear';
};

interface DataTableColumnHeaderProps<T> {
  readonly table: DataTableInstance<T>;
  readonly column: DataTableColumn<T>;
}

/**
 * A header cell. Sortable columns get a button that cycles the sort and an
 * `aria-sort` on the cell; the icon is decorative so the column's accessible
 * name stays its label.
 */
export function DataTableColumnHeader<T>({
  table,
  column,
}: DataTableColumnHeaderProps<T>) {
  const { t } = useTranslation('common');
  const sorted = table.getColumnSorted(column.id);
  const alignRight = column.meta?.align === 'right';
  const className = cn(
    alignRight && 'text-right',
    column.meta?.headerClassName,
  );

  if (typeof column.header === 'function') {
    return (
      <TableHead className={className}>
        {column.header({
          column,
          sorted,
          toggleSorting: () => table.toggleSorting(column.id),
        })}
      </TableHead>
    );
  }

  if (!table.getColumnCanSort(column)) {
    return <TableHead className={className}>{column.header}</TableHead>;
  }

  const Icon = sorted ? SORT_ICON[sorted] : ChevronsUpDown;
  const titles = {
    asc: t('table.sortAscending'),
    desc: t('table.sortDescending'),
    clear: t('table.clearSort'),
  };

  return (
    <TableHead
      className={className}
      aria-sort={sorted ? ARIA_SORT[sorted] : 'none'}
    >
      <button
        type="button"
        title={titles[nextActionKey(column, sorted)]}
        onClick={() => table.toggleSorting(column.id)}
        className={cn(
          'inline-flex h-8 items-center gap-1 rounded-md px-2 font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
          alignRight ? '-mr-2 flex-row-reverse' : '-ml-2',
        )}
      >
        {column.header}
        <Icon
          aria-hidden
          className={cn('size-3.5', !sorted && 'text-muted-foreground/60')}
        />
      </button>
    </TableHead>
  );
}
