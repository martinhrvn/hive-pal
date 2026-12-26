import { useState } from 'react';
import { Link2, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useCreateApiaryInvite } from '@/api/hooks';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { RoleSelect, type SharedRole } from './role-select';

/** The "Create link" button and the dialog that picks the link's role. */
export const CreateInviteDialog = ({ apiaryId }: { apiaryId: string }) => {
  const { t } = useTranslation('apiary');
  const { mutate: createInvite, isPending } = useCreateApiaryInvite();
  const [role, setRole] = useState<SharedRole>('VIEWER');
  const [open, setOpen] = useState(false);

  const handleCreate = () =>
    createInvite(
      { apiaryId, data: { role } },
      {
        onSuccess: () => setOpen(false),
        onError: () => toast.error(t('sharing.inviteLinks.createFailed')),
      },
    );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Link2 className="size-4" />
          {t('sharing.inviteLinks.createLink')}
        </Button>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{t('sharing.inviteLinks.dialogTitle')}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="invite-role">
              {t('sharing.inviteLinks.permissionLevel')}
            </Label>
            <RoleSelect id="invite-role" value={role} onValueChange={setRole} />
            <p className="text-xs text-muted-foreground">
              {role === 'VIEWER'
                ? t('sharing.inviteLinks.viewerHint')
                : t('sharing.inviteLinks.editorHint')}
            </p>
          </div>
          <Button
            className="w-full"
            onClick={handleCreate}
            disabled={isPending}
          >
            {isPending && <Loader2 className="size-4 animate-spin" />}
            {t('sharing.inviteLinks.createLink')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
