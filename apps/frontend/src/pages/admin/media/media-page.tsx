import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { useIsAdmin } from '@/hooks/use-is-admin';
import {
  useAdminMediaList,
  useAdminMediaStats,
} from '@/api/hooks/useAdminMedia';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
  HardDrive,
  Files,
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

const DEFAULT_SORTING: SortingState = [{ id: 'createdAt', desc: true }];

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
  const navigate = useNavigate();

  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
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

  // The server sorts and paginates; the table reflects that state.
  const columns = useMediaColumns(setPreviewItem);
  const table = useDataTable({
    data: list?.items,
    columns,
    getRowId: item => `${item.type}-${item.id}`,
    features: { sorting: true, pagination: { pageSize } },
    manualSorting: true,
    manualPagination: true,
    rowCount: list?.total,
    state: { sorting, pagination: { pageIndex: page - 1, pageSize } },
    onSortingChange: next => {
      setSorting(next);
      setPage(1);
    },
    onPaginationChange: ({ pageIndex }) => setPage(pageIndex + 1),
  });

  React.useEffect(() => {
    if (!isAdmin) navigate('/');
  }, [isAdmin, navigate]);

  if (!isAdmin) return null;

  const totalPages = list ? Math.max(1, Math.ceil(list.total / pageSize)) : 1;

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearch(searchInput.trim());
    setPage(1);
  };

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{t('media.title')}</h1>
        <p className="text-muted-foreground">{t('media.description')}</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              {t('media.totalFiles')}
            </CardTitle>
            <Files className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.totalCount ?? '-'}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              {t('media.spaceUsed')}
            </CardTitle>
            <HardDrive className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {stats ? formatBytes(stats.totalSize) : '-'}
            </div>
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
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div>
              <CardTitle>{t('media.files')}</CardTitle>
              <CardDescription>
                {list
                  ? t('media.listSummary', {
                      total: list.total,
                      page,
                      pages: totalPages,
                    })
                  : ' '}
              </CardDescription>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <form onSubmit={handleSearchSubmit}>
                <Input
                  placeholder={t('media.searchPlaceholder')}
                  value={searchInput}
                  onChange={e => setSearchInput(e.target.value)}
                  className="w-full sm:w-64"
                />
              </form>
              <Select
                value={typeFilter}
                onValueChange={v => {
                  setTypeFilter(v as TypeFilter);
                  setPage(1);
                }}
              >
                <SelectTrigger className="w-full sm:w-[200px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t('media.filters.all')}</SelectItem>
                  <SelectItem value="photo">
                    {t('media.filters.photo')}
                  </SelectItem>
                  <SelectItem value="document">
                    {t('media.filters.document')}
                  </SelectItem>
                  <SelectItem value="inspection-audio">
                    {t('media.filters.inspection-audio')}
                  </SelectItem>
                  <SelectItem value="quick-check-photo">
                    {t('media.filters.quick-check-photo')}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <DataTable
            table={table}
            isLoading={isLoading}
            emptyState={
              <p className="py-8 text-center text-muted-foreground">
                {t('media.empty')}
              </p>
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
