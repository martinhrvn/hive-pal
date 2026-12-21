import { useTranslation } from 'react-i18next';
import { Columns3 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { SheetColumn, SheetColumnKey } from './columns';

interface SheetColumnPickerProps {
  columns: readonly SheetColumn[];
  visible: readonly SheetColumnKey[];
  onToggle: (key: SheetColumnKey, show: boolean) => void;
}

export const SheetColumnPicker = ({
  columns,
  visible,
  onToggle,
}: SheetColumnPickerProps) => {
  const { t } = useTranslation('inspection');
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm">
          <Columns3 className="mr-2 size-4" />
          {t('bulk.columns')}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>{t('bulk.columnsLabel')}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {columns.map(column => (
          <DropdownMenuCheckboxItem
            key={column.key}
            checked={visible.includes(column.key)}
            onCheckedChange={checked => onToggle(column.key, checked)}
            // Keep the menu open while picking several columns.
            onSelect={e => e.preventDefault()}
          >
            {t(column.labelKey)}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
