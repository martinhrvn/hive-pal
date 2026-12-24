import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Share2 } from 'lucide-react';
import { toast } from 'sonner';
import { isCloudMode } from '@/utils/feature-flags';
import { useCreateShareLink } from '@/api/hooks/useShares';
import { ShareDialog } from './share-dialog';
import { setSharePromptDismissed } from './share-prompt-utils';
import { ShareResourceType, type ShareLinkResponse } from 'shared-schemas';

interface SharePromptDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly resourceType: ShareResourceType;
  readonly resourceId: string;
  readonly title?: string;
}

export function SharePromptDialog({
  open,
  onOpenChange,
  resourceType,
  resourceId,
  title,
}: SharePromptDialogProps) {
  const { t } = useTranslation('share');
  const [dontShowAgain, setDontShowAgain] = useState(false);
  const [shareLink, setShareLink] = useState<ShareLinkResponse | null>(null);
  const [showShareDialog, setShowShareDialog] = useState(false);
  const createShareLink = useCreateShareLink();
  const checkboxId = useId();

  if (!isCloudMode()) return null;

  const promptKey =
    resourceType === ShareResourceType.HARVEST ? 'harvest' : 'inspection';

  // "Don't show again" counts however the prompt is closed.
  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && dontShowAgain) setSharePromptDismissed();
    onOpenChange(nextOpen);
  };

  const handleShare = async () => {
    try {
      const result = await createShareLink.mutateAsync({
        resourceType,
        resourceId,
      });
      setShareLink(result);
      handleOpenChange(false);
      setShowShareDialog(true);
    } catch {
      toast.error(t('dialog.toast.createFailed'));
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{title || t(`prompt.${promptKey}.title`)}</DialogTitle>
            <DialogDescription>
              {t(`prompt.${promptKey}.description`)}
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Checkbox
                id={checkboxId}
                checked={dontShowAgain}
                onCheckedChange={checked => setDontShowAgain(checked === true)}
              />
              <Label
                htmlFor={checkboxId}
                className="text-sm text-muted-foreground cursor-pointer"
              >
                {t('prompt.dontShowAgain')}
              </Label>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="ghost" onClick={() => handleOpenChange(false)}>
                {t('prompt.skip')}
              </Button>
              <Button
                onClick={handleShare}
                disabled={createShareLink.isPending}
              >
                <Share2 />
                {createShareLink.isPending
                  ? t('prompt.creating')
                  : t('prompt.share')}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <ShareDialog
        open={showShareDialog}
        onOpenChange={setShowShareDialog}
        shareLink={shareLink}
      />
    </>
  );
}
