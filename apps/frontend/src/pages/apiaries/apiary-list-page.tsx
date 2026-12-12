import { useCallback, useMemo } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { MapPin } from 'lucide-react';
import { EmptyState } from '@/components/dashboard/empty-state';
import { Button } from '@/components/ui/button';
import {
  MainContent,
  PageGrid,
  PageAside,
} from '@/components/layout/page-grid-layout';
import {
  DataTable,
  RowLink,
  RowLinkHint,
  useDataTable,
  type DataTableColumn,
} from '@/components/data-table';
import { ApiaryActionSidebar } from './components';
import { Badge } from '@/components/ui/badge';
import { useApiaries } from '@/api/hooks';

type ApiaryRow = NonNullable<ReturnType<typeof useApiaries>['data']>[number];

const useApiaryColumns = () => {
  const { t } = useTranslation(['apiary', 'common']);
  return useMemo<DataTableColumn<ApiaryRow>[]>(
    () => [
      {
        id: 'name',
        header: t('apiary:fields.name'),
        accessorFn: apiary => apiary.name,
        cell: ({ row }) => (
          <span className="flex items-center gap-2">
            <RowLink to={`/apiaries/${row.id}`}>{row.name}</RowLink>
            {row.isShared && (
              <Badge variant="secondary" className="text-xs">
                {row.role === 'EDITOR'
                  ? t('apiary:list.sharedEdit')
                  : t('apiary:list.sharedView')}
              </Badge>
            )}
          </span>
        ),
      },
      {
        id: 'location',
        header: t('apiary:fields.location'),
        accessorFn: apiary => apiary.location,
        cell: ({ row }) => row.location || t('apiary:fields.noLocation'),
      },
      {
        id: 'coordinates',
        header: t('apiary:fields.coordinates'),
        cell: ({ row }) =>
          row.latitude && row.longitude
            ? `${row.latitude.toFixed(6)}, ${row.longitude.toFixed(6)}`
            : t('apiary:fields.noCoordinates'),
      },
      {
        id: 'hives',
        header: t('apiary:fields.hivesCount'),
        accessorFn: apiary => apiary.hiveCount ?? 0,
        enableGlobalFilter: false,
        sortDescFirst: true,
        meta: { align: 'right' },
      },
      {
        id: 'details',
        header: <span className="sr-only">{t('apiary:actions.details')}</span>,
        meta: { align: 'right' },
        cell: () => <RowLinkHint>{t('apiary:actions.details')}</RowLinkHint>,
      },
    ],
    [t],
  );
};

export const ApiaryListPage = () => {
  const { t } = useTranslation(['apiary', 'common']);
  const { data, isLoading, refetch } = useApiaries();

  const handleRefreshData = useCallback(() => {
    refetch();
  }, [refetch]);

  const columns = useApiaryColumns();
  const table = useDataTable({
    data,
    columns,
    getRowId: apiary => apiary.id,
    features: { sorting: true, filtering: true },
  });

  return (
    <PageGrid>
      <MainContent>
        <DataTable
          table={table}
          isLoading={isLoading}
          caption={t('apiary:list.caption')}
          searchPlaceholder={t('apiary:list.searchPlaceholder')}
          emptyState={
            <EmptyState
              icon={<MapPin />}
              title={t('apiary:list.noApiaries')}
              description={t('apiary:list.emptyDescription')}
            >
              <Button asChild>
                <Link to="/apiaries/create">{t('apiary:create.button')}</Link>
              </Button>
            </EmptyState>
          }
        />
      </MainContent>
      <PageAside>
        <ApiaryActionSidebar onRefreshData={handleRefreshData} />
      </PageAside>
    </PageGrid>
  );
};
