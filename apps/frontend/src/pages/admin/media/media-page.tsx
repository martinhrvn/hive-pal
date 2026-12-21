import React, { useMemo, useState } from 'react';
import { Navigate } from 'react-router';
import { useIsAdmin } from '@/hooks/use-is-admin';
import {
  useAdminMediaList,
  useAdminMediaStats,
} from '@/api/hooks/useAdminMedia';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Metric } from '@/components/common/metric';
import { InlineEmptyState } from '@/components/dashboard/empty-state';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DataTable,
  useDataTable,
  type DataTableColumn,
  type SortingState,
} from '@/components/data-table';
import { Badge } from '@/components/ui/badge';
import { useTranslation } from 'react-i18next';
import { useDateFormat } from '@/hooks/use-date-format';
import {
  Camera,
  FileText,
  Mic,
  Image as ImageIcon,
  FolderOpen,
  Eye,
} from 'lucide-react';
import type {
  AdminMediaItem,
  AdminMediaSort,
  AdminMediaType,
} from 'shared-schemas';
import { formatBytes } from './format-bytes';
import { MediaPreviewDialog } from './media-preview-dialog';

type TypeFilter = AdminMediaType | 'all';

const TYPE_ICON: Record<
  AdminMediaType,
  React.ComponentType<{ className?: string }>
> = {
  photo: Camera,
  document: FileText,
  'inspection-audio': Mic,
  'quick-check-photo': ImageIcon,
};

const MEDIA_TYPES = Object.keys(TYPE_ICON) as AdminMediaType[];

const DEFAULT_SORTING: SortingState = [{ id: 'createdAt', desc: true }];

const StatSkeleton = () => <Skeleton className="inline-block h-7 w-20" />;

const Dash = () => <span className="text-muted-foreground">—</span>;

/** Column ids are the API's sort fields. */
const useMediaColumns = (onPreview: (item: AdminMediaItem) => void) => {
  const { t } = useTranslation(['admin', 'common']);
  const { formatDate } = useDateFormat();
  return useMemo<DataTableColumn<AdminMediaItem>[]>(
    () => [
      {
        id: 'type',
        header: t('table.type'),
        accessorFn: item => t(`media.types.${item.type}`),
        cell: ({ row, value }) => {
          const Icon = TYPE_ICON[row.type];
          return (
            <Badge variant="secondary" className="gap-1">
              <Icon className="size-3" />
              {value as string}
            </Badge>
          );
        },
      },
      {
        id: 'fileName',
        header: t('table.file'),
        accessorFn: item => item.fileName,
        meta: { cellClassName: 'max-w-[280px]' },
        cell: ({ row }) => (
          <>
            <div className="truncate font-medium">{row.fileName}</div>
            {row.caption && (
              <div className="truncate text-xs text-muted-foreground">
                {row.caption}
              </div>
            )}
            <div className="text-xs text-muted-foreground">{row.mimeType}</div>
          </>
        ),
      },
      {
        id: 'ownerEmail',
        header: t('table.owner'),
        accessorFn: item => item.ownerEmail,
        meta: { cellClassName: 'text-sm' },
        cell: ({ row }) => row.ownerEmail ?? <Dash />,
      },
      {
        id: 'apiaryName',
        header: t('table.apiary'),
        accessorFn: item => item.apiaryName,
        meta: { cellClassName: 'text-sm' },
        cell: ({ row }) => row.apiaryName ?? <Dash />,
      },
      {
        id: 'fileSize',
        header: t('table.size'),
        accessorFn: item => item.fileSize,
        sortDescFirst: true,
        meta: { align: 'right' },
        cell: ({ row }) => formatBytes(row.fileSize),
      },
      {
        id: 'createdAt',
        header: t('table.uploaded'),
        accessorFn: item => new Date(item.createdAt),
        sortDescFirst: true,
        meta: { cellClassName: 'text-sm' },
        cell: ({ row }) => formatDate(row.createdAt),
      },
      {
        id: 'preview',
        header: <span className="sr-only">{t('common:actions.view')}</span>,
        meta: { align: 'right' },
        cell: ({ row }) => (
          <Button
            variant="ghost"
            size="icon"
            className="size-8"
            aria-label={t('common:actions.view')}
            onClick={() => onPreview(row)}
          >
            <Eye className="size-4" />
          </Button>
        ),
      },
    ],
    [t, formatDate, onPreview],
  );
};

