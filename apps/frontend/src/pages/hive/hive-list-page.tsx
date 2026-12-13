import { Link } from 'react-router';
import { useState, useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import {
  MainContent,
  PageGrid,
  PageAside,
} from '@/components/layout/page-grid-layout';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DataTable,
  RowLink,
  RowLinkHint,
  useDataTable,
  type DataTableColumn,
} from '@/components/data-table';
import { HiveStatus } from './components/hive-status';
import { HiveActionSidebar } from './components/hive-action-sidebar';
import { useHives } from '@/api/hooks';
import { HiveResponse, HiveStatus as HiveStatusEnum } from 'shared-schemas';
import { useDateFormat } from '@/hooks/use-date-format';
import { hiveStatusLabelKey } from '@/utils/status-colors';

const ALL = 'ALL';
const STATUSES = Object.values(HiveStatusEnum);

const toDate = (value?: string | null) => (value ? new Date(value) : null);

const useHiveColumns = () => {
  const { t } = useTranslation(['hive', 'common']);
  const { formatDate } = useDateFormat();
  return useMemo<DataTableColumn<HiveResponse>[]>(
    () => [
      {
        id: 'name',
        header: t('hive:fields.name'),
        accessorFn: hive => hive.name,
        // The name link stretches over the whole row, so any cell opens the hive
        cell: ({ row }) => (
          <RowLink to={`/hives/${row.id}`}>{row.name}</RowLink>
        ),
      },
      {
        id: 'status',
        header: t('hive:fields.status'),
        accessorFn: hive => t(hiveStatusLabelKey(hive.status)),
        enableGlobalFilter: false,
        cell: ({ row }) => <HiveStatus status={row.status} />,
      },
      {
        id: 'installationDate',
        header: t('hive:fields.installationDate'),
        accessorFn: hive => toDate(hive.installationDate),
        cell: ({ row }) =>
          row.installationDate
            ? formatDate(row.installationDate)
            : t('hive:fields.notSpecified'),
      },
      {
        id: 'lastInspection',
        header: t('hive:fields.lastInspection'),
        accessorFn: hive => toDate(hive.lastInspectionDate),
        cell: ({ row }) =>
          row.lastInspectionDate
            ? formatDate(row.lastInspectionDate)
            : t('hive:fields.noInspectionYet'),
      },
      {
        id: 'notes',
        header: t('hive:fields.notes'),
        accessorFn: hive => hive.notes,
        enableSorting: false,
        meta: { cellClassName: 'max-w-[200px] truncate' },
        cell: ({ row }) => row.notes ?? t('hive:fields.noNotes'),
      },
      {
        id: 'details',
        header: <span className="sr-only">{t('hive:actions.details')}</span>,
        meta: { align: 'right' },
        cell: () => <RowLinkHint>{t('hive:actions.details')}</RowLinkHint>,
      },
    ],
    [t, formatDate],
  );
};

export const HiveListPage = () => {
  const { t } = useTranslation(['hive', 'common']);
  const {
    data: hivesResponse,
    isLoading,
    refetch,
  } = useHives({ includeInactive: true });
  const [statusFilter, setStatusFilter] = useState<string>(ALL);

  const handleRefreshData = useCallback(() => {
    refetch();
  }, [refetch]);

  const hives = useMemo(
    () =>
      (hivesResponse ?? []).filter(
        hive => statusFilter === ALL || hive.status === statusFilter,
      ),
    [hivesResponse, statusFilter],
  );
  const statusLabel =
    statusFilter === ALL ? null : t(hiveStatusLabelKey(statusFilter));

  const columns = useHiveColumns();
  const table = useDataTable({
    data: hives,
    columns,
    getRowId: hive => hive.id,
    features: { sorting: true, filtering: true },
  });

  const emptyState = (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <p className="text-muted-foreground mb-4">
        {statusLabel
          ? t('hive:list.noHivesWithStatus', { status: statusLabel })
          : t('hive:list.noHives')}
      </p>
      {statusLabel ? (
        <Button onClick={() => setStatusFilter(ALL)}>
          {t('hive:list.clearFilters')}
        </Button>
      ) : (
        <Button asChild>
          <Link to="/hives/create">{t('hive:list.createFirst')}</Link>
        </Button>
      )}
    </div>
  );

  return (
    <PageGrid>
      <MainContent>
        <DataTable
          table={table}
          isLoading={isLoading}
          emptyState={emptyState}
          searchPlaceholder={t('hive:list.searchPlaceholder')}
          caption={
            statusLabel
              ? t('hive:list.captionFiltered', {
                  count: table.getRowCount(),
                  status: statusLabel,
                })
              : t('hive:list.caption')
          }
          toolbar={
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger
                className="w-full sm:w-40"
                aria-label={t('hive:list.filterByStatus')}
              >
                <SelectValue placeholder={t('hive:list.filterByStatus')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>
                  {t('hive:list.allStatuses')}
                </SelectItem>
                {STATUSES.map(status => (
                  <SelectItem key={status} value={status}>
                    {t(hiveStatusLabelKey(status))}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          }
        />
      </MainContent>
      <PageAside>
        <HiveActionSidebar onRefreshData={handleRefreshData} />
      </PageAside>
    </PageGrid>
  );
};
