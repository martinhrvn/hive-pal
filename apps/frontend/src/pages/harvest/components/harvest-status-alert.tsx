import { CircleCheck, TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { HarvestStatus, type HarvestResponse } from 'shared-schemas';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

/** What to do next with an unfinished harvest. */
export const HarvestStatusAlert = ({
  harvest,
}: {
  readonly harvest: HarvestResponse;
}) => {
  const { t } = useTranslation('harvest');

  if (harvest.status === HarvestStatus.DRAFT) {
    return (
      <Alert className="border-warning/40 bg-warning-muted text-warning-foreground *:data-[slot=alert-description]:text-warning-foreground">
        <TriangleAlert />
        <AlertTitle>{t('detail.draftTitle')}</AlertTitle>
        <AlertDescription>{t('detail.draftDescription')}</AlertDescription>
      </Alert>
    );
  }

  if (harvest.status === HarvestStatus.IN_PROGRESS && harvest.totalWeight) {
    return (
      <Alert className="border-info/30 bg-info-muted text-info-foreground *:data-[slot=alert-description]:text-info-foreground">
        <CircleCheck />
        <AlertTitle>{t('detail.readyTitle')}</AlertTitle>
        <AlertDescription>{t('detail.readyDescription')}</AlertDescription>
      </Alert>
    );
  }

  return null;
};
