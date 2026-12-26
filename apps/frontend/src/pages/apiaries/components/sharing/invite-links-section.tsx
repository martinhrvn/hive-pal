import { useState } from 'react';
import { Check, Copy, Link2, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import type { ApiaryInviteResponse } from 'shared-schemas';
import { useApiaryInvites, useRevokeApiaryInvite } from '@/api/hooks';
import { DeleteConfirmDialog } from '@/components/common/delete-confirm-dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useDateFormat } from '@/hooks/use-date-format';
import { CreateInviteDialog } from './create-invite-dialog';
import { RolePill } from './role-pill';
import { SharingListError, SharingListSkeleton } from './sharing-list';

const InviteRow = ({
  invite,
  onRevoke,
}: {
  invite: ApiaryInviteResponse;
  onRevoke: () => void;
}) => {
  const { t } = useTranslation('apiary');
  const { formatDate } = useDateFormat();
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/join/${invite.token}`,
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(t('sharing.inviteLinks.copyFailed'));
    }
  };

  return (
    <li className="flex items-center justify-between gap-2 rounded-md bg-muted/50 p-3">
      <div className="flex min-w-0 items-center gap-2">
        <Link2 className="size-4 shrink-0 text-muted-foreground" />
        <RolePill role={invite.role} />
        <span className="text-xs text-muted-foreground">
          {formatDate(invite.createdAt)}
        </span>
      </div>
      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="icon"
          className="size-8"
          aria-label={t('sharing.inviteLinks.copy')}
          title={t('sharing.inviteLinks.copy')}
          onClick={handleCopy}
        >
          {copied ? (
            <Check className="size-4 text-success" />
          ) : (
            <Copy className="size-4" />
          )}
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="size-8 text-destructive-foreground"
          aria-label={t('sharing.inviteLinks.revoke')}
          title={t('sharing.inviteLinks.revoke')}
          onClick={onRevoke}
        >
          <Trash2 className="size-4" />
        </Button>
      </div>
    </li>
  );
};

const InviteList = ({
  apiaryId,
  onRevoke,
}: {
  apiaryId: string;
  onRevoke: (inviteId: string) => void;
}) => {
  const { t } = useTranslation('apiary');
  const { data: invites, isPending, refetch } = useApiaryInvites(apiaryId);

  if (isPending) return <SharingListSkeleton />;
  if (!invites) {
    return (
      <SharingListError
        message={t('sharing.inviteLinks.loadFailed')}
        onRetry={() => void refetch()}
      />
    );
  }
  if (invites.length === 0) {
    return (
      <p className="py-4 text-center text-sm text-muted-foreground">
        {t('sharing.inviteLinks.empty')}
      </p>
    );
  }
  return (
    <ul className="space-y-2">
      {invites.map(invite => (
        <InviteRow
          key={invite.id}
          invite={invite}
          onRevoke={() => onRevoke(invite.id)}
        />
      ))}
    </ul>
  );
};

export const InviteLinksSection = ({ apiaryId }: { apiaryId: string }) => {
  const { t } = useTranslation('apiary');
  const { mutate: revokeInvite, isPending } = useRevokeApiaryInvite();
  const [revokingId, setRevokingId] = useState<string | null>(null);

  const handleRevoke = () => {
    if (!revokingId) return;
    revokeInvite(
      { apiaryId, inviteId: revokingId },
      {
        onSuccess: () => setRevokingId(null),
        onError: () => toast.error(t('sharing.inviteLinks.revokeFailed')),
      },
    );
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-lg">
          {t('sharing.inviteLinks.title')}
        </CardTitle>
        <CreateInviteDialog apiaryId={apiaryId} />
      </CardHeader>
      <CardContent>
        <InviteList apiaryId={apiaryId} onRevoke={setRevokingId} />
      </CardContent>
      <DeleteConfirmDialog
        open={revokingId !== null}
        onOpenChange={open => !open && setRevokingId(null)}
        onConfirm={handleRevoke}
        isPending={isPending}
        title={t('sharing.inviteLinks.revokeTitle')}
        description={t('sharing.inviteLinks.revokeDescription')}
        confirmLabel={t('sharing.inviteLinks.revoke')}
        pendingLabel={t('sharing.inviteLinks.revoking')}
      />
    </Card>
  );
};
