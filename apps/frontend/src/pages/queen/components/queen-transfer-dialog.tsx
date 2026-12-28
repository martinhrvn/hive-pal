import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { findMoveConflict, type QueenResponse } from 'shared-schemas';
import { useQueenHistory, useRecordQueenTransfer } from '@/api/hooks';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useDateFormat } from '@/hooks/use-date-format';
import {
  MoveConflictNote,
  MoveDateField,
  MoveHiveField,
  MoveNote,
  MoveTextFields,
} from './move-fields';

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
  const { formatDate } = useDateFormat();
  const [toHiveId, setToHiveId] = useState('');
  const [movedAt, setMovedAt] = useState<Date>(() => new Date());
  const [currentHiveSince, setCurrentHiveSince] = useState<Date>();
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');

  const { data: history } = useQueenHistory(queen.id);
  const movements = history?.movements ?? [];
  const { mutateAsync: recordTransfer, isPending } = useRecordQueenTransfer();

  // Movements are newest first
  const recordedSince = movements.at(0)?.movedAt ?? queen.installedAt;
  const since = recordedSince ? new Date(recordedSince) : currentHiveSince;
  // Dated before her latest move, it tells where she was, not where she is
  const isPast = since !== undefined && movedAt < since;
  const conflict = isPast
    ? findMoveConflict(movements, {
        place: { hiveId: toHiveId || null, hiveName: null },
        movedAt,
      })
    : null;
  // She may have lived in her present hive before, but can't move there now
  const excludeHiveId =
    isPast && movements.length > 0 ? undefined : queen.hiveId;
  const isNoOp = isPast
    ? !toHiveId && movements.length === 0
    : toHiveId === (queen.hiveId ?? '');

  const handleSubmit = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      await recordTransfer({
        queenId: queen.id,
        data: {
          toHiveId: toHiveId || null,
          movedAt: movedAt.toISOString(),
          currentHiveSince: currentHiveSince?.toISOString(),
          reason: reason || null,
          notes: notes || null,
        },
      });
      toast.success(isPast ? t('timeline.pastAdded') : t('transfer.success'));
      onDone();
    } catch {
      toast.error(t('transfer.error'));
    }
  };

  let currently: string | null = null;
  if (queen.hiveName) {
    currently = queen.apiaryName
      ? t('transfer.currentlyInApiary', {
          hive: queen.hiveName,
          apiary: queen.apiaryName,
        })
      : t('transfer.currentlyIn', { hive: queen.hiveName });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="space-y-4">
        <MoveHiveField
          hint={currently}
          value={toHiveId}
          onValueChange={setToHiveId}
          excludeHiveId={excludeHiveId}
        />
        <MoveDateField
          label={t('transfer.date')}
          date={movedAt}
          onDateChange={setMovedAt}
        />
        {queen.hiveName && !recordedSince && (
          <MoveDateField
            label={t('timeline.currentSince', { hive: queen.hiveName })}
            placeholder={t('timeline.unknownDate')}
            date={currentHiveSince}
            onDateChange={setCurrentHiveSince}
          />
        )}
        {isPast && !conflict && (
          <MoveNote>
            {t('timeline.pastHint', { date: formatDate(since) })}
          </MoveNote>
        )}
        <MoveConflictNote conflict={conflict} isOutside={!toHiveId} />
        <MoveTextFields
          reason={reason}
          onReasonChange={setReason}
          notes={notes}
          onNotesChange={setNotes}
        />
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
        <Button type="submit" disabled={isPending || isNoOp || !!conflict}>
          {isPending
            ? t('transfer.submitting')
            : isPast
              ? t('timeline.addPast')
              : t('transfer.submit')}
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
