import { useState } from 'react';
import { Edit } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { HarvestResponse } from 'shared-schemas';
import { toast } from 'sonner';
import { useUpdateHarvest } from '@/api/hooks/useHarvests';
import { useHives } from '@/api/hooks/useHives';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { formatHarvestWeight } from '../harvest-weight';
import { toHarvestHives, useHiveFrames } from '../use-hive-frames';
import { HarvestHiveRow } from './harvest-hive-row';
import { HarvestSelectionSummary } from './harvest-selection-summary';
import { HiveListError } from './hive-list-error';
import { HiveListSkeleton } from './hive-list-skeleton';

/** How the harvest is split between hives, by frames taken. */
export const HarvestHivesCard = ({
  harvest,
  canEdit,
}: {
  readonly harvest: HarvestResponse;
  readonly canEdit: boolean;
}) => {
  const { t } = useTranslation(['harvest', 'common']);
  const [isEditing, setIsEditing] = useState(false);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('harvest:detail.distribution')}</CardTitle>
        {canEdit && !isEditing && (
          <CardAction className="row-span-1 -my-1.5">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsEditing(true)}
            >
              <Edit />
              {t('common:actions.edit')}
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        {isEditing ? (
          <HivesForm harvest={harvest} onClose={() => setIsEditing(false)} />
        ) : (
          <HiveDistribution harvest={harvest} />
        )}
      </CardContent>
    </Card>
  );
};

const HiveDistribution = ({
  harvest,
}: {
  readonly harvest: HarvestResponse;
}) => {
  const { t } = useTranslation('harvest');
  return (
    <div className="space-y-3">
      {harvest.harvestHives.map(hive => (
        <div
          key={hive.id}
          className="flex items-center justify-between gap-4 rounded-md border p-3"
        >
          <div className="min-w-0 flex-1">
            <p className="font-medium break-words">{hive.hiveName}</p>
            <p className="text-sm text-muted-foreground">
              {t('frameCount', { count: hive.framesTaken })}
            </p>
          </div>
          {hive.honeyAmount != null && (
            <div className="text-right tabular-nums">
              <p className="font-medium">
                {formatHarvestWeight(
                  hive.honeyAmount.toFixed(2),
                  hive.honeyAmountUnit,
                )}
              </p>
              {hive.honeyPercentage != null && (
                <p className="text-sm text-muted-foreground">
                  {hive.honeyPercentage.toFixed(1)}%
                </p>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
};

const HivesForm = ({
  harvest,
  onClose,
}: {
  readonly harvest: HarvestResponse;
  readonly onClose: () => void;
}) => {
  const { t } = useTranslation(['harvest', 'common']);
  const updateHarvest = useUpdateHarvest();
  const {
    data: apiaryHives = [],
    isPending,
    isError,
    refetch,
  } = useHives({ apiaryId: harvest.apiaryId });
  const [hiveFrames, setFrames] = useHiveFrames(
    () => new Map(harvest.harvestHives.map(h => [h.hiveId, h.framesTaken])),
  );

  // The list may leave out a harvested hive (e.g. archived since); without a
  // row it would be saved again with no way to change it.
  const listedIds = new Set(apiaryHives.map(hive => hive.id));
  const hives = [
    ...apiaryHives,
    ...harvest.harvestHives
      .filter(hive => !listedIds.has(hive.hiveId))
      .map(hive => ({ id: hive.hiveId, name: hive.hiveName })),
  ];

  const handleSubmit = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (hiveFrames.size === 0) {
      toast.error(t('harvest:detail.toasts.selectAtLeastOne'));
      return;
    }
    try {
      await updateHarvest.mutateAsync({
        harvestId: harvest.id,
        data: {
          harvestHives: toHarvestHives(hiveFrames),
          // Sending the weight again recalculates the distribution. It needs
          // its unit: the API assumes kg without one.
          ...(harvest.totalWeight && {
            totalWeight: harvest.totalWeight,
            totalWeightUnit: harvest.totalWeightUnit,
          }),
        },
      });
      toast.success(t('harvest:detail.toasts.hivesUpdated'));
      onClose();
    } catch {
      toast.error(t('harvest:detail.toasts.hivesFailed'));
    }
  };

  const renderList = () => {
    if (isPending) return <HiveListSkeleton />;
    if (isError) return <HiveListError onRetry={() => refetch()} />;
    return hives.map(hive => (
      <HarvestHiveRow
        key={hive.id}
        name={hive.name}
        frames={hiveFrames.get(hive.id)}
        onFramesChange={frames => setFrames(hive.id, frames)}
      />
    ));
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div className="space-y-3 rounded-md border p-4">{renderList()}</div>
      <HarvestSelectionSummary hiveFrames={hiveFrames} />
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" size="sm" onClick={onClose}>
          {t('common:actions.cancel')}
        </Button>
        <Button
          type="submit"
          size="sm"
          disabled={isPending || isError || updateHarvest.isPending}
        >
          {updateHarvest.isPending
            ? t('harvest:detail.saving')
            : t('harvest:detail.saveAndRecalculate')}
        </Button>
      </div>
    </form>
  );
};
