import { useState } from 'react';
import { Trash2, UserCheck, UserX } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import type { ApiaryMemberResponse, UpdateApiaryMember } from 'shared-schemas';
import {
  useApiaryMembers,
  useRemoveApiaryMember,
  useUpdateApiaryMember,
} from '@/api/hooks';
import { DeleteConfirmDialog } from '@/components/common/delete-confirm-dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { RolePill } from './role-pill';
import { RoleSelect } from './role-select';
import { SharingListError, SharingListSkeleton } from './sharing-list';

const memberName = (member: ApiaryMemberResponse) =>
  member.userName || member.userEmail;

const MemberIdentity = ({ member }: { member: ApiaryMemberResponse }) => (
  <div className="min-w-0">
    <p className="truncate text-sm font-medium">{memberName(member)}</p>
    {member.userName && (
      <p className="truncate text-xs text-muted-foreground">
        {member.userEmail}
      </p>
    )}
  </div>
);

/** Saves a change to one member and reports a failure. */
const useMemberUpdate = (apiaryId: string, memberId: string) => {
  const { t } = useTranslation('apiary');
  const { mutate, isPending } = useUpdateApiaryMember();
  const update = (data: UpdateApiaryMember) =>
    mutate(
      { apiaryId, memberId, data },
      { onError: () => toast.error(t('sharing.members.updateFailed')) },
    );
  return { update, isPending };
};

type MemberRowProps = { apiaryId: string; member: ApiaryMemberResponse };

const PendingMemberRow = ({ apiaryId, member }: MemberRowProps) => {
  const { t } = useTranslation('apiary');
  const { update, isPending } = useMemberUpdate(apiaryId, member.id);

  return (
    <li className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-warning/30 bg-warning-muted p-3">
      <div className="min-w-0 space-y-1">
        <MemberIdentity member={member} />
        <RolePill role={member.role} />
      </div>
      <div className="flex items-center gap-2">
        <Button
          size="sm"
          onClick={() => update({ status: 'ACTIVE' })}
          disabled={isPending}
        >
          <UserCheck className="size-4" />
          {t('sharing.members.approve')}
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => update({ status: 'REJECTED' })}
          disabled={isPending}
        >
          <UserX className="size-4" />
          {t('sharing.members.reject')}
        </Button>
      </div>
    </li>
  );
};

const ActiveMemberRow = ({
  apiaryId,
  member,
  onRemove,
}: MemberRowProps & { onRemove: () => void }) => {
  const { t } = useTranslation('apiary');
  const { update, isPending } = useMemberUpdate(apiaryId, member.id);
  const name = memberName(member);

  return (
    <li className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-muted/50 p-3">
      <MemberIdentity member={member} />
      <div className="flex items-center gap-1">
        <RoleSelect
          value={member.role}
          onValueChange={role => update({ role })}
          disabled={isPending}
          className="h-8 w-32 text-xs"
          aria-label={t('sharing.members.roleOf', { name })}
        />
        <Button
          variant="ghost"
          size="icon"
          className="size-8 text-destructive-foreground"
          aria-label={t('sharing.members.remove', { name })}
          title={t('sharing.members.remove', { name })}
          onClick={onRemove}
        >
          <Trash2 className="size-4" />
        </Button>
      </div>
    </li>
  );
};

const MemberGroup = ({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) => (
  <div className="space-y-2">
    <h4 className="text-sm font-medium text-muted-foreground">{title}</h4>
    <ul className="space-y-2">{children}</ul>
  </div>
);

const MemberList = ({
  apiaryId,
  onRemove,
}: {
  apiaryId: string;
  onRemove: (member: ApiaryMemberResponse) => void;
}) => {
  const { t } = useTranslation('apiary');
  const { data: members, isPending, refetch } = useApiaryMembers(apiaryId);

  if (isPending) return <SharingListSkeleton />;
  if (!members) {
    return (
      <SharingListError
        message={t('sharing.members.loadFailed')}
        onRetry={() => void refetch()}
      />
    );
  }

  const pending = members.filter(member => member.status === 'PENDING');
  const active = members.filter(member => member.status === 'ACTIVE');

  if (pending.length === 0 && active.length === 0) {
    return (
      <p className="py-4 text-center text-sm text-muted-foreground">
        {t('sharing.members.empty')}
      </p>
    );
  }
  return (
    <div className="space-y-4">
      {pending.length > 0 && (
        <MemberGroup
          title={t('sharing.members.pending', { total: pending.length })}
        >
          {pending.map(member => (
            <PendingMemberRow
              key={member.id}
              apiaryId={apiaryId}
              member={member}
            />
          ))}
        </MemberGroup>
      )}
      {active.length > 0 && (
        <MemberGroup
          title={t('sharing.members.active', { total: active.length })}
        >
          {active.map(member => (
            <ActiveMemberRow
              key={member.id}
              apiaryId={apiaryId}
              member={member}
              onRemove={() => onRemove(member)}
            />
          ))}
        </MemberGroup>
      )}
    </div>
  );
};

export const MembersSection = ({ apiaryId }: { apiaryId: string }) => {
  const { t } = useTranslation(['apiary', 'common']);
  const { mutate: removeMember, isPending } = useRemoveApiaryMember();
  const [removing, setRemoving] = useState<ApiaryMemberResponse | null>(null);

  const handleRemove = () => {
    if (!removing) return;
    removeMember(
      { apiaryId, memberId: removing.id },
      {
        onSuccess: () => setRemoving(null),
        onError: () => toast.error(t('sharing.members.removeFailed')),
      },
    );
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">{t('sharing.members.title')}</CardTitle>
      </CardHeader>
      <CardContent>
        <MemberList apiaryId={apiaryId} onRemove={setRemoving} />
      </CardContent>
      <DeleteConfirmDialog
        open={removing !== null}
        onOpenChange={open => !open && setRemoving(null)}
        onConfirm={handleRemove}
        isPending={isPending}
        title={t('sharing.members.removeTitle')}
        description={t('sharing.members.removeDescription', {
          name: removing ? memberName(removing) : '',
        })}
        confirmLabel={t('common:actions.remove')}
        pendingLabel={t('sharing.members.removing')}
      />
    </Card>
  );
};
