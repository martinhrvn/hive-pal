import { memo } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import type { HiveWithBoxesResponse } from 'shared-schemas';
import { Button } from '@/components/ui/button';
import { TableCell, TableRow } from '@/components/ui/table';
import { useDateFormat } from '@/hooks/use-date-format';
import { cn } from '@/lib/utils';
import type {
  InspectionMode,
  SheetColumn,
  SheetColumnKey,
  SheetRow as SheetRowValues,
} from './columns';
import { SheetField } from './sheet-field';

export type RowStatus = 'idle' | 'filled' | 'saved' | 'failed';

export interface SheetRowProps {
  hive: HiveWithBoxesResponse;
  rowIndex: number;
  /** The row's values: the draft, or what was saved for a saved row. */
  values: SheetRowValues | undefined;
  status: RowStatus;
  savedInspectionId?: string;
  columns: readonly SheetColumn[];
  mode: InspectionMode;
  /** True while the sheet is saving. */
  isSaving: boolean;
  onCellChange: (hiveId: string, key: SheetColumnKey, value: unknown) => void;
  onClearRow: (hiveId: string) => void;
}

const HiveName = ({ hive }: { hive: HiveWithBoxesResponse }) => {
  const { t } = useTranslation('inspection');
  const { formatDate } = useDateFormat();
  return (
    <div className="min-w-0">
      <div className="truncate font-medium">{hive.name}</div>
      {hive.lastInspectionDate ? (
        <div className="text-xs text-muted-foreground">
          {t('bulk.row.lastInspected', {
            date: formatDate(hive.lastInspectionDate),
          })}
        </div>
      ) : null}
    </div>
  );
};

const RowStatusCell = ({
  status,
  savedInspectionId,
  hiveName,
  onClear,
}: {
  status: RowStatus;
  savedInspectionId?: string;
  hiveName: string;
  onClear: () => void;
}) => {
  const { t } = useTranslation('inspection');

  if (status === 'saved' && savedInspectionId) {
    return (
      <Link
        to={`/inspections/${savedInspectionId}`}
        className="inline-flex items-center gap-1 rounded-md text-xs text-success-foreground outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
      >
        <CheckCircle2 className="size-4" />
        {t('bulk.row.saved')}
      </Link>
    );
  }
  if (status === 'failed') {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-destructive">
        <AlertCircle className="size-4" />
        {t('bulk.row.failed')}
      </span>
    );
  }
  if (status === 'filled') {
    const label = t('bulk.row.clear', { hive: hiveName });
    return (
      <Button
        variant="ghost"
        size="icon"
        className="size-7"
        onClick={onClear}
        aria-label={label}
        title={label}
      >
        <X className="size-4" />
      </Button>
    );
  }
  return null;
};

/** The cells of one row, shared by the table row and the phone card. */
const useRowFields = ({
  hive,
  rowIndex,
  values,
  status,
  mode,
  isSaving,
  onCellChange,
}: SheetRowProps) => {
  const { t } = useTranslation('inspection');
  const disabled = status === 'saved' || isSaving;
  const strengthHint =
    hive.lastInspectionStrength != null
      ? String(hive.lastInspectionStrength)
      : undefined;

  return (column: SheetColumn) => {
    const columnLabel = t(column.labelKey);
    return {
      columnLabel,
      field: (
        <SheetField
          column={column}
          mode={mode}
          row={values}
          label={t('bulk.cellLabel', { hive: hive.name, column: columnLabel })}
          position={{ 'data-row': rowIndex, 'data-col': column.key }}
          disabled={disabled}
          placeholder={column.key === 'strength' ? strengthHint : undefined}
          onChange={value => onCellChange(hive.id, column.key, value)}
        />
      ),
    };
  };
};

/** One hive as a table row (desktop). Memoised: typing redraws one row. */
export const SheetTableRow = memo((props: SheetRowProps) => {
  const { hive, columns, status, savedInspectionId, onClearRow } = props;
  const renderCell = useRowFields(props);

  return (
    <TableRow className={cn(status === 'saved' && 'opacity-70')}>
      <TableCell className="sticky left-0 z-10 max-w-56 bg-card">
        <HiveName hive={hive} />
      </TableCell>
      {columns.map(column => (
        <TableCell
          key={column.key}
          className={cn('py-1.5', column.kind !== 'text' && 'text-center')}
        >
          {renderCell(column).field}
        </TableCell>
      ))}
      <TableCell className="whitespace-nowrap py-1.5">
        <RowStatusCell
          status={status}
          savedInspectionId={savedInspectionId}
          hiveName={hive.name}
          onClear={() => onClearRow(hive.id)}
        />
      </TableCell>
    </TableRow>
  );
});
SheetTableRow.displayName = 'SheetTableRow';

/** One hive as a card (phones). Memoised like the table row. */
export const SheetCard = memo((props: SheetRowProps) => {
  const { hive, columns, status, savedInspectionId, onClearRow } = props;
  const renderCell = useRowFields(props);

  return (
    <section
      aria-label={hive.name}
      className={cn(
        'rounded-xl border bg-card p-4 shadow-sm',
        status === 'saved' && 'opacity-70',
      )}
    >
      <div className="mb-3 flex items-start justify-between gap-2">
        <HiveName hive={hive} />
        <RowStatusCell
          status={status}
          savedInspectionId={savedInspectionId}
          hiveName={hive.name}
          onClear={() => onClearRow(hive.id)}
        />
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-2">
        {columns.map(column => {
          const { columnLabel, field } = renderCell(column);
          return (
            <div
              key={column.key}
              className={cn(
                'flex items-center justify-between gap-2',
                column.kind === 'text' && 'col-span-2 flex-col items-stretch',
              )}
            >
              <span className="text-xs text-muted-foreground">
                {columnLabel}
              </span>
              {field}
            </div>
          );
        })}
      </div>
    </section>
  );
});
SheetCard.displayName = 'SheetCard';
