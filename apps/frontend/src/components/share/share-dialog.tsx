import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Check, Copy, Download, Share2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import type { ShareLinkResponse } from 'shared-schemas';
import { useRevokeShareLink } from '@/api/hooks/useShares';

interface ShareDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly shareLink: ShareLinkResponse | null;
}

export function ShareDialog({
  open,
  onOpenChange,
  shareLink,
}: ShareDialogProps) {
  const { t } = useTranslation('share');

  if (!shareLink) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t('dialog.title')}</DialogTitle>
          <DialogDescription>{t('dialog.description')}</DialogDescription>
        </DialogHeader>
        <ShareLinkPanel
          shareLink={shareLink}
          onRevoked={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

/** Mounted per opening, so each one loads a fresh preview image once. */
function ShareLinkPanel({
  shareLink,
  onRevoked,
}: {
  readonly shareLink: ShareLinkResponse;
  readonly onRevoked: () => void;
}) {
  const { t } = useTranslation('share');
  const [copied, setCopied] = useState(false);
  const revokeShareLink = useRevokeShareLink();

  const [openedAt] = useState(() => Date.now());

  const shareUrl = shareLink.url;
  const imageUrl = `/api/shares/${shareLink.token}/image?t=${openedAt}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast.success(t('dialog.toast.linkCopied'));
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(t('dialog.toast.copyFailed'));
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: t('dialog.nativeShareTitle'),
          url: shareUrl,
        });
      } catch (err) {
        // User cancelled share - ignore
        if ((err as Error).name !== 'AbortError') {
          toast.error(t('dialog.toast.shareFailed'));
        }
      }
    } else {
      await handleCopy();
    }
  };

  const handleFacebookShare = () => {
    window.open(
      `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`,
      '_blank',
      'width=600,height=400',
    );
  };

  const handleTwitterShare = () => {
    const text = t('dialog.tweetText');
    window.open(
      `https://twitter.com/intent/tweet?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(text)}`,
      '_blank',
      'width=600,height=400',
    );
  };

  const handleDownloadImage = async () => {
    try {
      const response = await fetch(imageUrl);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `hivepal-share-${shareLink.token}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success(t('dialog.toast.imageDownloaded'));
    } catch {
      toast.error(t('dialog.toast.downloadFailed'));
    }
  };

  const handleRevoke = async () => {
    try {
      await revokeShareLink.mutateAsync(shareLink.id);
      toast.success(t('dialog.toast.revoked'));
      onRevoked();
    } catch {
      toast.error(t('dialog.toast.revokeFailed'));
    }
  };

  return (
    <>
      {/* Image preview */}
      <div className="overflow-hidden rounded-md border">
        <img
          src={imageUrl}
          alt={t('dialog.previewAlt')}
          className="w-full h-auto"
          loading="lazy"
        />
      </div>

      {/* Share URL */}
      <div className="flex gap-2">
        <Input
          value={shareUrl}
          readOnly
          aria-label={t('dialog.link')}
          className="text-sm"
        />
        <Button
          variant="outline"
          size="icon"
          aria-label={t('dialog.copyLink')}
          onClick={handleCopy}
        >
          {copied ? <Check /> : <Copy />}
        </Button>
      </div>

      {/* Share buttons */}
      <div className="grid grid-cols-2 gap-2">
        <Button onClick={handleNativeShare} className="w-full">
          <Share2 />
          {t('dialog.share')}
        </Button>
        <Button
          variant="outline"
          onClick={handleFacebookShare}
          className="w-full"
        >
          {t('dialog.facebook')}
        </Button>
        <Button
          variant="outline"
          onClick={handleTwitterShare}
          className="w-full"
        >
          {t('dialog.twitter')}
        </Button>
        <Button
          variant="outline"
          onClick={handleDownloadImage}
          className="w-full"
        >
          <Download />
          {t('dialog.image')}
        </Button>
      </div>

      <p className="text-xs text-muted-foreground">
        {t('dialog.instagramHint')}
      </p>

      {/* Revoke */}
      <div className="flex justify-end pt-2 border-t">
        <Button
          variant="ghost"
          size="sm"
          className="text-destructive"
          onClick={handleRevoke}
          disabled={revokeShareLink.isPending}
        >
          <Trash2 />
          {t('dialog.revoke')}
        </Button>
      </div>
    </>
  );
}
