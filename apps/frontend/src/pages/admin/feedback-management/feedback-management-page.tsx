import React, { useCallback, useMemo, useState } from 'react';
import { useIsAdmin } from '@/hooks/use-is-admin';
import {
  useAllFeedback,
  useUpdateFeedbackStatus,
} from '@/api/hooks/useFeedback';
import {
  DataTable,
  useDataTable,
  type DataTableColumn,
  type SortingState,
} from '@/components/data-table';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { useTranslation } from 'react-i18next';
import { useDateFormat } from '@/hooks/use-date-format';
import { Eye, MessageSquare, RefreshCw } from 'lucide-react';
import { StatusPill, type StatusTone } from '@/components/common/status-pill';
import { InlineEmptyState } from '@/components/dashboard/empty-state';
import {
  FeedbackStatus,
  FeedbackType,
  type Feedback,
  type FeedbackSort,
} from 'shared-schemas';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 50;
const ALL = 'all';
const DEFAULT_SORTING: SortingState = [{ id: 'createdAt', desc: true }];
const STATUSES = Object.values(FeedbackStatus);
const TYPES = Object.values(FeedbackType);

type BadgeVariant = React.ComponentProps<typeof Badge>['variant'];

const STATUS_TONE: Record<FeedbackStatus, StatusTone> = {
  NEW: 'warning',
  REVIEWED: 'info',
  RESOLVED: 'success',
};

const TYPE_VARIANT: Record<FeedbackType, BadgeVariant> = {
  BUG: 'destructive',
  SUGGESTION: 'default',
  OTHER: 'secondary',
};

const TYPE_LABEL_KEY = {
  BUG: 'common:feedback.typeBug',
  SUGGESTION: 'feedback.typeSuggestion',
  OTHER: 'common:feedback.typeOther',
} as const;

const FeedbackTypeBadge = ({ type }: { type: FeedbackType }) => {
  const { t } = useTranslation(['admin', 'common']);
  return <Badge variant={TYPE_VARIANT[type]}>{t(TYPE_LABEL_KEY[type])}</Badge>;
};

const useSenderName = () => {
  const { t } = useTranslation('admin');
  return useCallback(
    (feedback: Feedback) =>
      feedback.user?.name || feedback.email || t('feedback.anonymous'),
    [t],
  );
};

