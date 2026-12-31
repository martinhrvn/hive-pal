import { MoreHorizontal } from 'lucide-react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.tsx';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ActiveQueen, QueenResponse, QueenStatus } from 'shared-schemas';
import { StatusPill } from '@/components/common/status-pill';
import { useDateFormat } from '@/hooks/use-date-format';
import { useState } from 'react';
import { HiveFact } from './hive-fact';
import { QueenTransferDialog } from '@/pages/queen/components/queen-transfer-dialog';
import { getQueenColorClass } from '@/lib/queen-utils';
import { useUpdateQueen } from '@/api/hooks/useQueens';

const VirginPill = ({ status }: { status?: QueenStatus | null }) => {
  const { t } = useTranslation('queen');
  if (status !== 'VIRGIN') return null;
  return (
    <StatusPill tone="info" size="sm">
      {t('status.virgin')}
    </StatusPill>
  );
};

const ClippedPill = ({ clipped }: { clipped?: boolean }) => {
  const { t } = useTranslation('queen');
  if (!clipped) return null;
  return <StatusPill size="sm">{t('fields.clipped')}</StatusPill>;
};

const QueenColorDot = ({ color }: { color?: string | null }) => (
  <span
    className={`size-4 shrink-0 rounded-full border border-foreground/50 ${getQueenColorClass(color, 'bg-white')}`}
  />
);

const QueenActionsMenu: React.FC<{
  queen: ActiveQueen;
  hiveId?: string;
  onTransferClick: () => void;
  onQueenUpdated?: () => void;
}> = ({ queen, hiveId, onTransferClick, onQueenUpdated }) => {
  const { t } = useTranslation('queen');
  const { mutateAsync: updateQueen } = useUpdateQueen();

  const handleMarkQueenState = async (newState: 'DEAD' | 'REPLACED') => {
    await updateQueen({
      id: queen.id,
      data: {
        status: newState,
        replacedAt: new Date().toISOString(),
      },
    });
    onQueenUpdated?.();
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative -my-1 size-8 text-muted-foreground after:absolute after:-inset-1.5 hover:text-foreground"
          aria-label={t('actions.title')}
        >
          <MoreHorizontal className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem asChild>
          <Link to={`/queens/${queen.id}`}>{t('actions.viewDetails')}</Link>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onTransferClick}>
          {t('actions.transferQueen')}
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to={`/queens/${queen.id}/edit`}>{t('actions.editQueen')}</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to={`/hives/${hiveId}/queens/create`}>
            {t('actions.replaceQueen')}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => handleMarkQueenState('DEAD')}>
          {t('actions.markAsDead')}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => handleMarkQueenState('REPLACED')}>
          {t('actions.markAsLostMissing')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

type QueenFactProps = {
  hiveId: string;
  activeQueen?: ActiveQueen | null;
  onQueenUpdated?: () => void;
};

export const QueenFact = ({
  hiveId,
  activeQueen,
  onQueenUpdated,
}: QueenFactProps) => {
  const { t } = useTranslation(['queen', 'hive']);
  const { formatDate } = useDateFormat();
  const [transferOpen, setTransferOpen] = useState(false);

  if (!activeQueen) {
    return (
      <HiveFact
        label={t('queen:singular')}
        value={t('hive:facts.noQueen')}
        detail={
          <Link
            to={`/hives/${hiveId}/queens/create`}
            className="font-medium text-foreground underline underline-offset-2 hover:no-underline"
          >
            {t('queen:actions.addQueen')}
          </Link>
        }
      />
    );
  }

  const details = [
    activeQueen.year,
    activeQueen.installedAt &&
      t('hive:facts.queenSince', { date: formatDate(activeQueen.installedAt) }),
  ].filter(Boolean);

  return (
    <>
      <HiveFact
        label={t('queen:singular')}
        value={
          <span className="flex flex-wrap items-center gap-2">
            <QueenColorDot color={activeQueen.color} />
            <Link
              to={`/queens/${activeQueen.id}`}
              className="truncate hover:underline"
            >
              {activeQueen.marking || t('queen:singular')}
            </Link>
            <VirginPill status={activeQueen.status} />
            <ClippedPill clipped={activeQueen.clipped} />
          </span>
        }
        detail={details.join(' · ')}
        aside={
          <QueenActionsMenu
            queen={activeQueen}
            hiveId={hiveId}
            onTransferClick={() => setTransferOpen(true)}
            onQueenUpdated={onQueenUpdated}
          />
        }
      />
      <QueenTransferDialog
        queen={activeQueen as QueenResponse}
        open={transferOpen}
        onOpenChange={setTransferOpen}
      />
    </>
  );
};
