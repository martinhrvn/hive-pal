import { useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Trans, useTranslation } from 'react-i18next';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { StatusPill, type StatusTone } from '@/components/common/status-pill';
import { DeleteConfirmDialog } from '@/components/common/delete-confirm-dialog';
import { InlineEmptyState } from '@/components/dashboard/empty-state';
import {
  DataTable,
  useDataTable,
  type DataTableColumn,
} from '@/components/data-table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertTriangle,
  Archive,
  Download,
  Loader2,
  Upload,
} from 'lucide-react';
import type { AccountTransferJob } from 'shared-schemas';
import {
  useAccountTransferJobs,
  useDeleteAccountTransferJob,
  useStartExport,
  useStartImport,
} from '@/api/hooks/useAccountTransfer';
import { useDateFormat } from '@/hooks/use-date-format';

const STATUS_TONE: Record<AccountTransferJob['status'], StatusTone> = {
  PENDING: 'neutral',
  RUNNING: 'info',
  COMPLETED: 'success',
  FAILED: 'danger',
};

type TFn = ReturnType<typeof useTranslation<'common'>>['t'];

// Progress while running, the reason a job failed, or that an export's
// download has expired.
const jobDetail = (job: AccountTransferJob, t: TFn): string => {
  if (job.status === 'RUNNING') return job.progress ?? '…';
  if (job.status === 'FAILED') {
    return job.errorMessage ?? t('settings.dataTransfer.failed');
  }
  if (job.type === 'EXPORT' && job.status === 'COMPLETED' && !job.hasResult) {
    return t('settings.dataTransfer.expired');
  }
  return '';
};

const JobActions = ({
  job,
  onSelect,
  onDelete,
}: {
  job: AccountTransferJob;
  onSelect: (job: AccountTransferJob) => void;
  onDelete: (job: AccountTransferJob) => void;
}) => {
  const { t } = useTranslation('common');
  return (
    <div className="space-x-2">
      {job.status === 'COMPLETED' && job.type === 'EXPORT' && job.hasResult && (
        // A plain link hands the file to the browser's download manager: it
        // starts at once, shows progress and streams to disk.
        <Button size="sm" variant="outline" asChild>
          <a href={`/api/account-transfer/jobs/${job.id}/download`} download>
            {t('actions.download')}
          </a>
        </Button>
      )}
      {job.status === 'COMPLETED' &&
        job.type === 'IMPORT' &&
        job.summary !== null && (
          <Button size="sm" variant="outline" onClick={() => onSelect(job)}>
            {t('settings.dataTransfer.viewSummary')}
          </Button>
        )}
      {job.status === 'FAILED' && (
        <Button size="sm" variant="outline" onClick={() => onSelect(job)}>
          {t('settings.dataTransfer.viewError')}
        </Button>
      )}
      {job.status !== 'RUNNING' && (
        <Button size="sm" variant="ghost" onClick={() => onDelete(job)}>
          {t('actions.delete')}
        </Button>
      )}
    </div>
  );
};

const useJobColumns = (
  onSelect: (job: AccountTransferJob) => void,
  onDelete: (job: AccountTransferJob) => void,
) => {
  const { t } = useTranslation('common');
  const { formatDateTime } = useDateFormat();
  return useMemo<DataTableColumn<AccountTransferJob>[]>(
    () => [
      {
        id: 'type',
        header: t('settings.dataTransfer.columns.type'),
        accessorFn: job => t(`settings.dataTransfer.types.${job.type}`),
      },
      {
        id: 'status',
        header: t('settings.dataTransfer.columns.status'),
        accessorFn: job => t(`settings.dataTransfer.statuses.${job.status}`),
        cell: ({ row, value }) => (
          <StatusPill size="sm" tone={STATUS_TONE[row.status]}>
            {value as string}
          </StatusPill>
        ),
      },
      {
        id: 'created',
        header: t('settings.dataTransfer.columns.created'),
        accessorFn: job => new Date(job.createdAt),
        sortDescFirst: true,
        meta: { cellClassName: 'text-sm' },
        cell: ({ row }) => formatDateTime(row.createdAt),
      },
      {
        id: 'progress',
        header: t('settings.dataTransfer.columns.progress'),
        meta: { cellClassName: 'text-sm text-muted-foreground' },
        cell: ({ row }) => jobDetail(row, t),
      },
      {
        id: 'actions',
        header: <span className="sr-only">{t('actions.actions')}</span>,
        meta: { align: 'right' },
        cell: ({ row }) => (
          <JobActions job={row} onSelect={onSelect} onDelete={onDelete} />
        ),
      },
    ],
    [t, formatDateTime, onSelect, onDelete],
  );
};

