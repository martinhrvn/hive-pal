import { useMemo, useState } from 'react';
import { Package, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import type { LotListItem } from 'shared-schemas';
import { useCreateLot, useLots } from '@/api/hooks/useLots';
import { StatusPill } from '@/components/common/status-pill';
import { InlineEmptyState } from '@/components/dashboard/empty-state';
import {
  DataTable,
  RowLink,
  useDataTable,
  type DataTableColumn,
} from '@/components/data-table';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useDateFormat } from '@/hooks/use-date-format';
import { formatHarvestWeight } from '@/pages/harvest/harvest-weight';
import { LotFormDialog } from './components/lot-form-dialog';
import { LotSettingsDialog } from './components/lot-settings-dialog';
import { toLotInput } from './lot-form-values';

const NO_VALUE = '-';

const useLotColumns = () => {
  const { t } = useTranslation('harvest');
  const { formatDate } = useDateFormat();
  return useMemo<DataTableColumn<LotListItem>[]>(
    () => [
      {
        id: 'number',
        header: t('lots.fields.number'),
        accessorFn: lot => lot.number,
        cell: ({ row }) => (
          <RowLink to={`/harvests/lots/${row.id}`}>{row.number}</RowLink>
        ),
      },
      {
        id: 'honeyType',
        header: t('traceability.honeyType'),
        accessorFn: lot => lot.honeyType,
        cell: ({ row }) => row.honeyType ?? NO_VALUE,
      },
      {
        id: 'bottledAt',
        header: t('lots.fields.bottledAt'),
        // YYYY-MM-DD also sorts correctly as text
        accessorFn: lot => lot.bottledAt,
        cell: ({ row }) =>
          row.bottledAt ? formatDate(row.bottledAt) : NO_VALUE,
      },
      {
        id: 'bestBefore',
        header: t('traceability.bestBefore'),
        accessorFn: lot => lot.bestBefore,
        cell: ({ row }) =>
          row.bestBefore ? formatDate(row.bestBefore) : NO_VALUE,
      },
      {
        id: 'harvests',
        header: t('list.title'),
        accessorFn: lot => lot.harvestCount,
        sortDescFirst: true,
        meta: { align: 'right' },
      },
      {
        id: 'weight',
        header: t('lots.fields.weight'),
        accessorFn: lot => lot.totalWeight,
        sortDescFirst: true,
        meta: { align: 'right' },
        cell: ({ row }) =>
          row.totalWeight === null
            ? NO_VALUE
            : formatHarvestWeight(row.totalWeight, row.totalWeightUnit),
      },
      {
        id: 'public',
        header: t('lots.public.title'),
        accessorFn: lot => lot.isPublic,
        enableGlobalFilter: false,
        cell: ({ row }) => (
          <StatusPill size="sm" tone={row.isPublic ? 'success' : 'neutral'}>
            {t(row.isPublic ? 'lots.public.on' : 'lots.public.off')}
          </StatusPill>
        ),
      },
    ],
    [t, formatDate],
  );
};

const NewLotButton = () => {
  const { t } = useTranslation('harvest');
  const navigate = useNavigate();
  const createLot = useCreateLot();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <Button onClick={() => setIsOpen(true)}>
        <Plus />
        {t('lots.new')}
      </Button>
      <LotFormDialog
        open={isOpen}
        title={t('lots.new')}
        description={t('lots.newDescription')}
        isNumberOptional
        defaultValues={{
          number: '',
          honeyType: '',
          bottledAt: '',
          bestBefore: '',
          notes: '',
        }}
        onSubmit={async values => {
          const lot = await createLot.mutateAsync({
            ...toLotInput(values),
            number: values.number || null,
            timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          });
          navigate(`/harvests/lots/${lot.id}`);
        }}
        onClose={() => setIsOpen(false)}
      />
    </>
  );
};

export const LotListPage = () => {
  const { t } = useTranslation(['harvest', 'common']);
  const { data: lots, isLoading, isError, refetch } = useLots();
  const columns = useLotColumns();
  const table = useDataTable({
    data: lots,
    columns,
    getRowId: lot => lot.id,
    features: { sorting: true, filtering: true, pagination: true },
  });

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">{t('harvest:lots.title')}</h1>
          <p className="mt-1 text-muted-foreground">
            {t('harvest:lots.subtitle')}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <LotSettingsDialog />
          <NewLotButton />
        </div>
      </div>

      <Card>
        <CardContent>
          {isError ? (
            <InlineEmptyState
              icon={<Package />}
              message={t('harvest:lots.loadFailed')}
            >
              <Button onClick={() => refetch()}>
                {t('common:actions.tryAgain')}
              </Button>
            </InlineEmptyState>
          ) : (
            <DataTable
              table={table}
              isLoading={isLoading}
              emptyState={
                <InlineEmptyState
                  icon={<Package />}
                  message={t('harvest:lots.empty')}
                />
              }
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
};
