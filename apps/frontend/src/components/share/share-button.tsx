import { useState } from 'react';
import { Share2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { ShareLinkResponse, ShareResourceType } from 'shared-schemas';
import { toast } from 'sonner';
import { useCreateShareLink } from '@/api/hooks/useShares';
import { Button } from '@/components/ui/button';
import { ShareDialog } from './share-dialog';

/** Creates (or reuses) the public link of a resource and opens it. */
export function ShareButton({
  resourceType,
  resourceId,
}: {
  readonly resourceType: ShareResourceType;
  readonly resourceId: string;
}) {
  const { t } = useTranslation('share');
  const createShareLink = useCreateShareLink();
  const [shareLink, setShareLink] = useState<ShareLinkResponse | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  const handleClick = async () => {
    try {
      setShareLink(
        await createShareLink.mutateAsync({ resourceType, resourceId }),
      );
      setIsOpen(true);
    } catch {
      toast.error(t('dialog.toast.createFailed'));
    }
  };

  return (
    <>
      <Button
        variant="outline"
        onClick={handleClick}
        disabled={createShareLink.isPending}
      >
        <Share2 />
        {t('dialog.share')}
      </Button>
      <ShareDialog
        open={isOpen}
        onOpenChange={setIsOpen}
        shareLink={shareLink}
      />
    </>
  );
}
