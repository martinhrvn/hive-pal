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
  const [action, setAction] = useState<MovementAction | null>(null);
  const stays = queenStays(queen.movements);
  const fromOtherApiary = staysAfterApiaryChange(stays);
  const closeAction = () => setAction(null);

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
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <div className="space-y-1">
              <p className="font-medium">{t('detail.noMovements.title')}</p>
              <p className="text-sm text-muted-foreground">
                {t('detail.noMovements.description')}
              </p>
            </div>
            {onTransfer && (
              <Button variant="outline" size="sm" onClick={onTransfer}>
                <ArrowLeftRight className="size-4" />
                {t('actions.transferQueen')}
              </Button>
            )}
          </div>
        ) : (
          <ol>
            {stays.map(stay => (
              <li
                key={stay.id}
                className="group relative flex gap-3 pb-6 last:pb-0"
              >
                <span
                  aria-hidden
                  className="absolute top-4 bottom-0 left-[5px] w-px bg-border group-last:hidden"
                />
                <span
                  aria-hidden
                  className={cn(
                    'relative mt-1.5 size-[11px] shrink-0 rounded-full border-2',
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
                    {fromOtherApiary.has(stay.id) && (
                      <StatusPill size="sm" tone="info">
                        {t('timeline.apiaryChanged')}
                      </StatusPill>
                    )}
                    {stay.arrival?.reason === NOT_RECORDED && (
                      <StatusPill size="sm" tone="warning">
                        {t('timeline.checkDate')}
                      </StatusPill>
                    )}
                  </div>
                  <p className="text-sm tabular-nums text-muted-foreground">
                    <StayPeriod stay={stay} queen={queen} />
                  </p>
                  {stay.arrival?.reason && (
                    <p className="text-sm">
                      {movementReason(t, stay.arrival.reason)}
                    </p>
                  )}
                  {stay.arrival?.notes && (
                    <p className="whitespace-pre-line text-sm text-foreground/80">
                      {stay.arrival.notes}
                    </p>
                  )}
                </div>
                {onTransfer && stay.arrival && (
                  <MovementMenu
                    movement={stay.arrival}
                    canDelete={
                      !stay.arrival.isLinked && queen.movements.length > 1
                    }
                    onAction={setAction}
                  />
                )}
              </li>
            ))}
          </ol>
        )}
      </CardContent>
      <EditMovementDialog
        queen={queen}
        movement={action?.type === 'edit' ? action.movement : null}
        onClose={closeAction}
      />
      <DeleteMovementDialog
        queen={queen}
        movement={action?.type === 'delete' ? action.movement : null}
        onClose={closeAction}
      />
    </Card>
  );
};