const MediaPage: React.FC = () => {
  const { t } = useTranslation(['admin', 'common']);
  const isAdmin = useIsAdmin();

  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [searchInput, setSearchInput] = useState('');
  // The server searches, so wait for a pause in typing before asking it.
  const search = useDebouncedValue(searchInput.trim());
  const [page, setPage] = useState(1);
  const [sorting, setSorting] = useState<SortingState>(DEFAULT_SORTING);
  const [previewItem, setPreviewItem] = useState<AdminMediaItem | null>(null);
  const pageSize = 50;

  const { data: stats } = useAdminMediaStats();
  const { data: list, isLoading } = useAdminMediaList({
    type: typeFilter === 'all' ? undefined : typeFilter,
    search: search || undefined,
    sort: sorting[0]?.id as AdminMediaSort | undefined,
    order: sorting[0] && (sorting[0].desc ? 'desc' : 'asc'),
    page,
    pageSize,
  });

  // The server searches, sorts and paginates; the table reflects that state.
  const columns = useMediaColumns(setPreviewItem);
  const table = useDataTable({
    data: list?.items,
    columns,
    getRowId: item => `${item.type}-${item.id}`,
    features: { sorting: true, filtering: true, pagination: { pageSize } },
    manualSorting: true,
    manualFiltering: true,
    manualPagination: true,
    rowCount: list?.total,
    state: {
      sorting,
      globalFilter: searchInput,
      pagination: { pageIndex: page - 1, pageSize },
    },
    onGlobalFilterChange: next => {
      setSearchInput(next);
      setPage(1);
    },
    onSortingChange: next => {
      setSorting(next);
      setPage(1);
    },
    onPaginationChange: ({ pageIndex }) => setPage(pageIndex + 1),
  });

  if (!isAdmin) return <Navigate to="/" replace />;

  const isFiltered = typeFilter !== 'all' || searchInput !== '';
  const clearFilters = () => {
    setTypeFilter('all');
    setSearchInput('');
    setPage(1);
  };

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{t('media.title')}</h1>
        <p className="text-muted-foreground">{t('media.description')}</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card className="@container py-5">
          <CardContent>
            <Metric
              size="lg"
              label={t('media.totalFiles')}
              value={stats ? stats.totalCount : <StatSkeleton />}
            />
          </CardContent>
        </Card>
        <Card className="@container py-5">
          <CardContent>
            <Metric
              size="lg"
              label={t('media.spaceUsed')}
              value={stats ? formatBytes(stats.totalSize) : <StatSkeleton />}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">
              {t('media.byType')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-1 text-sm">
              {stats?.byType.map(s => (
                <div key={s.type} className="flex justify-between">
                  <span className="text-muted-foreground">
                    {t(`media.types.${s.type}`)}
                  </span>
                  <span className="font-medium">
                    {t('media.countAndSize', {
                      files: s.count,
                      size: formatBytes(s.totalSize),
                    })}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t('media.files')}</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            table={table}
            isLoading={isLoading}
            searchPlaceholder={t('media.searchPlaceholder')}
            toolbar={
              <Select
                value={typeFilter}
                onValueChange={v => {
                  setTypeFilter(v as TypeFilter);
                  setPage(1);
                }}
              >
                <SelectTrigger
                  className="w-full sm:w-[200px]"
                  aria-label={t('table.type')}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t('media.filters.all')}</SelectItem>
                  {MEDIA_TYPES.map(type => (
                    <SelectItem key={type} value={type}>
                      {t(`media.filters.${type}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            }
            emptyState={
              <InlineEmptyState
                icon={<FolderOpen />}
                message={
                  isFiltered ? t('common:table.noMatches') : t('media.empty')
                }
              >
                {isFiltered && (
                  <Button variant="outline" size="sm" onClick={clearFilters}>
                    {t('common:table.clearFilters')}
                  </Button>
                )}
              </InlineEmptyState>
            }
          />
        </CardContent>
      </Card>

      <MediaPreviewDialog
        item={previewItem}
        onClose={() => setPreviewItem(null)}
      />
    </div>
  );
};

export default MediaPage;
