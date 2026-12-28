import { useState } from 'react';
import { isAxiosError } from 'axios';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  findMoveConflict,
  isOutsideHive,
  queenStays,
  type QueenDetail,
  type QueenMovement,
} from 'shared-schemas';
import { useDeleteQueenMovement, useUpdateQueenMovement } from '@/api/hooks';
import { DeleteConfirmDialog } from '@/components/common/delete-confirm-dialog';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  MoveConflictNote,
  MoveDateField,
  MoveHiveField,
  MoveNote,
  MoveTextFields,
} from './move-fields';
import { NOT_RECORDED, movementReason } from './movement-reason';

// A hive that is deleted has no id left to select it by
const DELETED_HIVE = 'deleted';

/** The hive she would land in has another queen by now. */
const isOccupied = (error: unknown) =>
  isAxiosError(error) && error.response?.status === 409;

const EditForm = ({
  queen,
  movement,
  onDone,
}: {
  queen: QueenDetail;
  movement: QueenMovement;
  onDone: () => void;
}) => {
  const { t } = useTranslation(['queen', 'common']);
  const recordedPlace = {
    hiveId: movement.toHiveId,
    hiveName: movement.toHiveName,
  };
  const recordedHive =
    movement.toHiveId ?? (isOutsideHive(recordedPlace) ? '' : DELETED_HIVE);
  const [toHiveId, setToHiveId] = useState(recordedHive);
  const [movedAt, setMovedAt] = useState(() => new Date(movement.movedAt));
  // Saving a move the app had to guess confirms it, so that note goes
  const isGuess = movement.reason === NOT_RECORDED;
  const recordedReason =
    movement.reason && !isGuess ? movementReason(t, movement.reason) : '';
  const [reason, setReason] = useState(recordedReason);
  const [notes, setNotes] = useState(movement.notes ?? '');
  const { mutateAsync: updateMovement, isPending } = useUpdateQueenMovement();

  const changesHive = toHiveId !== recordedHive;
  const changesDate = movedAt.getTime() !== Date.parse(movement.movedAt);
  const conflict =
    changesHive || changesDate
      ? findMoveConflict(queen.movements, {
          movementId: movement.id,
          place: changesHive
            ? { hiveId: toHiveId || null, hiveName: null }
            : recordedPlace,
          movedAt,
        })
      : null;

  const handleSubmit = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      await updateMovement({
        queenId: queen.id,
        movementId: movement.id,
        data: {
          ...(changesHive && { toHiveId: toHiveId || null }),
          ...(changesDate && { movedAt: movedAt.toISOString() }),
          ...((isGuess || reason !== recordedReason) && {
            reason: reason || null,
          }),
          notes: notes || null,
        },
      });
      toast.success(t('timeline.edit.success'));
      onDone();
    } catch (error) {
      toast.error(
        isOccupied(error) ? t('timeline.occupied') : t('timeline.edit.error'),
      );
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="space-y-4">
        {movement.isLinked ? (
          <MoveNote>{t('timeline.linkedHint')}</MoveNote>
        ) : (
          <>
            <MoveHiveField
              value={toHiveId}
              onValueChange={setToHiveId}
              placeholder={movement.toHiveName ?? undefined}
            />
            <MoveDateField
              label={t('transfer.date')}
              date={movedAt}
              onDateChange={setMovedAt}
            />
            <MoveConflictNote conflict={conflict} isOutside={!toHiveId} />
          </>
        )}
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
        <Button type="submit" disabled={isPending || !!conflict}>
          {isPending ? t('timeline.edit.saving') : t('common:actions.save')}
        </Button>
      </DialogFooter>
    </form>
  );
};

export const EditMovementDialog = ({
  queen,
  movement,
  onClose,
}: {
  queen: QueenDetail;
  /** The move to edit; closed without one. */
  movement: QueenMovement | null;
  onClose: () => void;
}) => {
  const { t } = useTranslation('queen');
  return (
    <Dialog open={!!movement} onOpenChange={open => !open && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('timeline.edit.title')}</DialogTitle>
        </DialogHeader>
        {movement && (
          <EditForm
            key={movement.id}
            queen={queen}
            movement={movement}
            onDone={onClose}
          />
        )}
      </DialogContent>
    </Dialog>
  );
};

export const DeleteMovementDialog = ({
  queen,
  movement,
  onClose,
}: {
  queen: QueenDetail;
  /** The move to delete; closed without one. */
  movement: QueenMovement | null;
  onClose: () => void;
}) => {
  const { t } = useTranslation('queen');
  const { mutateAsync: deleteMovement, isPending } = useDeleteQueenMovement();

  let description = t('timeline.delete.past');
  const [latest, before] = queenStays(queen.movements);
  if (movement && latest?.id === movement.id) {
    description =
      before && !isOutsideHive(before)
        ? t('timeline.delete.latest', { hive: before.hiveName })
        : t('timeline.delete.latestOutside');
  }

  const handleDelete = async () => {
    if (!movement) return;
    try {
      await deleteMovement({ queenId: queen.id, movementId: movement.id });
      toast.success(t('timeline.delete.success'));
      onClose();
    } catch (error) {
      toast.error(
        isOccupied(error) ? t('timeline.occupied') : t('timeline.delete.error'),
      );
    }
  };

  return (
    <DeleteConfirmDialog
      open={!!movement}
      onOpenChange={open => !open && onClose()}
      onConfirm={handleDelete}
      isPending={isPending}
      title={t('timeline.delete.title')}
      description={description}
    />
  );
};