/** The eye button of a row and the dialog it opens. */
const FeedbackDetailDialog = ({
  feedback,
  onStatusChange,
}: {
  feedback: Feedback;
  onStatusChange: (id: string, status: string) => void;
}) => {
  const { t } = useTranslation(['admin', 'common']);
  const { formatDateTime } = useDateFormat();
  const senderName = useSenderName();
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          aria-label={t('common:actions.view')}
        >
          <Eye className="size-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FeedbackTypeBadge type={feedback.type} />
            {feedback.subject}
          </DialogTitle>
          <DialogDescription>
            {t('feedback.fromLine', {
              sender: senderName(feedback),
              date: formatDateTime(feedback.createdAt),
            })}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <h4 className="mb-2 font-medium">{t('feedback.messageLabel')}</h4>
            <p className="text-sm whitespace-pre-wrap text-muted-foreground">
              {feedback.message}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm">{t('feedback.statusLabel')}</span>
            <Select
              value={feedback.status}
              onValueChange={value => onStatusChange(feedback.id, value)}
            >
              <SelectTrigger className="w-[150px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUSES.map(status => (
                  <SelectItem key={status} value={status}>
                    {t(`feedback.statuses.${status}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

/** Sortable column ids are the API's sort fields. */
const useFeedbackColumns = (
  onStatusChange: (id: string, status: string) => void,
) => {
  const { t } = useTranslation(['admin', 'common']);
  const { formatDate } = useDateFormat();
  const senderName = useSenderName();
  return useMemo<DataTableColumn<Feedback>[]>(
    () => [
      {
        id: 'type',
        header: t('table.type'),
        enableSorting: true,
        cell: ({ row }) => <FeedbackTypeBadge type={row.type} />,
      },
      {
        id: 'status',
        header: t('table.status'),
        enableSorting: true,
        cell: ({ row }) => (
          <StatusPill size="sm" tone={STATUS_TONE[row.status]}>
            {t(`feedback.statuses.${row.status}`)}
          </StatusPill>
        ),
      },
      {
        id: 'subject',
        header: t('table.subject'),
        enableSorting: true,
        meta: { cellClassName: 'max-w-xs' },
        cell: ({ row }) => (
          <span className="block truncate" title={row.subject}>
            {row.subject}
          </span>
        ),
      },
      {
        id: 'from',
        header: t('table.from'),
        cell: ({ row }) => senderName(row),
      },
      {
        id: 'createdAt',
        header: t('table.date'),
        enableSorting: true,
        sortDescFirst: true,
        cell: ({ row }) => formatDate(row.createdAt),
      },
      {
        id: 'actions',
        header: <span className="sr-only">{t('common:actions.actions')}</span>,
        meta: { align: 'right' },
        cell: ({ row }) => (
          <FeedbackDetailDialog
            feedback={row}
            onStatusChange={onStatusChange}
          />
        ),
      },
    ],
    [t, formatDate, senderName, onStatusChange],
  );
};

const FeedbackManagementPage: React.FC = () => {
  const { t } = useTranslation(['admin', 'common']);
  const isAdmin = useIsAdmin();
  const [typeFilter, setTypeFilter] = useState(ALL);
  const [statusFilter, setStatusFilter] = useState(ALL);
  const [page, setPage] = useState(1);
  const [sorting, setSorting] = useState<SortingState>(DEFAULT_SORTING);

  const offset = (page - 1) * PAGE_SIZE;
  const { data, isLoading, isFetching, refetch } = useAllFeedback(
    {
      type: typeFilter === ALL ? undefined : typeFilter,
      status: statusFilter === ALL ? undefined : statusFilter,
      sort: sorting[0]?.id as FeedbackSort | undefined,
      order: sorting[0] && (sorting[0].desc ? 'desc' : 'asc'),
      limit: PAGE_SIZE,
      offset,
    },
    { enabled: isAdmin },
  );
  const { mutate: updateStatus } = useUpdateFeedbackStatus();
  const handleStatusChange = useCallback(
    (id: string, status: string) => updateStatus({ id, status }),
    [updateStatus],
  );

  // The server filters, sorts and paginates; the table reflects that state.
  const columns = useFeedbackColumns(handleStatusChange);
  const table = useDataTable({
    data: data?.feedbacks,
    columns,
    getRowId: feedback => feedback.id,
    features: { sorting: true, pagination: { pageSize: PAGE_SIZE } },
    manualSorting: true,
    manualPagination: true,
    rowCount: data?.total,
    state: {
      sorting,
      pagination: { pageIndex: page - 1, pageSize: PAGE_SIZE },
    },
    onSortingChange: next => {
      setSorting(next);
      setPage(1);
    },
    onPaginationChange: ({ pageIndex }) => setPage(pageIndex + 1),
  });

  if (!isAdmin) {
    return (
      <Card>
        <CardContent className="p-6">
          <p>{t('accessDenied')}</p>
        </CardContent>
      </Card>
    );
  }

  const isFiltered = typeFilter !== ALL || statusFilter !== ALL;
  const clearFilters = () => {
    setTypeFilter(ALL);
    setStatusFilter(ALL);
    setPage(1);
  };
  const changeFilter = (setFilter: (value: string) => void) => {
    return (value: string) => {
      setFilter(value);
      setPage(1);
    };
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            {t('feedback.title')}
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              disabled={isFetching}
            >
              <RefreshCw
                className={cn('mr-2 size-4', isFetching && 'animate-spin')}
              />
              {t('common:actions.refresh')}
            </Button>
          </CardTitle>
          <CardDescription>{t('feedback.description')}</CardDescription>
        </CardHeader>
        <CardContent>
          <DataTable
            table={table}
            isLoading={isLoading}
            emptyState={
              <InlineEmptyState
                icon={<MessageSquare />}
                message={
                  isFiltered ? t('common:table.noMatches') : t('feedback.empty')
                }
              >
                {isFiltered && (
                  <Button variant="outline" size="sm" onClick={clearFilters}>
                    {t('common:table.clearFilters')}
                  </Button>
                )}
              </InlineEmptyState>
            }
            footer={
              data &&
              data.total > 0 && (
                <p className="text-sm text-muted-foreground">
                  {t('feedback.showing', {
                    from: offset + 1,
                    to: Math.min(offset + PAGE_SIZE, data.total),
                    total: data.total,
                  })}
                </p>
              )
            }
            toolbar={
              <>
                <Select
                  value={typeFilter}
                  onValueChange={changeFilter(setTypeFilter)}
                >
                  <SelectTrigger
                    className="w-[180px]"
                    aria-label={t('feedback.filterByType')}
                  >
                    <SelectValue placeholder={t('feedback.filterByType')} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL}>
                      {t('feedback.allTypes')}
                    </SelectItem>
                    {TYPES.map(type => (
                      <SelectItem key={type} value={type}>
                        {t(TYPE_LABEL_KEY[type])}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select
                  value={statusFilter}
                  onValueChange={changeFilter(setStatusFilter)}
                >
                  <SelectTrigger
                    className="w-[180px]"
                    aria-label={t('feedback.filterByStatus')}
                  >
                    <SelectValue placeholder={t('feedback.filterByStatus')} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL}>
                      {t('feedback.allStatuses')}
                    </SelectItem>
                    {STATUSES.map(status => (
                      <SelectItem key={status} value={status}>
                        {t(`feedback.statuses.${status}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </>
            }
          />
        </CardContent>
      </Card>
    </div>
  );
};

export default FeedbackManagementPage;
