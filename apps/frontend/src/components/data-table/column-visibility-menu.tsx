import { SlidersHorizontal } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { columnMenuLabel, type DataTableInstance } from './types';

interface ColumnVisibilityMenuProps<T> {
  readonly table: DataTableInstance<T>;
  readonly align?: 'start' | 'center' | 'end';
}

/**
 * The "Columns" dropdown that toggles a table's hideable columns. `DataTable`
 * renders it in its toolbar when `features.columnVisibility` is set.
 */
export function ColumnVisibilityMenu<T>({
  table,
  align = 'end',
}: ColumnVisibilityMenuProps<T>) {
  const { t } = useTranslation('common');
  const columns = table.getHideableColumns();
  if (columns.length === 0) return null;
  const visibleCount = table.getVisibleColumns().length;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <SlidersHorizontal className="h-4 w-4" />
          {t('table.columns')}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} className="w-52">
        <DropdownMenuLabel>{t('table.toggleColumns')}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {columns.map(column => {
          const visible = table.isColumnVisible(column.id);
          // Never let the user hide the final visible column.
          const isLastVisible = visible && visibleCount <= 1;
          return (
            <DropdownMenuCheckboxItem
              key={column.id}
              checked={visible}
              disabled={isLastVisible}
              // Keep the menu open so several columns can be toggled at once.
              onSelect={event => event.preventDefault()}
              onCheckedChange={checked =>
                table.setColumnVisible(column.id, !!checked)
              }
            >
              {columnMenuLabel(column)}
            </DropdownMenuCheckboxItem>
          );
        })}
        {table.isColumnVisibilityCustomised() && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => table.resetColumnVisibility()}>
              {t('table.resetColumns')}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
