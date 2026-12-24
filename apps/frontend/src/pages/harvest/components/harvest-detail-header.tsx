import { useState } from 'react';
import { ArrowLeft, Check, RefreshCw, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';
import {
  HarvestStatus,
  ShareResourceType,
  type HarvestResponse,
} from 'shared-schemas';
import { toast } from 'sonner';
import {
  useDeleteHarvest,
  useFinalizeHarvest,
  useReopenHarvest,
} from '@/api/hooks/useHarvests';
import { DeleteConfirmDialog } from '@/components/common/delete-confirm-dialog';
import { StatusPill } from '@/components/common/status-pill';
import { ShareButton } from '@/components/share/share-button';
import { SharePromptDialog } from '@/components/share/share-prompt-dialog';
import { isSharePromptDismissed } from '@/components/share/share-prompt-utils';
import { Button } from '@/components/ui/button';
import { useApiaryPermission } from '@/hooks/useApiaryPermission';
import { trackEvent } from '@/lib/analytics';
import { isCloudMode } from '@/utils/feature-flags';
import { getStatusTone } from '@/utils/status-colors';

interface HarvestProps {
  readonly harvest: HarvestResponse;
}

/** Title, status and the actions the user may take on the harvest. */
export const HarvestDetailHeader = ({ harvest }: HarvestProps) => {
  const { t } = useTranslation('harvest');
  const { canEdit, isOwner } = useApiaryPermission(harvest.apiaryId);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <Button
          asChild
          variant="ghost"
          size="icon"
          aria-label={t('detail.back')}
        >
          <Link to="/harvests">
            <ArrowLeft />
          </Link>
        </Button>
        <h1 className="text-2xl font-bold">{t('detail.title')}</h1>
        <StatusPill tone={getStatusTone(harvest.status)}>
          {t(`status.${harvest.status}`)}
        </StatusPill>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {/* The API only lets the apiary's owner create public links. */}
        {isCloudMode() && isOwner && (
          <ShareButton
            resourceType={ShareResourceType.HARVEST}
            resourceId={harvest.id}
          />
        )}
        {canEdit && (
          <>
            <HarvestStatusAction harvest={harvest} canShare={isOwner} />
            <DeleteHarvestButton harvest={harvest} />
          </>
        )}
      </div>
    </div>
  );
};

/** Reopen a completed harvest, or finalize one whose weight is set. */
const HarvestStatusAction = ({
  harvest,
  canShare,
}: HarvestProps & { readonly canShare: boolean }) => {
  const { t } = useTranslation('harvest');
  const finalizeHarvest = useFinalizeHarvest();
  const reopenHarvest = useReopenHarvest();
  const [showSharePrompt, setShowSharePrompt] = useState(false);

  const handleFinalize = async () => {
    try {
      await finalizeHarvest.mutateAsync(harvest.id);
      toast.success(t('detail.toasts.finalized'));
      trackEvent('Harvest Finalized');
      if (canShare && isCloudMode() && !isSharePromptDismissed()) {
        setShowSharePrompt(true);
      }
    } catch {
      toast.error(t('detail.toasts.finalizeFailed'));
    }
  };

  const handleReopen = async () => {
    try {
      await reopenHarvest.mutateAsync(harvest.id);
      toast.success(t('detail.toasts.reopened'));
    } catch {
      toast.error(t('detail.toasts.reopenFailed'));
    }
  };

  const isReady =
    harvest.status === HarvestStatus.IN_PROGRESS && !!harvest.totalWeight;

  return (
    <>
      {harvest.status === HarvestStatus.COMPLETED && (
        <Button
          variant="outline"
          onClick={handleReopen}
          disabled={reopenHarvest.isPending}
        >
          <RefreshCw />
          {t('detail.reopen')}
        </Button>
      )}
      {isReady && (
        <Button onClick={handleFinalize} disabled={finalizeHarvest.isPending}>
          <Check />
          {t('detail.finalize')}
        </Button>
      )}
      <SharePromptDialog
        open={showSharePrompt}
        onOpenChange={setShowSharePrompt}
        resourceType={ShareResourceType.HARVEST}
        resourceId={harvest.id}
        title={t('detail.sharePromptTitle')}
      />
    </>
  );
};

const DeleteHarvestButton = ({ harvest }: HarvestProps) => {
  const { t } = useTranslation(['harvest', 'common']);
  const navigate = useNavigate();
  const deleteHarvest = useDeleteHarvest();
  const [isOpen, setIsOpen] = useState(false);

  const handleDelete = async () => {
    try {
      await deleteHarvest.mutateAsync(harvest.id);
      toast.success(t('harvest:detail.toasts.deleted'));
      navigate('/harvests');
    } catch {
      toast.error(t('harvest:detail.toasts.deleteFailed'));
    }
  };

  return (
    <>
      <Button
        variant="destructive"
        size="icon"
        aria-label={t('common:actions.delete')}
        onClick={() => setIsOpen(true)}
      >
        <Trash2 />
      </Button>
      <DeleteConfirmDialog
        open={isOpen}
        onOpenChange={setIsOpen}
        onConfirm={handleDelete}
        isPending={deleteHarvest.isPending}
        title={t('harvest:detail.delete.title')}
        description={
          harvest.status === HarvestStatus.COMPLETED
            ? `${t('harvest:detail.delete.description')} ${t('harvest:detail.delete.finalizedWarning')}`
            : t('harvest:detail.delete.description')
        }
      />
    </>
  );
};
