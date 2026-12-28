import { useMemo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { HiveQueenStay, QueenResponse } from 'shared-schemas';
import { StatusPill } from '@/components/common/status-pill';
import {
  DataTable,
  RowLink,
  RowLinkHint,
  useDataTable,
  type DataTableColumn,
} from '@/components/data-table';
import { useDateFormat } from '@/hooks/use-date-format';
import {
  QUEEN_STATUS_TONE,
  getQueenDisplayName,
  queenStatusLabelKey,
} from '@/lib/queen-utils';
import { QueenColorBadge } from './queen-color-badge';

type QueenRow = QueenResponse & Partial<Pick<HiveQueenStay, 'stayId'>>;

type QueenTableProps = {
  /** Rows of a hive's history are stays: a queen who returned has several. */
  queens: QueenRow[];
  /** Column toggles: the list page shows the hive, a hive's history the replacement date. */
  showHive?: boolean;
  showReplaced?: boolean;
  /** Adds the search box and the column menu (persisted under this id). */
  tableId?: string;
  /** Extra filter controls shown next to the search box. */
  toolbar?: ReactNode;
  emptyState?: ReactNode;
  isLoading?: boolean;
};

const toDate = (value?: string | null) => (value ? new Date(value) : null);

const useQueenColumns = (showHive: boolean, showReplaced: boolean) => {
  const { t } = useTranslation('queen');
  const { formatDate } = useDateFormat();
  return useMemo(() => {
    const dateCell = (date?: string | null) => (date ? formatDate(date) : '—');
    const all: (DataTableColumn<QueenRow> | false)[] = [
      {
        id: 'queen',
        header: t('table.queen'),
        enableHiding: false,
        accessorFn: queen => getQueenDisplayName(t, queen),
        cell: ({ row, value }) => (
          <RowLink to={`/queens/${row.id}`}>{value as string}</RowLink>
        ),
      },
      {
        id: 'color',
        header: t('table.color'),
        accessorFn: queen => queen.color,
        enableGlobalFilter: false,
        cell: ({ row }) => <QueenColorBadge color={row.color} />,
      },
      {
        id: 'year',
        header: t('table.year'),
        accessorFn: queen => queen.year,
        enableGlobalFilter: false,
        meta: { cellClassName: 'tabular-nums' },
        cell: ({ row }) => row.year ?? '—',
      },
      showHive && {
        id: 'hive',
        header: t('table.hive'),
        accessorFn: queen => queen.hiveName,
        cell: ({ row }) =>
          row.hiveName ?? (
            <span className="text-muted-foreground italic">
              {t('table.noHive')}
            </span>
          ),
      },
      {
        id: 'status',
        header: t('table.status'),
        accessorFn: queen =>
          queen.status ? t(queenStatusLabelKey(queen.status)) : null,
        enableGlobalFilter: false,
        cell: ({ row, value }) =>
          row.status && (
            <StatusPill size="sm" tone={QUEEN_STATUS_TONE[row.status]}>
              {value as string}
            </StatusPill>
          ),
      },
      {
        id: 'breeder',
        header: t('fields.breeder'),
        accessorFn: queen => queen.breeder,
        meta: { defaultHidden: true },
        cell: ({ row }) => row.breeder ?? '—',
      },
      {
        id: 'installed',
        header: t('table.installed'),
        accessorFn: queen => toDate(queen.installedAt),
        cell: ({ row }) => dateCell(row.installedAt),
      },
      showReplaced && {
        id: 'replaced',
        header: t('table.replaced'),
        accessorFn: queen => toDate(queen.replacedAt),
        cell: ({ row }) => dateCell(row.replacedAt),
      },
      {
        id: 'details',
        header: <span className="sr-only">{t('table.details')}</span>,
        enableHiding: false,
        meta: { align: 'right' },
        cell: () => <RowLinkHint>{t('table.details')}</RowLinkHint>,
      },
    ];
    return all.filter(column => column !== false);
  }, [t, formatDate, showHive, showReplaced]);
};

export const QueenTable: React.FC<QueenTableProps> = ({
  queens,
  showHive = false,
  showReplaced = false,
  tableId,
  toolbar,
  emptyState,
  isLoading,
}) => {
  const { t } = useTranslation('queen');
  const columns = useQueenColumns(showHive, showReplaced);

  const table = useDataTable({
    data: queens,
    columns,
    getRowId: queen => queen.stayId ?? queen.id,
    features: {
      sorting: true,
      filtering: Boolean(tableId),
      columnVisibility: tableId,
    },
  });

  return (
    <DataTable
      table={table}
      toolbar={toolbar}
      emptyState={emptyState}
      isLoading={isLoading}
      searchPlaceholder={t('list.searchPlaceholder')}
    />
  );
};
