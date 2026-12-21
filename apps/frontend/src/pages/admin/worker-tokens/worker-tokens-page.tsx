import React, { useMemo, useState } from 'react';
import { useIsAdmin } from '@/hooks/use-is-admin';
import {
  useWorkerTokens,
  useCreateWorkerToken,
  useRevokeWorkerToken,
  useWorkerStatus,
} from '@/api/hooks/useWorkerTokens';
import {
  DataTable,
  useDataTable,
  type DataTableColumn,
} from '@/components/data-table';
import { DeleteConfirmDialog } from '@/components/common/delete-confirm-dialog';
import { StatusPill } from '@/components/common/status-pill';
import { InlineEmptyState } from '@/components/dashboard/empty-state';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useTranslation } from 'react-i18next';
import { useDateFormat } from '@/hooks/use-date-format';
import { Trash2, Plus, RefreshCw, Copy, Check, KeyRound } from 'lucide-react';
import { toast } from 'sonner';
import { WorkerToken } from 'shared-schemas';
import { cn } from '@/lib/utils';
import { formatRelativeTime } from '@/utils/relative-time';

const isWorkerOnline = (lastSeenAt: string | Date | null): boolean => {
  if (!lastSeenAt) return false;
  const last = new Date(lastSeenAt).getTime();
  return Date.now() - last < 2 * 60 * 1000;
};

type TokenState = 'revoked' | 'online' | 'idle';

const tokenState = (token: WorkerToken): TokenState => {
  if (token.revokedAt) return 'revoked';
  return isWorkerOnline(token.lastSeenAt) ? 'online' : 'idle';
};

const TokenStatePill = ({ state }: { state: TokenState }) => {
  const { t } = useTranslation('admin');
  if (state === 'revoked') {
    return (
      <StatusPill size="sm" tone="danger">
        {t('workerTokens.revoked')}
      </StatusPill>
    );
  }
  if (state === 'online') {
    return (
      <StatusPill size="sm" tone="success">
        <span aria-hidden className="size-2 rounded-full bg-success" />
        {t('workerTokens.online')}
      </StatusPill>
    );
  }
  return <StatusPill size="sm">{t('workerTokens.idle')}</StatusPill>;
};

const useWorkerTokenColumns = (onRevoke: (token: WorkerToken) => void) => {
  const { t, i18n } = useTranslation(['admin', 'common']);
  const { formatDate, formatDateTime } = useDateFormat();
  const { language } = i18n;
  return useMemo<DataTableColumn<WorkerToken>[]>(
    () => [
      {
        id: 'name',
        header: t('table.name'),
        accessorFn: token => token.name,
        meta: { cellClassName: 'font-medium' },
      },
      {
        id: 'prefix',
        header: t('table.prefix'),
        accessorFn: token => token.prefix,
        meta: { cellClassName: 'font-mono text-xs' },
        cell: ({ row }) =>
          t('workerTokens.prefixValue', { prefix: row.prefix }),
      },
      {
        id: 'created',
        header: t('table.created'),
        accessorFn: token => new Date(token.createdAt),
        cell: ({ row }) => formatDate(row.createdAt),
      },
      {
        id: 'lastSeen',
        header: t('table.lastSeen'),
        accessorFn: token =>
          token.lastSeenAt ? new Date(token.lastSeenAt) : null,
        sortDescFirst: true,
        cell: ({ row }) =>
          row.lastSeenAt ? (
            <span title={formatDateTime(row.lastSeenAt)}>
              {formatRelativeTime(row.lastSeenAt, language)}
            </span>
          ) : (
            <span className="text-muted-foreground">
              {t('workerTokens.never')}
            </span>
          ),
      },
      {
        id: 'status',
        header: t('table.status'),
        accessorFn: token => tokenState(token),
        cell: ({ row }) => <TokenStatePill state={tokenState(row)} />,
      },
      {
        id: 'actions',
        header: <span className="sr-only">{t('common:actions.actions')}</span>,
        meta: { align: 'right' },
        cell: ({ row }) =>
          !row.revokedAt && (
            <Button
              variant="ghost"
              size="sm"
              className="text-destructive"
              onClick={() => onRevoke(row)}
              aria-label={t('workerTokens.revoke')}
              title={t('workerTokens.revoke')}
            >
              <Trash2 className="size-4" />
            </Button>
          ),
      },
    ],
    [t, language, formatDate, formatDateTime, onRevoke],
  );
};

