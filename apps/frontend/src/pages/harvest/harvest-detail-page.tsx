import { isAxiosError } from 'axios';
import { Droplets } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import { HarvestStatus } from 'shared-schemas';
import { useHarvest } from '@/api/hooks/useHarvests';
import { InlineEmptyState } from '@/components/dashboard/empty-state';
import { Button } from '@/components/ui/button';
import { useApiaryPermission } from '@/hooks/useApiaryPermission';
import { HarvestDetailHeader } from './components/harvest-detail-header';
import { HarvestDetailSkeleton } from './components/harvest-detail-skeleton';
import { HarvestHivesCard } from './components/harvest-hives-card';
import { HarvestInfoCard } from './components/harvest-info-card';
import { HarvestStatusAlert } from './components/harvest-status-alert';
import { HarvestTraceabilityCard } from './components/harvest-traceability-card';

export const HarvestDetailPage = () => {
  const { t } = useTranslation(['harvest', 'common']);
  const { harvestId = '' } = useParams<{ harvestId: string }>();
  const { data: harvest, isPending, error, refetch } = useHarvest(harvestId);
  const { canEdit } = useApiaryPermission(harvest?.apiaryId);

  if (isPending) return <HarvestDetailSkeleton />;

  if (!harvest) {
    const isMissing = isAxiosError(error) && error.response?.status === 404;
    return (
      <div className="p-6">
        <InlineEmptyState
          icon={<Droplets />}
          message={t(
            isMissing ? 'harvest:detail.notFound' : 'harvest:detail.loadFailed',
          )}
        >
          <div className="flex flex-wrap justify-center gap-2">
            {!isMissing && (
              <Button onClick={() => refetch()}>
                {t('common:actions.tryAgain')}
              </Button>
            )}
            <Button asChild variant="outline">
              <Link to="/harvests">{t('harvest:detail.back')}</Link>
            </Button>
          </div>
        </InlineEmptyState>
      </div>
    );
  }

  // A completed harvest has to be reopened first; only its traceability
  // details stay editable.
  const canChange = canEdit && harvest.status !== HarvestStatus.COMPLETED;

  return (
    <div className="space-y-6 p-6">
      <HarvestDetailHeader harvest={harvest} />
      {canEdit && <HarvestStatusAlert harvest={harvest} />}
      <HarvestInfoCard harvest={harvest} canEdit={canChange} />
      <HarvestTraceabilityCard harvest={harvest} canEdit={canEdit} />
      <HarvestHivesCard harvest={harvest} canEdit={canChange} />
    </div>
  );
};
