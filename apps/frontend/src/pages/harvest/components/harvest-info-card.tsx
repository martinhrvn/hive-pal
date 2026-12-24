import { useId, useState, type ReactNode } from 'react';
import { Droplets, Edit } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { HarvestResponse } from 'shared-schemas';
import { toast } from 'sonner';
import { useSetHarvestWeight, useUpdateHarvest } from '@/api/hooks/useHarvests';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useDateFormat } from '@/hooks/use-date-format';
import { useUnitFormat } from '@/hooks/use-unit-format';
import { trackEvent } from '@/lib/analytics';
import { formatHarvestWeight } from '../harvest-weight';

interface HarvestFieldProps {
  readonly harvest: HarvestResponse;
  readonly canEdit: boolean;
}

/** Date, totals, weight and notes. */
export const HarvestInfoCard = ({ harvest, canEdit }: HarvestFieldProps) => {
  const { t } = useTranslation('harvest');
  const { formatDate } = useDateFormat();
  const totalFrames = harvest.harvestHives.reduce(
    (sum, hive) => sum + hive.framesTaken,
    0,
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('detail.info')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <dl className="grid grid-cols-2 gap-4">
          <Fact label={t('detail.date')}>{formatDate(harvest.date)}</Fact>
          <Fact label={t('detail.totalHives')}>
            {harvest.harvestHives.length}
          </Fact>
          <Fact label={t('detail.totalFrames')}>{totalFrames}</Fact>
          <Fact label={t('detail.totalWeight')}>
            <WeightField harvest={harvest} canEdit={canEdit} />
          </Fact>
        </dl>
        <NotesField harvest={harvest} canEdit={canEdit} />
      </CardContent>
    </Card>
  );
};

const Fact = ({
  label,
  children,
}: {
  readonly label: string;
  readonly children: ReactNode;
}) => (
  <div className="min-w-0">
    <dt className="text-sm font-medium text-muted-foreground">{label}</dt>
    <dd className="font-medium">{children}</dd>
  </div>
);

const WeightField = ({ harvest, canEdit }: HarvestFieldProps) => {
  const { t } = useTranslation('harvest');
  const [isEditing, setIsEditing] = useState(false);

  if (isEditing) {
    return <WeightForm harvest={harvest} onClose={() => setIsEditing(false)} />;
  }

  if (!harvest.totalWeight) {
    return canEdit ? (
      <Button
        variant="outline"
        size="sm"
        className="mt-1"
        onClick={() => setIsEditing(true)}
      >
        <Droplets />
        {t('detail.setWeight')}
      </Button>
    ) : (
      t('detail.notSet')
    );
  }

  return (
    <span className="flex items-center gap-2">
      {formatHarvestWeight(harvest.totalWeight, harvest.totalWeightUnit)}
      {canEdit && (
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t('detail.editWeight')}
          onClick={() => setIsEditing(true)}
        >
          <Edit />
        </Button>
      )}
    </span>
  );
};

const WeightForm = ({
  harvest,
  onClose,
}: {
  readonly harvest: HarvestResponse;
  readonly onClose: () => void;
}) => {
  const { t } = useTranslation(['harvest', 'common']);
  const { getWeightUnit } = useUnitFormat();
  const setHarvestWeight = useSetHarvestWeight();
  const [weight, setWeight] = useState(harvest.totalWeight?.toString() ?? '');
  // The API stores the number together with its unit, so nothing is converted.
  // A weight that is already set keeps its unit, whatever the user's preference.
  const unit =
    (harvest.totalWeight ? harvest.totalWeightUnit : undefined) ??
    getWeightUnit();

  const handleSubmit = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const totalWeight = Number.parseFloat(weight);
    if (Number.isNaN(totalWeight) || totalWeight <= 0) {
      toast.error(t('harvest:detail.toasts.invalidWeight'));
      return;
    }
    try {
      await setHarvestWeight.mutateAsync({
        harvestId: harvest.id,
        data: { totalWeight, totalWeightUnit: unit },
      });
      toast.success(t('harvest:detail.toasts.weightSet'));
      trackEvent('Harvest Weight Set');
      onClose();
    } catch {
      toast.error(t('harvest:detail.toasts.weightFailed'));
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="mt-1 flex flex-wrap items-center gap-2"
    >
      <Input
        type="number"
        inputMode="decimal"
        step="0.1"
        min="0"
        autoFocus
        aria-label={t('harvest:detail.totalWeight')}
        value={weight}
        onChange={e => setWeight(e.target.value)}
        placeholder="0.0"
        className="w-24"
      />
      <span>{unit}</span>
      <Button type="submit" size="sm" disabled={setHarvestWeight.isPending}>
        {t('common:actions.save')}
      </Button>
      <Button type="button" size="sm" variant="outline" onClick={onClose}>
        {t('common:actions.cancel')}
      </Button>
    </form>
  );
};

const NotesField = ({ harvest, canEdit }: HarvestFieldProps) => {
  const { t } = useTranslation('harvest');
  const [isEditing, setIsEditing] = useState(false);
  const headingId = useId();

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <h3
          id={headingId}
          className="text-sm font-medium text-muted-foreground"
        >
          {t('detail.notes')}
        </h3>
        {canEdit && !isEditing && (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t('detail.editNotes')}
            onClick={() => setIsEditing(true)}
          >
            <Edit />
          </Button>
        )}
      </div>
      {isEditing ? (
        <NotesForm
          harvest={harvest}
          labelledBy={headingId}
          onClose={() => setIsEditing(false)}
        />
      ) : (
        <p className="text-sm break-words whitespace-pre-wrap">
          {harvest.notes || t('detail.noNotes')}
        </p>
      )}
    </div>
  );
};

const NotesForm = ({
  harvest,
  labelledBy,
  onClose,
}: {
  readonly harvest: HarvestResponse;
  readonly labelledBy: string;
  readonly onClose: () => void;
}) => {
  const { t } = useTranslation(['harvest', 'common']);
  const updateHarvest = useUpdateHarvest();
  const [notes, setNotes] = useState(harvest.notes ?? '');

  const handleSubmit = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      await updateHarvest.mutateAsync({
        harvestId: harvest.id,
        data: { notes },
      });
      toast.success(t('harvest:detail.toasts.notesUpdated'));
      onClose();
    } catch {
      toast.error(t('harvest:detail.toasts.notesFailed'));
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-2">
      <Textarea
        aria-labelledby={labelledBy}
        autoFocus
        value={notes}
        onChange={e => setNotes(e.target.value)}
        rows={3}
      />
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={updateHarvest.isPending}>
          {t('common:actions.save')}
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={onClose}>
          {t('common:actions.cancel')}
        </Button>
      </div>
    </form>
  );
};
