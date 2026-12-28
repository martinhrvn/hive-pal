import { useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { differenceInCalendarDays } from 'date-fns';
import {
  ArrowLeftRight,
  MoreHorizontal,
  Pencil,
  Plus,
  Route,
  Trash2,
} from 'lucide-react';
import {
  isOutsideHive,
  queenStays,
  type QueenDetail,
  type QueenMovement,
  type QueenStay,
} from 'shared-schemas';
import { StatusPill } from '@/components/common/status-pill';
import { InlineEmptyState } from '@/components/dashboard/empty-state';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useDateFormat } from '@/hooks/use-date-format';
import { cn } from '@/lib/utils';
import { DeleteMovementDialog, EditMovementDialog } from '../movement-dialogs';
import { NOT_RECORDED, movementReason } from '../movement-reason';

type Stay = QueenStay<QueenMovement>;

/** From when to when, and for how long, as far as it is known. */
const StayPeriod = ({ stay, queen }: { stay: Stay; queen: QueenDetail }) => {
  const { t } = useTranslation('queen');
  const { formatDate } = useDateFormat();
  const hasEnded = queen.status === 'REPLACED' || queen.status === 'DEAD';
  const to = stay.to ?? (hasEnded ? queen.replacedAt : null);
  const days = (from: string, until: string | Date) =>
    t('timeline.days', {
      count: Math.max(0, differenceInCalendarDays(until, from)),
    });

  if (!stay.from) {
    return to ? t('timeline.until', { date: formatDate(to) }) : null;
  }
  const from = formatDate(stay.from);
  if (to) return `${from} – ${formatDate(to)} · ${days(stay.from, to)}`;
  if (!stay.isLatest || hasEnded) return t('timeline.from', { date: from });
  return `${t('timeline.since', { date: from })} · ${days(stay.from, new Date())}`;
};

const StayPlace = ({ stay }: { stay: Stay }) => {
  const { t } = useTranslation('queen');
  if (isOutsideHive(stay)) {
    return (
      <span className="italic text-muted-foreground">
        {t('detail.notInHive')}
      </span>
    );
  }
  const apiary = stay.apiaryHidden
    ? t('timeline.anotherApiary')
    : stay.apiaryName;
  return (
    <>
      {stay.hiveId && !stay.apiaryHidden ? (
        <Link
          to={`/hives/${stay.hiveId}`}
          className="rounded-sm font-medium hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {stay.hiveName}
        </Link>
      ) : (
        <span className="font-medium">{stay.hiveName}</span>
      )}
      {apiary && (
        <span className="ml-2 text-sm text-muted-foreground">{apiary}</span>
      )}
    </>
  );
};

type MovementAction = { type: 'edit' | 'delete'; movement: QueenMovement };

