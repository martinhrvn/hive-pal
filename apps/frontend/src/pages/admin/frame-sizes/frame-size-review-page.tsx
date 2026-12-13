import React, { useMemo, useState } from 'react';
import { useIsAdmin } from '@/hooks/use-is-admin';
import {
  useAdminFrameSizes,
  useApproveFrameSize,
  useRejectFrameSize,
  useDeleteFrameSize,
  useUpdateFrameSize,
} from '@/api/hooks/useFrameSizes';
import {
  DataTable,
  useDataTable,
  type DataTableColumn,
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
import { useTranslation } from 'react-i18next';
import { useDateFormat } from '@/hooks/use-date-format';
import { Check, X, Trash2, RefreshCw, Pencil } from 'lucide-react';
import { FrameSize, FrameSizeStatus, UpdateFrameSizeDto } from 'shared-schemas';
import { FrameSizeEditDialog } from '@/components/frame-size-edit-dialog';
import { FrameSizeStatusBadge } from '@/components/common/frame-size-status-badge';

interface PendingFrameSizesTableProps {
  sizes: FrameSize[];
  isLoading: boolean;
  onEdit: (frameSize: FrameSize) => void;
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
  /** Id of the size an approve or reject request is running for. */
  busyId?: string;
}

const usePendingColumns = ({
  onEdit,
  onApprove,
  onReject,
  busyId,
}: Omit<PendingFrameSizesTableProps, 'sizes' | 'isLoading'>) => {
  const { t } = useTranslation(['admin', 'common']);
  const { formatDate } = useDateFormat();
  return useMemo<DataTableColumn<FrameSize>[]>(
    () => [
      {
        id: 'name',
        header: t('table.name'),
        accessorFn: size => size.name,
        meta: { cellClassName: 'font-medium' },
      },
      {
        id: 'width',
        header: t('table.widthMm'),
        accessorFn: size => size.width,
        meta: { align: 'right' },
      },
      {
        id: 'height',
        header: t('table.heightMm'),
        accessorFn: size => size.height,
        meta: { align: 'right' },
      },
      {
        id: 'depth',
        header: t('table.depthMm'),
        accessorFn: size => size.depth,
        meta: { align: 'right' },
      },
      {
        id: 'submitted',
        header: t('table.submitted'),
        accessorFn: size => new Date(size.createdAt),
        sortDescFirst: true,
        cell: ({ row }) => formatDate(row.createdAt),
      },
      {
        id: 'actions',
        header: <span className="sr-only">{t('common:actions.actions')}</span>,
        cell: ({ row }) => (
          <div className="flex justify-end gap-2">
            {!row.isBuiltIn && (
              <Button
                variant="outline"
                size="sm"
                data-test="edit-frame-size"
                onClick={() => onEdit(row)}
              >
                <Pencil className="mr-1 size-4" />
                {t('common:actions.edit')}
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => onApprove(row.id)}
              disabled={busyId === row.id}
            >
              <Check className="mr-1 size-4" />
              {t('frameSizes.approve')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onReject(row.id)}
              disabled={busyId === row.id}
            >
              <X className="mr-1 size-4" />
              {t('frameSizes.reject')}
            </Button>
          </div>
        ),
      },
    ],
    [t, formatDate, onEdit, onApprove, onReject, busyId],
  );
};

const PendingFrameSizesTable = ({
  sizes,
  isLoading,
  ...handlers
}: PendingFrameSizesTableProps) => {
  const { t } = useTranslation('admin');
  const columns = usePendingColumns(handlers);
  const table = useDataTable({
    data: sizes,
    columns,
    getRowId: size => size.id,
    features: { sorting: true },
  });
  return (
    <DataTable
      table={table}
      isLoading={isLoading}
      emptyState={
        <p className="py-8 text-center text-muted-foreground">
          {t('frameSizes.noPending')}
        </p>
      }
    />
  );
};

interface AllFrameSizesTableProps {
  sizes: FrameSize[];
  isLoading: boolean;
  onEdit: (frameSize: FrameSize) => void;
  onDelete: (id: string) => void;
  deletingId?: string;
}

const useAllColumns = ({
  onEdit,
  onDelete,
  deletingId,
}: Omit<AllFrameSizesTableProps, 'sizes' | 'isLoading'>) => {
  const { t } = useTranslation(['admin', 'common']);
  return useMemo<DataTableColumn<FrameSize>[]>(
    () => [
      {
        id: 'name',
        header: t('table.name'),
        accessorFn: size => size.name,
        meta: { cellClassName: 'font-medium' },
      },
      {
        id: 'dimensions',
        header: t('table.dimensionsMm'),
        cell: ({ row }) =>
          t('frameSizes.dimensions', {
            width: row.width,
            height: row.height,
            depth: row.depth,
          }),
      },
      {
        id: 'source',
        header: t('table.source'),
        accessorFn: size =>
          size.isBuiltIn ? t('frameSizes.builtIn') : t('frameSizes.community'),
        cell: ({ row, value }) => (
          <Badge variant={row.isBuiltIn ? 'outline' : 'secondary'}>
            {value as string}
          </Badge>
        ),
      },
      {
        id: 'status',
        header: t('table.status'),
        accessorFn: size => size.status,
        enableGlobalFilter: false,
        cell: ({ row }) => <FrameSizeStatusBadge status={row.status} />,
      },
      {
        id: 'actions',
        header: <span className="sr-only">{t('common:actions.actions')}</span>,
        cell: ({ row }) =>
          !row.isBuiltIn && (
            <div className="flex justify-end gap-1">
              <Button
                variant="ghost"
                size="sm"
                aria-label={t('common:actions.edit')}
                data-test="edit-frame-size"
                onClick={() => onEdit(row)}
              >
                <Pencil className="size-4" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="text-destructive"
                aria-label={t('common:actions.delete')}
                onClick={() => onDelete(row.id)}
                disabled={deletingId === row.id}
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
          ),
      },
    ],
    [t, onEdit, onDelete, deletingId],
  );
};

const AllFrameSizesTable = ({
  sizes,
  isLoading,
  ...handlers
}: AllFrameSizesTableProps) => {
  const { t } = useTranslation('admin');
  const columns = useAllColumns(handlers);
  const table = useDataTable({
    data: sizes,
    columns,
    getRowId: size => size.id,
    features: { sorting: true, filtering: true },
  });
  return (
    <DataTable
      table={table}
      isLoading={isLoading}
      emptyState={
        <p className="py-8 text-center text-muted-foreground">
          {t('frameSizes.empty')}
        </p>
      }
    />
  );
};

const FrameSizeReviewPage: React.FC = () => {
  const { t } = useTranslation(['admin', 'common']);
  const isAdmin = useIsAdmin();
  const {
    data: frameSizes = [],
    isLoading,
    isFetching,
    refetch,
  } = useAdminFrameSizes();
  const approveMutation = useApproveFrameSize();
  const rejectMutation = useRejectFrameSize();
  const deleteMutation = useDeleteFrameSize();
  const updateMutation = useUpdateFrameSize();
  const [editing, setEditing] = useState<FrameSize | null>(null);

  const handleSave = async (id: string, data: UpdateFrameSizeDto) => {
    await updateMutation.mutateAsync({ id, data });
  };

  if (!isAdmin) {
    return (
      <Card>
        <CardContent className="p-6">
          <p>{t('accessDenied')}</p>
        </CardContent>
      </Card>
    );
  }

  const pendingSizes = frameSizes.filter(
    (fs: FrameSize) => fs.status === FrameSizeStatus.PENDING,
  );
  const otherSizes = frameSizes.filter(
    (fs: FrameSize) => fs.status !== FrameSizeStatus.PENDING,
  );
  const approvingId = approveMutation.isPending
    ? approveMutation.variables
    : undefined;
  const rejectingId = rejectMutation.isPending
    ? rejectMutation.variables
    : undefined;
  const deletingId = deleteMutation.isPending
    ? deleteMutation.variables
    : undefined;

  return (
    <div className="space-y-6">
      {/* Pending Submissions */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            {t('frameSizes.pendingTitle')}
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              disabled={isFetching}
            >
              <RefreshCw
                className={`mr-2 size-4 ${isFetching ? 'animate-spin' : ''}`}
              />
              {t('common:actions.refresh')}
            </Button>
          </CardTitle>
          <CardDescription>
            {t('frameSizes.pendingDescription')}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <PendingFrameSizesTable
            sizes={pendingSizes}
            isLoading={isLoading}
            onEdit={setEditing}
            onApprove={approveMutation.mutate}
            onReject={rejectMutation.mutate}
            busyId={approvingId ?? rejectingId}
          />
        </CardContent>
      </Card>

      {/* All Frame Sizes */}
      <Card>
        <CardHeader>
          <CardTitle>{t('frameSizes.allTitle')}</CardTitle>
          <CardDescription>{t('frameSizes.allDescription')}</CardDescription>
        </CardHeader>
        <CardContent>
          <AllFrameSizesTable
            sizes={otherSizes}
            isLoading={isLoading}
            onEdit={setEditing}
            onDelete={deleteMutation.mutate}
            deletingId={deletingId}
          />
        </CardContent>
      </Card>

      {editing ? (
        <FrameSizeEditDialog
          key={editing.id}
          frameSize={editing}
          onClose={() => setEditing(null)}
          onSave={handleSave}
        />
      ) : null}
    </div>
  );
};

export default FrameSizeReviewPage;
