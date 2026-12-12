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
import { Badge } from '@/components/ui/badge';
import { formatDistanceToNow } from 'date-fns';
import { useTranslation } from 'react-i18next';
import { useDateFormat } from '@/hooks/use-date-format';
import { Trash2, Plus, RefreshCw, Copy, Check } from 'lucide-react';
import { toast } from 'sonner';
import { WorkerToken } from 'shared-schemas';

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

const TokenStateBadge = ({ state }: { state: TokenState }) => {
  const { t } = useTranslation('admin');
  if (state === 'revoked') {
    return <Badge variant="destructive">{t('workerTokens.revoked')}</Badge>;
  }
  if (state === 'online') {
    return (
      <Badge>
        <span className="mr-1 inline-block size-2 rounded-full bg-success" />
        {t('workerTokens.online')}
      </Badge>
    );
  }
  return <Badge variant="secondary">{t('workerTokens.idle')}</Badge>;
};

const useWorkerTokenColumns = (
  onRevoke: (id: string) => void,
  isRevoking: boolean,
) => {
  const { t } = useTranslation(['admin', 'common']);
  const { formatDate } = useDateFormat();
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
            <span title={new Date(row.lastSeenAt).toISOString()}>
              {formatDistanceToNow(new Date(row.lastSeenAt), {
                addSuffix: true,
              })}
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
        cell: ({ row }) => <TokenStateBadge state={tokenState(row)} />,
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
              onClick={() => onRevoke(row.id)}
              disabled={isRevoking}
              aria-label={t('workerTokens.revoke')}
              title={t('workerTokens.revoke')}
            >
              <Trash2 className="size-4" />
            </Button>
          ),
      },
    ],
    [t, formatDate, onRevoke, isRevoking],
  );
};

const WorkerTokensPage: React.FC = () => {
  const { t } = useTranslation(['admin', 'common']);
  const isAdmin = useIsAdmin();
  const { data: tokens = [], isLoading, refetch } = useWorkerTokens();
  const { data: status } = useWorkerStatus();
  const createMutation = useCreateWorkerToken();
  const revokeMutation = useRevokeWorkerToken();

  const columns = useWorkerTokenColumns(
    revokeMutation.mutate,
    revokeMutation.isPending,
  );
  const table = useDataTable({
    data: tokens,
    columns,
    getRowId: token => token.id,
    features: { sorting: true },
  });

  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [createdToken, setCreatedToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  if (!isAdmin) {
    return (
      <Card>
        <CardContent className="p-6">
          <p>{t('accessDenied')}</p>
        </CardContent>
      </Card>
    );
  }

  const handleCreate = async () => {
    if (!name.trim()) return;
    const result = await createMutation.mutateAsync({ name: name.trim() });
    setCreatedToken(result.token);
    setName('');
  };

  const handleCloseCreated = () => {
    setCreatedToken(null);
    setCopied(false);
    setCreateOpen(false);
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
                disabled={isLoading}
              >
                <RefreshCw
                  className={`size-4 mr-2 ${isLoading ? 'animate-spin' : ''}`}
                />
                {t('common:actions.refresh')}
              </Button>
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="size-4 mr-2" />
                {t('workerTokens.newToken')}
              </Button>
            </div>
          </CardTitle>
          <CardDescription>
            {t('workerTokens.description')}{' '}
            {status && (
              <span className="block mt-1">
                <span
                  className={`inline-block size-2 rounded-full mr-2 ${
                    status.workersOnline > 0
                      ? 'bg-success'
                      : 'bg-muted-foreground/60'
                  }`}
                />
                {status.workersOnline > 0
                  ? t('workerTokens.workersOnline', {
                      count: status.workersOnline,
                    })
                  : t('workerTokens.noWorkersOnline')}
                {status.lastSeen && (
                  <span className="text-muted-foreground">
                    {' '}
                    {t('workerTokens.lastSeenAgo', {
                      time: formatDistanceToNow(new Date(status.lastSeen), {
                        addSuffix: true,
                      }),
                    })}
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
              <p className="py-8 text-center text-muted-foreground">
                {t('workerTokens.empty')}
              </p>
            }
          />
        </CardContent>
      </Card>

      <Dialog
        open={createOpen}
        onOpenChange={open => {
          if (!open) handleCloseCreated();
          setCreateOpen(open);
        }}
      >
        <DialogContent>
          {createdToken ? (
            <>
              <DialogHeader>
                <DialogTitle>{t('workerTokens.createdTitle')}</DialogTitle>
                <DialogDescription>
                  {t('workerTokens.createdDescription')}
                </DialogDescription>
              </DialogHeader>
              <div className="flex items-center gap-2 p-3 rounded-md bg-muted font-mono text-sm break-all">
                <span className="flex-1">{createdToken}</span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleCopy}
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
                <Button onClick={handleCloseCreated}>
                  {t('workerTokens.done')}
                </Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle>{t('workerTokens.newTitle')}</DialogTitle>
                <DialogDescription>
                  {t('workerTokens.newDescription')}
                </DialogDescription>
              </DialogHeader>
              <Input
                placeholder={t('workerTokens.namePlaceholder')}
                value={name}
                onChange={e => setName(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter' && name.trim()) handleCreate();
                }}
                autoFocus
              />
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setCreateOpen(false)}
                  disabled={createMutation.isPending}
                >
                  {t('common:actions.cancel')}
                </Button>
                <Button
                  onClick={handleCreate}
                  disabled={!name.trim() || createMutation.isPending}
                >
                  {t('common:actions.create')}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default WorkerTokensPage;
