import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowLeftRight, ArrowRight, Route } from 'lucide-react';
import type { QueenMovement } from 'shared-schemas';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  DataTable,
  useDataTable,
  type DataTableColumn,
} from '@/components/data-table';
import { useDateFormat } from '@/hooks/use-date-format';

const Placeholder = ({ children }: { children: string }) => (
  <span className="italic text-muted-foreground">{children}</span>
);

const useMovementColumns = () => {
  const { t } = useTranslation('queen');
  const { formatDate } = useDateFormat();
  return useMemo<DataTableColumn<QueenMovement>[]>(
    () => [
      {
        id: 'date',
        header: t('detail.movement.date'),
        accessorFn: movement => new Date(movement.movedAt),
        cell: ({ row }) => formatDate(row.movedAt),
      },
      {
        id: 'from',
        header: t('detail.movement.from'),
        accessorFn: movement => movement.fromHiveName,
        cell: ({ row }) =>
          row.fromHiveName ?? (
            <Placeholder>{t('detail.movement.none')}</Placeholder>
          ),
      },
      {
        id: 'direction',
        header: (
          <span className="sr-only">{t('detail.movement.direction')}</span>
        ),
        cell: () => (
          <ArrowRight aria-hidden className="size-4 text-muted-foreground" />
        ),
      },
      {
        id: 'to',
        header: t('detail.movement.to'),
        accessorFn: movement => movement.toHiveName,
        cell: ({ row }) =>
          row.toHiveName ?? (
            <Placeholder>{t('detail.movement.removed')}</Placeholder>
          ),
      },
      {
        id: 'reason',
        header: t('detail.movement.reason'),
        accessorFn: movement => movement.reason,
        meta: { cellClassName: 'text-muted-foreground' },
        cell: ({ row }) => row.reason ?? '—',
      },
    ],
    [t, formatDate],
  );
};

export const QueenMovements = ({
  movements,
  onTransfer,
}: {
  movements: QueenMovement[];
  /** Omitted for viewers. */
  onTransfer?: () => void;
}) => {
  const { t } = useTranslation('queen');
  const columns = useMovementColumns();

  const table = useDataTable({
    data: movements,
    columns,
    getRowId: movement => movement.id,
    features: { sorting: true },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Route className="size-4 text-muted-foreground" />
          {t('sections.movements')}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {movements.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <div className="space-y-1">
              <p className="font-medium">{t('detail.noMovements.title')}</p>
              <p className="text-sm text-muted-foreground">
                {t('detail.noMovements.description')}
              </p>
            </div>
            {onTransfer && (
              <Button variant="outline" size="sm" onClick={onTransfer}>
                <ArrowLeftRight className="size-4" />
                {t('actions.transferQueen')}
              </Button>
            )}
          </div>
        ) : (
          <DataTable table={table} />
        )}
      </CardContent>
    </Card>
  );
};