const MovementMenu = ({
  movement,
  canDelete,
  onAction,
}: {
  movement: QueenMovement;
  canDelete: boolean;
  onAction: (action: MovementAction) => void;
}) => {
  const { t } = useTranslation(['queen', 'common']);
  const { formatDate } = useDateFormat();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          className="shrink-0 text-muted-foreground"
          aria-label={t('timeline.moveActions', {
            date: formatDate(movement.movedAt),
          })}
        >
          <MoreHorizontal aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => onAction({ type: 'edit', movement })}>
          <Pencil aria-hidden />
          {t('common:actions.edit')}
        </DropdownMenuItem>
        {canDelete && (
          <DropdownMenuItem
            variant="destructive"
            onSelect={() => onAction({ type: 'delete', movement })}
          >
            <Trash2 aria-hidden />
            {t('common:actions.delete')}
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

const TimelineStay = ({
  stay,
  queen,
  fromOtherApiary,
  onAction,
}: {
  stay: Stay;
  queen: QueenDetail;
  fromOtherApiary: boolean;
  /** Omitted for viewers. */
  onAction?: (action: MovementAction) => void;
}) => {
  const { t } = useTranslation('queen');
  const { arrival } = stay;
  return (
    <li className="group relative flex gap-3 pb-6 last:pb-0">
      <span
        aria-hidden
        className="absolute top-4 bottom-0 left-1.5 w-px -translate-x-1/2 bg-border group-last:hidden"
      />
      <span
        aria-hidden
        className={cn(
          'relative mt-1.5 size-3 shrink-0 rounded-full border-2',
          stay.isLatest
            ? 'border-honey bg-honey'
            : 'border-muted-foreground/50 bg-card',
        )}
      />
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className="break-words">
            <StayPlace stay={stay} />
          </p>
          {fromOtherApiary && (
            <StatusPill size="sm" tone="info">
              {t('timeline.apiaryChanged')}
            </StatusPill>
          )}
          {arrival?.reason === NOT_RECORDED && (
            <StatusPill size="sm" tone="warning">
              {t('timeline.checkDate')}
            </StatusPill>
          )}
        </div>
        <p className="text-sm tabular-nums text-muted-foreground">
          <StayPeriod stay={stay} queen={queen} />
        </p>
        {arrival?.reason && (
          <p className="text-sm">{movementReason(t, arrival.reason)}</p>
        )}
        {arrival?.notes && (
          <p className="whitespace-pre-line text-sm text-foreground/80">
            {arrival.notes}
          </p>
        )}
      </div>
      {onAction && arrival && (
        <MovementMenu
          movement={arrival}
          canDelete={!arrival.isLinked && queen.movements.length > 1}
          onAction={onAction}
        />
      )}
    </li>
  );
};

/** Stays she began by coming from another apiary. */
const staysAfterApiaryChange = (stays: Stay[]) => {
  const changed = new Set<string>();
  let apiaryId: string | null = null;
  for (const stay of [...stays].reverse()) {
    if (!stay.apiaryId) continue;
    if (apiaryId && apiaryId !== stay.apiaryId) changed.add(stay.id);
    apiaryId = stay.apiaryId;
  }
  return changed;
};

/** Everywhere she has lived, latest first, with the moves in between. */
export const QueenTimeline = ({
  queen,
  onTransfer,
}: {
  queen: QueenDetail;
  /** Omitted for viewers, who can't change anything here. */
  onTransfer?: () => void;
}) => {
  const { t } = useTranslation('queen');
  // Keeps the queen as she was when it opened: saving refreshes her before the
  // dialog has closed, which would change its text on the way out.
  const [dialog, setDialog] = useState<
    (MovementAction & { queen: QueenDetail }) | null
  >(null);
  const [isOpen, setIsOpen] = useState(false);
  const stays = queenStays(queen.movements);
  const fromOtherApiary = staysAfterApiaryChange(stays);
  const openAction = (action: MovementAction) => {
    setDialog({ ...action, queen });
    setIsOpen(true);
  };
  const closeDialog = () => setIsOpen(false);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <Route className="size-4 text-muted-foreground" />
          {t('sections.movements')}
        </CardTitle>
        {onTransfer && stays.length > 0 && (
          <Button variant="outline" size="sm" onClick={onTransfer}>
            <Plus className="size-4" />
            {t('timeline.addMove')}
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {stays.length === 0 ? (
          <InlineEmptyState
            icon={<Route />}
            message={t('detail.noMovements.title')}
          >
            {onTransfer && (
              <Button variant="outline" size="sm" onClick={onTransfer}>
                <ArrowLeftRight className="size-4" />
                {t('actions.transferQueen')}
              </Button>
            )}
          </InlineEmptyState>
        ) : (
          <ol>
            {stays.map(stay => (
              <TimelineStay
                key={stay.id}
                stay={stay}
                queen={queen}
                fromOtherApiary={fromOtherApiary.has(stay.id)}
                onAction={onTransfer && openAction}
              />
            ))}
          </ol>
        )}
      </CardContent>
      {dialog && (
        <>
          <EditMovementDialog
            queen={dialog.queen}
            movement={dialog.movement}
            open={isOpen && dialog.type === 'edit'}
            onClose={closeDialog}
          />
          <DeleteMovementDialog
            queen={dialog.queen}
            movement={dialog.movement}
            open={isOpen && dialog.type === 'delete'}
            onClose={closeDialog}
          />
        </>
      )}
    </Card>
  );
};
