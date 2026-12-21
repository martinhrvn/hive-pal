import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ApiaryStatistics } from 'shared-schemas';
import {
  DataTable,
  useDataTable,
  type DataTableColumn,
} from '@/components/data-table';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { InlineEmptyState } from '@/components/dashboard/empty-state';
import { BarChart3 } from 'lucide-react';
import { useDateFormat } from '@/hooks/use-date-format';
import { cn } from '@/lib/utils';

interface HiveComparisonTableProps {
  statistics: ApiaryStatistics | undefined;
  isLoading: boolean;
}

interface HiveComparisonRow {
  hiveId: string;
  hiveName: string;
  honey: number;
  sugar: number;
  overallScore: number | null;
  populationScore: number | null;
  storesScore: number | null;
  queenScore: number | null;
  lastInspectionDate: string | null;
}

type ScoreField =
  'overallScore' | 'populationScore' | 'storesScore' | 'queenScore';

const getHealthScoreColor = (score: number | null): string => {
  if (score === null) return 'text-muted-foreground';
  if (score >= 7) return 'text-success-foreground';
  if (score >= 4) return 'text-warning-foreground';
  return 'text-destructive';
};

const ScoreCell = ({ score }: { score: number | null }) => (
  <span className={cn('font-medium', getHealthScoreColor(score))}>
    {score === null ? '—' : score.toFixed(1)}
  </span>
);

/** One row per hive, joining health scores with honey and feeding totals. */
const combineByHive = (
  statistics: ApiaryStatistics | undefined,
): HiveComparisonRow[] => {
  if (!statistics) return [];
  const honeyByHive = new Map(
    statistics.honeyProduction.byHive.map(honey => [honey.hiveId, honey]),
  );
  const feedingByHive = new Map(
    statistics.feedingTotals.byHive.map(feeding => [feeding.hiveId, feeding]),
  );
  return statistics.healthScores.byHive.map(health => ({
    hiveId: health.hiveId,
    hiveName: health.hiveName,
    honey: honeyByHive.get(health.hiveId)?.amount || 0,
    sugar: feedingByHive.get(health.hiveId)?.sugarKg || 0,
    overallScore: health.overallScore,
    populationScore: health.populationScore,
    storesScore: health.storesScore,
    queenScore: health.queenScore,
    lastInspectionDate: health.lastInspectionDate,
  }));
};

const useComparisonColumns = () => {
  const { t } = useTranslation('common');
  const { formatDate } = useDateFormat();
  return useMemo<DataTableColumn<HiveComparisonRow>[]>(() => {
    const scoreColumn = (
      id: ScoreField,
      header: string,
    ): DataTableColumn<HiveComparisonRow> => ({
      id,
      header,
      accessorFn: row => row[id],
      sortDescFirst: true,
      meta: { align: 'right' },
      cell: ({ row }) => <ScoreCell score={row[id]} />,
    });
    const weightColumn = (
      id: 'honey' | 'sugar',
      header: string,
    ): DataTableColumn<HiveComparisonRow> => ({
      id,
      header,
      accessorFn: row => row[id],
      sortDescFirst: true,
      meta: { align: 'right' },
      cell: ({ row }) =>
        t('reports.table.kgValue', { value: row[id].toFixed(1) }),
    });
    return [
      {
        id: 'hiveName',
        header: t('reports.table.hiveName'),
        accessorFn: row => row.hiveName,
        meta: { cellClassName: 'font-medium' },
      },
      weightColumn('honey', t('reports.table.honey')),
      weightColumn('sugar', t('reports.table.sugarFed')),
      scoreColumn('overallScore', t('reports.table.overall')),
      scoreColumn('populationScore', t('reports.table.population')),
      scoreColumn('storesScore', t('reports.table.stores')),
      scoreColumn('queenScore', t('reports.table.queen')),
      {
        id: 'lastInspection',
        header: t('reports.table.lastInspection'),
        accessorFn: row =>
          row.lastInspectionDate ? new Date(row.lastInspectionDate) : null,
        sortDescFirst: true,
        cell: ({ row }) =>
          row.lastInspectionDate
            ? formatDate(row.lastInspectionDate)
            : t('reports.table.notAvailable'),
      },
    ];
  }, [t, formatDate]);
};

export const HiveComparisonTable: React.FC<HiveComparisonTableProps> = ({
  statistics,
  isLoading,
}) => {
  const { t } = useTranslation('common');
  const rows = useMemo(() => combineByHive(statistics), [statistics]);
  const columns = useComparisonColumns();
  const table = useDataTable({
    data: rows,
    columns,
    getRowId: row => row.hiveId,
    features: { sorting: true },
    initialState: { sorting: [{ id: 'hiveName', desc: false }] },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('reports.hiveComparison')}</CardTitle>
      </CardHeader>
      <CardContent>
        <DataTable
          table={table}
          isLoading={isLoading}
          emptyState={
            <InlineEmptyState
              icon={<BarChart3 />}
              message={t('messages.noData')}
            />
          }
        />
      </CardContent>
    </Card>
  );
};
