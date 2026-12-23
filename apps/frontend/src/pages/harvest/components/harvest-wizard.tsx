import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { DatePickerPopover } from '@/components/common/date-picker-popover';
import { InlineEmptyState } from '@/components/dashboard/empty-state';
import { BeeIcon } from '@/components/common/bee-icon';
import { Plus, ShieldAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useCreateHarvest } from '@/api/hooks/useHarvests';
import { useHives } from '@/api/hooks/useHives';
import { useApiaryWithdrawals } from '@/api/hooks/useTreatmentProducts';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { CreateHarvest, HarvestHive } from 'shared-schemas';
import { toast } from 'sonner';
import { Link, useNavigate } from 'react-router';
import { useApiary } from '@/hooks/use-apiary';
import { HarvestHiveRow } from './harvest-hive-row';

/** Three rows in the shape of the hive list. */
const HiveListSkeleton = () => (
  <div className="space-y-3" aria-hidden>
    {[0, 1, 2].map(row => (
      <div key={row} className="flex items-center gap-4 py-2">
        <Skeleton className="size-4" />
        <Skeleton className="h-4 w-40" />
      </div>
    ))}
  </div>
);

export const HarvestWizard = () => {
  const { t } = useTranslation(['harvest', 'common']);
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(() => new Date());
  const [notes, setNotes] = useState('');
  const [selectedHives, setSelectedHives] = useState<Map<string, number>>(
    new Map(),
  );

  const { activeApiaryId } = useApiary();
  const navigate = useNavigate();
  const createHarvest = useCreateHarvest();
  const {
    data: hives = [],
    isPending: hivesPending,
    isError: hivesFailed,
    refetch: refetchHives,
  } = useHives({ apiaryId: activeApiaryId || undefined });

  const { data: withdrawals = [], isError: withdrawalCheckFailed } =
    useApiaryWithdrawals(activeApiaryId, date, { enabled: open });
  const withdrawalByHive = new Map(withdrawals.map(w => [w.hiveId, w]));
  const selectedInWithdrawal = hives.filter(
    hive => selectedHives.has(hive.id) && withdrawalByHive.has(hive.id),
  );

  const handleFramesChange = (hiveId: string, frames: number | undefined) =>
    setSelectedHives(previous => {
      const next = new Map(previous);
      if (frames === undefined) next.delete(hiveId);
      else next.set(hiveId, frames);
      return next;
    });

  const handleSubmit = async () => {
    if (selectedHives.size === 0) {
      toast.error(t('harvest:wizard.selectAtLeastOne'));
      return;
    }

    const harvestHives: HarvestHive[] = Array.from(selectedHives).map(
      ([hiveId, framesTaken]) => ({
        hiveId,
        framesTaken,
      }),
    );

    const data: CreateHarvest = {
      date: date.toISOString(),
      notes: notes || undefined,
      harvestHives,
    };

    try {
      const harvest = await createHarvest.mutateAsync(data);
      toast.success(t('harvest:wizard.started'));
      setOpen(false);
      navigate(`/harvests/${harvest.id}`);
    } catch (error) {
      toast.error(t('harvest:wizard.startFailed'));
      console.error('Failed to create harvest:', error);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="size-4" />
          {t('harvest:wizard.start')}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t('harvest:wizard.title')}</DialogTitle>
        </DialogHeader>
        <div className="space-y-6 py-4">
          {/* Date Selection */}
          <div className="space-y-2">
            <Label htmlFor="date">{t('harvest:wizard.date')}</Label>
            <DatePickerPopover
              id="date"
              date={date}
              onDateChange={newDate => newDate && setDate(newDate)}
            />
          </div>

          {/* Hive Selection */}
          <div className="space-y-2">
            <Label>{t('harvest:wizard.selectHives')}</Label>
            <div className="space-y-3 max-h-64 overflow-y-auto border rounded-md p-4">
              {hivesPending && <HiveListSkeleton />}
              {hivesFailed && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <p className="text-destructive-foreground">
                    {t('harvest:wizard.hivesFailed')}
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => refetchHives()}
                  >
                    {t('common:actions.tryAgain')}
                  </Button>
                </div>
              )}
              {!hivesPending && !hivesFailed && hives.length === 0 && (
                <InlineEmptyState
                  icon={<BeeIcon />}
                  message={t('harvest:wizard.noHives')}
                >
                  <Button asChild size="sm">
                    <Link to="/hives/create">
                      {t('common:actions.newHive')}
                    </Link>
                  </Button>
                </InlineEmptyState>
              )}
              {hives.map(hive => (
                <HarvestHiveRow
                  key={hive.id}
                  name={hive.name}
                  frames={selectedHives.get(hive.id)}
                  withdrawal={withdrawalByHive.get(hive.id)}
                  onFramesChange={frames => handleFramesChange(hive.id, frames)}
                />
              ))}
            </div>
            <p className="text-sm text-muted-foreground">
              {t('harvest:selectedSummary', {
                hives: t('harvest:selectedHives', {
                  count: selectedHives.size,
                }),
                frames: t('harvest:totalFrames', {
                  count: Array.from(selectedHives.values()).reduce(
                    (a, b) => a + b,
                    0,
                  ),
                }),
              })}
            </p>
            {withdrawalCheckFailed && (
              <p className="text-sm text-destructive-foreground">
                {t('harvest:wizard.withdrawalCheckFailed')}
              </p>
            )}
            {selectedInWithdrawal.length > 0 && (
              <Alert
                className="border-destructive/25 bg-destructive/10 text-destructive-foreground *:data-[slot=alert-description]:text-destructive-foreground"
                data-test="withdrawal-warning"
              >
                <ShieldAlert />
                <AlertTitle>{t('harvest:wizard.withdrawalTitle')}</AlertTitle>
                <AlertDescription>
                  {t('harvest:wizard.withdrawalWarning', {
                    hives: selectedInWithdrawal
                      .map(hive => hive.name)
                      .join(', '),
                  })}
                </AlertDescription>
              </Alert>
            )}
          </div>

          {/* Notes */}
          <div className="space-y-2">
            <Label htmlFor="notes">{t('harvest:wizard.notes')}</Label>
            <Textarea
              id="notes"
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder={t('harvest:wizard.notesPlaceholder')}
              rows={3}
            />
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={createHarvest.isPending}
            >
              {t('common:actions.cancel')}
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={createHarvest.isPending || selectedHives.size === 0}
            >
              {createHarvest.isPending
                ? t('harvest:wizard.starting')
                : t('harvest:wizard.start')}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
