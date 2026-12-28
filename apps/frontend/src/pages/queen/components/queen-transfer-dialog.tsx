import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import type { QueenResponse } from 'shared-schemas';
import { useRecordQueenTransfer } from '@/api/hooks';
import { DatePickerPopover } from '@/components/common/date-picker-popover';
import { HiveSelect } from '@/components/common/hive-select';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

/**
 * The calendar returns midnight. Keep the time the dialog opened, so that a
 * move made today comes after anything recorded earlier today.
 */
const atTimeOf = (day: Date, time: Date) => {
  const result = new Date(time);
  result.setFullYear(day.getFullYear(), day.getMonth(), day.getDate());
  return result;
};

type QueenTransferDialogProps = {
  queen: QueenResponse;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

// Lives inside DialogContent, which unmounts on close, so every opening
// starts from a clean form.
const TransferForm = ({
  queen,
  onDone,
}: {
  queen: QueenResponse;
  onDone: () => void;
}) => {
  const { t } = useTranslation(['queen', 'common']);
  const id = useId();
  const ids = {
    hive: `${id}-hive`,
    date: `${id}-date`,
    reason: `${id}-reason`,
    notes: `${id}-notes`,
  };
  const [toHiveId, setToHiveId] = useState('');
  const [movedAt, setMovedAt] = useState<Date>(() => new Date());
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');

  const { mutateAsync: recordTransfer, isPending } = useRecordQueenTransfer();

  // Her own hive isn't offered, so only "no hive" can leave her where she is
  const isNoOp = !toHiveId && !queen.hiveId;

  const handleSubmit = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      await recordTransfer({
        queenId: queen.id,
        data: {
          toHiveId: toHiveId || null,
          movedAt: movedAt.toISOString(),
          reason: reason || null,
          notes: notes || null,
        },
      });
      toast.success(t('transfer.success'));
      onDone();
    } catch {
      toast.error(t('transfer.error'));
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor={ids.hive}>{t('transfer.moveTo')}</Label>
          {queen.hiveName && (
            <p className="text-xs text-muted-foreground">
              {queen.apiaryName
                ? t('transfer.currentlyInApiary', {
                    hive: queen.hiveName,
                    apiary: queen.apiaryName,
                  })
                : t('transfer.currentlyIn', { hive: queen.hiveName })}
            </p>
          )}
          <HiveSelect
            id={ids.hive}
            value={toHiveId}
            onValueChange={setToHiveId}
            scope="editable"
            excludeHiveId={queen.hiveId}
            noneLabel={t('transfer.removeFromHive')}
            className="w-full"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor={ids.date}>{t('transfer.date')}</Label>
          <DatePickerPopover
            id={ids.date}
            date={movedAt}
            onDateChange={date => date && setMovedAt(atTimeOf(date, movedAt))}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor={ids.reason}>{t('transfer.reason')}</Label>
          <Input
            id={ids.reason}
            value={reason}
            onChange={e => setReason(e.target.value)}
            placeholder={t('transfer.reasonPlaceholder')}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor={ids.notes}>{t('transfer.notes')}</Label>
          <Input
            id={ids.notes}
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder={t('transfer.notesPlaceholder')}
          />
        </div>
      </div>

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={onDone}
          disabled={isPending}
        >
          {t('common:actions.cancel')}
        </Button>
        <Button type="submit" disabled={isPending || isNoOp}>
          {isPending ? t('transfer.submitting') : t('transfer.submit')}
        </Button>
      </DialogFooter>
    </form>
  );
};

export const QueenTransferDialog = ({
  queen,
  open,
  onOpenChange,
}: QueenTransferDialogProps) => {
  const { t } = useTranslation('queen');
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('transfer.title')}</DialogTitle>
        </DialogHeader>
        <TransferForm queen={queen} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
};
