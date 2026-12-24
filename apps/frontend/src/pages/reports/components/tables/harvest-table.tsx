import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Droplets } from 'lucide-react';
import type { HarvestReportRow } from 'shared-schemas';
import { InlineEmptyState } from '@/components/dashboard/empty-state';
import {
  DataTable,
  useDataTable,
  type DataTableColumn,
} from '@/components/data-table';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useDateFormat } from '@/hooks/use-date-format';

interface HarvestTableProps {
  harvests: HarvestReportRow[] | undefined;
  isLoading: boolean;
}

const NO_VALUE = '—';

const useHarvestColumns = () => {
  const { t } = useTranslation('common');
  const { formatDate } = useDateFormat();
  return useMemo<DataTableColumn<HarvestReportRow>[]>(
    () => [
      {
        id: 'date',
        header: t('reports.harvests.date'),
        accessorFn: row => new Date(row.date),
        sortDescFirst: true,
        cell: ({ row }) => formatDate(row.date),
      },
      {
        id: 'weight',
        header: t('reports.harvests.weight'),
        accessorFn: row => row.weightKg,
        sortDescFirst: true,
        meta: { align: 'right' },
        cell: ({ row }) =>
          row.weightKg === null
            ? NO_VALUE
            : t('reports.table.kgValue', { value: row.weightKg.toFixed(1) }),
      },
      {
        id: 'lotNumber',
        header: t('reports.harvests.lotNumber'),
        accessorFn: row => row.lotNumber,
        cell: ({ row }) => row.lotNumber ?? NO_VALUE,
      },
      {
        id: 'moisture',
        header: t('reports.harvests.moisture'),
        accessorFn: row => row.moisture,
        meta: { align: 'right' },
        cell: ({ row }) =>
          row.moisture === null ? NO_VALUE : `${row.moisture}%`,
      },
      {
        id: 'honeyType',
        header: t('reports.harvests.honeyType'),
        accessorFn: row => row.honeyType,
        cell: ({ row }) => row.honeyType ?? NO_VALUE,
      },
      {
        id: 'bestBefore',
        header: t('reports.harvests.bestBefore'),
        accessorFn: row => row.bestBefore,
        cell: ({ row }) =>
          row.bestBefore ? formatDate(row.bestBefore) : NO_VALUE,
      },
    ],
    [t, formatDate],
  );
};

/** Completed harvests in the report period with their traceability fields. */
export const HarvestTable = ({ harvests, isLoading }: HarvestTableProps) => {
  const { t } = useTranslation('common');
  const columns = useHarvestColumns();
  const table = useDataTable({
    data: harvests,
    columns,
    getRowId: row => row.harvestId,
    features: { sorting: true },
    initialState: { sorting: [{ id: 'date', desc: true }] },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('reports.harvests.title')}</CardTitle>
      </CardHeader>
      <CardContent>
        <DataTable
          table={table}
          isLoading={isLoading}
          emptyState={
            <InlineEmptyState
              icon={<Droplets />}
              message={t('reports.harvests.empty')}
            />
          }
        />
      </CardContent>
    </Card>
  );
};
