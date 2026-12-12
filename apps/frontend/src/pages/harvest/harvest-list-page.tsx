import { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusPill } from '@/components/common/status-pill';
import {
  DataTable,
  RowLink,
  RowLinkHint,
  useDataTable,
  type DataTableColumn,
} from '@/components/data-table';
import { useHarvests } from '@/api/hooks/useHarvests';
import { HarvestWizard } from './components/harvest-wizard';
import { useTranslation } from 'react-i18next';
import { HarvestStatus, type HarvestListResponse } from 'shared-schemas';
import { useApiary } from '@/hooks/use-apiary';
import { Droplets, Calendar, Droplet, Package2 } from 'lucide-react';
import { useUnitFormat } from '@/hooks/use-unit-format';
import { getStatusTone } from '@/utils/status-colors';
import { useDateFormat } from '@/hooks/use-date-format';

const useHarvestColumns = (weightUnit: string) => {
  const { t } = useTranslation(['harvest', 'common']);
  const { formatDate } = useDateFormat();
  return useMemo<DataTableColumn<HarvestListResponse>[]>(
    () => [
      {
        id: 'date',
        header: t('harvest:list.columns.date'),
        accessorFn: harvest => new Date(harvest.date),
        cell: ({ row }) => (
          <RowLink to={`/harvests/${row.id}`}>{formatDate(row.date)}</RowLink>
        ),
      },
      {
        id: 'status',
        header: t('harvest:list.columns.status'),
        accessorFn: harvest => t(`harvest:status.${harvest.status}`),
        cell: ({ row, value }) => (
          <StatusPill size="sm" tone={getStatusTone(row.status)}>
            {value as string}
          </StatusPill>
        ),
      },
      {
        id: 'hives',
        header: t('harvest:list.columns.hives'),
        accessorFn: harvest => harvest.hiveCount,
        sortDescFirst: true,
        meta: { align: 'right' },
      },
      {
        id: 'frames',
        header: t('harvest:list.columns.frames'),
        accessorFn: harvest => harvest.totalFrames,
        sortDescFirst: true,
        meta: { align: 'right' },
      },
      {
        id: 'honey',
        header: t('harvest:list.columns.honey', { unit: weightUnit }),
        accessorFn: harvest => harvest.totalWeight || null,
        sortDescFirst: true,
        meta: { align: 'right' },
        cell: ({ row }) =>
          row.totalWeight
            ? `${row.totalWeight.toFixed(1)} ${row.totalWeightUnit || weightUnit}`
            : '-',
      },
      {
        id: 'details',
        header: <span className="sr-only">{t('common:actions.view')}</span>,
        meta: { align: 'right' },
        cell: () => <RowLinkHint>{t('common:actions.view')}</RowLinkHint>,
      },
    ],
    [t, formatDate, weightUnit],
  );
};

export const HarvestListPage = () => {
  const { t } = useTranslation(['harvest', 'common']);
  const { formatDate } = useDateFormat();
  const { activeApiaryId, viewAllApiaries } = useApiary();
  const { data: harvests = [], isLoading } = useHarvests({
    // In view-all mode, omit the apiary filter so the backend returns harvests
    // across all of the user's apiaries.
    apiaryId: viewAllApiaries ? undefined : activeApiaryId || undefined,
  });
  const { getWeightUnit } = useUnitFormat();

  // Calculate statistics
  const totalHarvests = harvests.length;
  const completedHarvests = harvests.filter(
    h => h.status === HarvestStatus.COMPLETED,
  );
  const totalHoney = completedHarvests.reduce(
    (sum, h) => sum + (h.totalWeight || 0),
    0,
  );
  const averageHoney =
    completedHarvests.length > 0 ? totalHoney / completedHarvests.length : 0;

  const weightUnit = getWeightUnit();
  const columns = useHarvestColumns(weightUnit);

  const table = useDataTable({
    data: harvests,
    columns,
    getRowId: harvest => harvest.id,
    features: { sorting: true },
  });

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">{t('harvest:list.title')}</h1>
          <p className="text-muted-foreground mt-1">
            {t('harvest:list.subtitle')}
          </p>
        </div>
        <HarvestWizard />
      </div>

      {/* Statistics Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              {t('harvest:list.stats.totalHarvests')}
            </CardTitle>
            <Droplets className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalHarvests}</div>
            <p className="text-xs text-muted-foreground">
              {t('harvest:list.stats.completed', {
                count: completedHarvests.length,
              })}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              {t('harvest:list.stats.totalHoney')}
            </CardTitle>
            <Droplet className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {totalHoney.toFixed(1)} {getWeightUnit()}
            </div>
            <p className="text-xs text-muted-foreground">
              {t('harvest:list.stats.fromCompleted')}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              {t('harvest:list.stats.averageYield')}
            </CardTitle>
            <Package2 className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {averageHoney.toFixed(1)} {getWeightUnit()}
            </div>
            <p className="text-xs text-muted-foreground">
              {t('harvest:list.stats.perHarvest')}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              {t('harvest:list.stats.latestHarvest')}
            </CardTitle>
            <Calendar className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {harvests.length > 0
                ? formatDate(harvests[0].date)
                : t('harvest:list.stats.none')}
            </div>
            <p className="text-xs text-muted-foreground">
              {harvests.length > 0 && harvests[0].totalWeight
                ? `${harvests[0].totalWeight} ${harvests[0].totalWeightUnit || getWeightUnit()}`
                : t('harvest:list.stats.noData')}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Harvests Table */}
      <Card>
        <CardHeader>
          <CardTitle>{t('harvest:list.history')}</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            table={table}
            isLoading={isLoading}
            emptyState={
              <div className="text-center py-12">
                <Droplets className="mx-auto size-12 text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium mb-2">
                  {t('harvest:list.emptyTitle')}
                </h3>
                <p className="text-muted-foreground mb-4">
                  {t('harvest:list.emptyDescription')}
                </p>
                <HarvestWizard />
              </div>
            }
          />
        </CardContent>
      </Card>
    </div>
  );
};
