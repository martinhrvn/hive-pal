import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { LotHarvest, LotResponse } from 'shared-schemas';
import { toast } from 'sonner';
import {
  useAddLotHarvest,
  useAvailableHarvests,
  useRemoveLotHarvest,
} from '@/api/hooks/useLots';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useDateFormat } from '@/hooks/use-date-format';
import { useApiaryPermission } from '@/hooks/useApiaryPermission';
import { formatHarvestWeight } from '@/pages/harvest/harvest-weight';

/** The harvests whose honey is in the lot. */
export const LotHarvestsCard = ({ lot }: { readonly lot: LotResponse }) => {
  const { t } = useTranslation('harvest');
  const { canEditApiary } = useApiaryPermission();

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('list.title')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {lot.harvests.length === 0 && (
          <p className="text-muted-foreground">{t('lots.harvests.empty')}</p>
        )}
        {lot.harvests.map(harvest => (
          <LotHarvestRow
            key={harvest.id}
            lotId={lot.id}
            harvest={harvest}
            canRemove={canEditApiary(harvest.apiaryId)}
          />
        ))}
        {lot.canEdit && <AddHarvest lotId={lot.id} />}
      </CardContent>
    </Card>
  );
};

const LotHarvestRow = ({
  lotId,
  harvest,
  canRemove,
}: {
  readonly lotId: string;
  readonly harvest: LotHarvest;
  readonly canRemove: boolean;
}) => {
  const { t } = useTranslation('harvest');
  const { formatDate } = useDateFormat();
  const removeHarvest = useRemoveLotHarvest(lotId);
  const date = formatDate(harvest.date);
  const details = [
    harvest.apiaryName,
    t('selectedHives', { count: harvest.hiveCount }),
    harvest.honeyType,
    harvest.moisture === null
      ? null
      : t('lots.harvests.moisture', { value: harvest.moisture }),
  ];

  return (
    <div className="flex items-center justify-between gap-4 rounded-md border p-3">
      <div className="min-w-0 flex-1">
        <Link
          to={`/harvests/${harvest.id}`}
          className="font-medium underline-offset-4 hover:underline"
        >
          {date}
        </Link>
        <p className="text-sm break-words text-muted-foreground">
          {details.filter(Boolean).join(' • ')}
        </p>
      </div>
      {harvest.weight !== null && (
        <p className="font-medium tabular-nums">
          {formatHarvestWeight(harvest.weight, harvest.weightUnit)}
        </p>
      )}
      {canRemove && (
        <Button
          variant="ghost"
          size="icon"
          aria-label={t('lots.harvests.remove', { date })}
          disabled={removeHarvest.isPending}
          onClick={() =>
            removeHarvest.mutate(harvest.id, {
              onError: () => toast.error(t('lots.harvests.removeFailed')),
            })
          }
        >
          <X />
        </Button>
      )}
    </div>
  );
};

const AddHarvest = ({ lotId }: { readonly lotId: string }) => {
  const { t } = useTranslation(['harvest', 'common']);
  const { formatDate } = useDateFormat();
  const { data: harvests = [], isSuccess } = useAvailableHarvests(lotId);
  const addHarvest = useAddLotHarvest(lotId);
  const [harvestId, setHarvestId] = useState('');

  if (isSuccess && harvests.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        {t('harvest:lots.harvests.noneAvailable')}
      </p>
    );
  }

  const handleAdd = () =>
    addHarvest.mutate(harvestId, {
      onSuccess: () => setHarvestId(''),
      onError: () => toast.error(t('harvest:lots.harvests.addFailed')),
    });

  return (
    <div className="flex gap-2">
      <Select value={harvestId} onValueChange={setHarvestId}>
        <SelectTrigger
          className="min-w-0 flex-1"
          aria-label={t('harvest:lots.harvests.pick')}
        >
          <SelectValue placeholder={t('harvest:lots.harvests.pick')} />
        </SelectTrigger>
        <SelectContent>
          {harvests.map(harvest => (
            <SelectItem key={harvest.id} value={harvest.id}>
              {[
                formatDate(harvest.date),
                harvest.apiaryName,
                harvest.weight !== null &&
                  formatHarvestWeight(harvest.weight, harvest.weightUnit),
              ]
                .filter(Boolean)
                .join(' • ')}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button
        variant="outline"
        onClick={handleAdd}
        disabled={!harvestId || addHarvest.isPending}
      >
        <Plus />
        {t('common:actions.add')}
      </Button>
    </div>
  );
};