/** Asks for a name, then shows the new token once so it can be copied. */
const CreateTokenDialog = ({ onClose }: { onClose: () => void }) => {
  const { t } = useTranslation(['admin', 'common']);
  const createMutation = useCreateWorkerToken();
  const [name, setName] = useState('');
  const [createdToken, setCreatedToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleSubmit = (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || createMutation.isPending) return;
    // The hook shows the error toast; the dialog stays open to retry.
    createMutation.mutate(
      { name: trimmed },
      { onSuccess: result => setCreatedToken(result.token) },
    );
  };

  const handleCopy = () => {
    if (!createdToken) return;
    navigator.clipboard.writeText(createdToken).then(
      () => {
        setCopied(true);
        toast.success(t('workerTokens.copied'));
      },
      () => toast.error(t('common:messages.errorOccurred')),
    );
  };

  return (
    <Dialog open onOpenChange={open => !open && onClose()}>
      <DialogContent>
        {createdToken ? (
          <>
            <DialogHeader>
              <DialogTitle>{t('workerTokens.createdTitle')}</DialogTitle>
              <DialogDescription>
                {t('workerTokens.createdDescription')}
              </DialogDescription>
            </DialogHeader>
            <div className="flex items-center gap-2 rounded-md bg-muted p-3 font-mono text-sm break-all">
              <span className="flex-1">{createdToken}</span>
              <Button
                variant="outline"
                size="sm"
                onClick={handleCopy}
                aria-label={t('workerTokens.copy')}
                title={t('workerTokens.copy')}
              >
                {copied ? (
                  <Check className="size-4" />
                ) : (
                  <Copy className="size-4" />
                )}
              </Button>
            </div>
            <DialogFooter>
              <Button onClick={onClose}>{t('workerTokens.done')}</Button>
            </DialogFooter>
          </>
        ) : (
          <form onSubmit={handleSubmit} className="grid gap-4">
            <DialogHeader>
              <DialogTitle>{t('workerTokens.newTitle')}</DialogTitle>
              <DialogDescription>
                {t('workerTokens.newDescription')}
              </DialogDescription>
            </DialogHeader>
            <Input
              placeholder={t('workerTokens.namePlaceholder')}
              aria-label={t('table.name')}
              value={name}
              onChange={e => setName(e.target.value)}
              autoFocus
            />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                disabled={createMutation.isPending}
              >
                {t('common:actions.cancel')}
              </Button>
              <Button
                type="submit"
                disabled={!name.trim() || createMutation.isPending}
              >
                {t('common:actions.create')}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
};

const WorkerTokensPage: React.FC = () => {
  const { t, i18n } = useTranslation(['admin', 'common']);
  const isAdmin = useIsAdmin();
  const {
    data: tokens = [],
    isLoading,
    isFetching,
    refetch,
  } = useWorkerTokens();
  const { data: status } = useWorkerStatus();
  const revokeMutation = useRevokeWorkerToken();
  const [createOpen, setCreateOpen] = useState(false);
  const [tokenToRevoke, setTokenToRevoke] = useState<WorkerToken | null>(null);

  const columns = useWorkerTokenColumns(setTokenToRevoke);
  const table = useDataTable({
    data: tokens,
    columns,
    getRowId: token => token.id,
    features: { sorting: true },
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

  const handleRevokeConfirm = () => {
    if (!tokenToRevoke) return;
    revokeMutation.mutate(tokenToRevoke.id, {
      onSuccess: () => setTokenToRevoke(null),
    });
  };

  const lastSeen =
    status?.lastSeen && formatRelativeTime(status.lastSeen, i18n.language);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>{t('workerTokens.title')}</span>
            <div className="flex items-center gap-2">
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
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="mr-2 size-4" />
                {t('workerTokens.newToken')}
              </Button>
            </div>
          </CardTitle>
          <CardDescription>
            {t('workerTokens.description')}{' '}
            {status && (
              <span className="mt-1 block">
                <span
                  aria-hidden
                  className={cn(
                    'mr-2 inline-block size-2 rounded-full',
                    status.workersOnline > 0
                      ? 'bg-success'
                      : 'bg-muted-foreground/60',
                  )}
                />
                {status.workersOnline > 0
                  ? t('workerTokens.workersOnline', {
                      count: status.workersOnline,
                    })
                  : t('workerTokens.noWorkersOnline')}
                {lastSeen && (
                  <span className="text-muted-foreground">
                    {' '}
                    {t('workerTokens.lastSeenAgo', { time: lastSeen })}
                  </span>
                )}
              </span>
            )}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DataTable
            table={table}
            isLoading={isLoading}
            emptyState={
              <InlineEmptyState
                icon={<KeyRound />}
                message={t('workerTokens.empty')}
              >
                <Button size="sm" onClick={() => setCreateOpen(true)}>
                  <Plus className="mr-2 size-4" />
                  {t('workerTokens.newToken')}
                </Button>
              </InlineEmptyState>
            }
          />
        </CardContent>
      </Card>

      {createOpen && <CreateTokenDialog onClose={() => setCreateOpen(false)} />}

      <DeleteConfirmDialog
        open={tokenToRevoke !== null}
        onOpenChange={open => !open && setTokenToRevoke(null)}
        onConfirm={handleRevokeConfirm}
        isPending={revokeMutation.isPending}
        title={t('workerTokens.revokeTitle')}
        description={t('workerTokens.revokeDescription', {
          name: tokenToRevoke?.name,
        })}
        confirmLabel={t('workerTokens.revoke')}
        pendingLabel={t('workerTokens.revoke')}
      />
    </div>
  );
};

export default WorkerTokensPage;