export const DataTransferPage = () => {
  const { t } = useTranslation('common');
  const jobsQuery = useAccountTransferJobs();
  const startExport = useStartExport();
  const startImport = useStartImport();
  const deleteJob = useDeleteAccountTransferJob();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [confirmImport, setConfirmImport] = useState<File | null>(null);
  const [selectedJob, setSelectedJob] = useState<AccountTransferJob | null>(
    null,
  );
  const [jobToDelete, setJobToDelete] = useState<AccountTransferJob | null>(
    null,
  );

  const jobs = jobsQuery.data ?? [];
  const hasActiveExport = jobs.some(
    j =>
      j.type === 'EXPORT' && (j.status === 'PENDING' || j.status === 'RUNNING'),
  );
  const hasActiveImport = jobs.some(
    j =>
      j.type === 'IMPORT' && (j.status === 'PENDING' || j.status === 'RUNNING'),
  );

  const handleStartExport = async () => {
    try {
      await startExport.mutateAsync();
      toast.success(t('settings.dataTransfer.toasts.exportStarted'), {
        description: t('settings.dataTransfer.toasts.exportStartedDescription'),
      });
    } catch (err) {
      toast.error(t('settings.dataTransfer.toasts.exportFailed'), {
        description: (err as Error).message,
      });
    }
  };

  const handleFilePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) setConfirmImport(file);
    e.target.value = '';
  };

  const handleConfirmImport = async () => {
    if (!confirmImport) return;
    const file = confirmImport;
    setConfirmImport(null);
    try {
      await startImport.mutateAsync(file);
      toast.success(t('settings.dataTransfer.toasts.importStarted'), {
        description: t('settings.dataTransfer.toasts.importStartedDescription'),
      });
    } catch (err) {
      toast.error(t('settings.dataTransfer.toasts.importFailed'), {
        description: (err as Error).message,
      });
    }
  };

  const handleDeleteConfirm = async () => {
    if (!jobToDelete) return;
    try {
      await deleteJob.mutateAsync(jobToDelete.id);
      toast.success(t('settings.dataTransfer.toasts.jobDeleted'));
      setJobToDelete(null);
    } catch (err) {
      toast.error(t('settings.dataTransfer.toasts.deleteFailed'), {
        description: (err as Error).message,
      });
    }
  };

  const columns = useJobColumns(setSelectedJob, setJobToDelete);
  const table = useDataTable({
    data: jobs,
    columns,
    getRowId: job => job.id,
    features: { sorting: true },
  });

  return (
    <div className="container mx-auto p-6 max-w-4xl">
      <div className="mb-6">
        <h1 className="text-3xl font-bold">
          {t('settings.dataTransfer.title')}
        </h1>
        <p className="text-muted-foreground">
          {t('settings.dataTransfer.description')}
        </p>
      </div>

      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Download className="size-5" />
              {t('actions.export')}
            </CardTitle>
            <CardDescription>
              {t('settings.dataTransfer.exportDescription')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              onClick={handleStartExport}
              disabled={hasActiveExport || startExport.isPending}
              className="gap-2"
            >
              {hasActiveExport ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Download className="size-4" />
              )}
              {hasActiveExport
                ? t('settings.dataTransfer.exportInProgress')
                : t('settings.dataTransfer.startExport')}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Upload className="size-5" />
              {t('actions.import')}
            </CardTitle>
            <CardDescription>
              {t('settings.dataTransfer.importDescription')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <input
              ref={fileInputRef}
              type="file"
              accept=".zip,application/zip"
              hidden
              onChange={handleFilePicked}
            />
            <Button
              onClick={() => fileInputRef.current?.click()}
              disabled={hasActiveImport || startImport.isPending}
              variant="outline"
              className="gap-2"
            >
              {hasActiveImport ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Upload className="size-4" />
              )}
              {hasActiveImport
                ? t('settings.dataTransfer.importInProgress')
                : t('settings.dataTransfer.chooseFile')}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t('settings.dataTransfer.recentJobs')}</CardTitle>
            <CardDescription>
              {t('settings.dataTransfer.recentJobsDescription')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <DataTable
              table={table}
              isLoading={jobsQuery.isLoading}
              emptyState={
                <InlineEmptyState
                  icon={<Archive />}
                  message={t('settings.dataTransfer.noJobs')}
                />
              }
            />
          </CardContent>
        </Card>
      </div>

      <Dialog
        open={confirmImport !== null}
        onOpenChange={open => !open && setConfirmImport(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="size-5 text-warning-foreground" />
              {t('settings.dataTransfer.confirmImportTitle')}
            </DialogTitle>
            <DialogDescription>
              <Trans
                t={t}
                i18nKey="settings.dataTransfer.confirmImportDescription"
                values={{ fileName: confirmImport?.name }}
                components={{ bold: <span className="font-medium" /> }}
              />
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmImport(null)}>
              {t('actions.cancel')}
            </Button>
            <Button onClick={handleConfirmImport}>
              {t('settings.dataTransfer.startImport')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <DeleteConfirmDialog
        open={jobToDelete !== null}
        onOpenChange={open => !open && setJobToDelete(null)}
        onConfirm={handleDeleteConfirm}
        isPending={deleteJob.isPending}
        title={t('settings.dataTransfer.deleteTitle')}
        description={t('settings.dataTransfer.deleteConfirm')}
      />

      <Dialog
        open={selectedJob !== null}
        onOpenChange={open => !open && setSelectedJob(null)}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {selectedJob?.status === 'FAILED'
                ? t('settings.dataTransfer.jobError')
                : t('settings.dataTransfer.importSummary')}
            </DialogTitle>
          </DialogHeader>
          {selectedJob?.status === 'FAILED' ? (
            <p className="text-sm">{selectedJob.errorMessage}</p>
          ) : (
            <pre className="max-h-96 overflow-auto rounded-md bg-muted p-3 text-xs">
              {JSON.stringify(selectedJob?.summary, null, 2)}
            </pre>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setSelectedJob(null)}>
              {t('actions.close')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
