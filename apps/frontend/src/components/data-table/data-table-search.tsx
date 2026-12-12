import { Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import type { DataTableInstance } from './types';

interface DataTableSearchProps<T> {
  readonly table: DataTableInstance<T>;
  /** Defaults to a translated "Search". Also used as the accessible name. */
  readonly placeholder?: string;
  readonly className?: string;
}

/** The search box bound to a table's global filter. */
export function DataTableSearch<T>({
  table,
  placeholder,
  className,
}: DataTableSearchProps<T>) {
  const { t } = useTranslation('common');
  const label = placeholder ?? t('table.search');
  return (
    <div className={cn('relative min-w-48 flex-1', className)}>
      <Search
        aria-hidden
        className="absolute top-2.5 left-2.5 size-4 text-muted-foreground"
      />
      <Input
        type="search"
        aria-label={label}
        placeholder={label}
        className="pl-8"
        value={table.getState().globalFilter}
        onChange={event => table.setGlobalFilter(event.target.value)}
      />
    </div>
  );
}
