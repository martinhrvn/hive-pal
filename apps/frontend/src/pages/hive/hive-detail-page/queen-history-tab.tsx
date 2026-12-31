import { Link } from 'react-router';
import { Crown, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useHiveQueenHistory } from '@/api/hooks/useQueens';
import { useTranslation } from 'react-i18next';
import { ActiveQueen } from 'shared-schemas';
import { QueenTable } from '@/pages/queen/components/queen-table';

type QueenHistoryTabProps = {
  hiveId: string;
  activeQueen?: ActiveQueen | null;
};

export const QueenHistoryTab: React.FC<QueenHistoryTabProps> = ({
  hiveId,
  activeQueen,
}) => {
  const { data: queens, isLoading } = useHiveQueenHistory(hiveId);
  const { t } = useTranslation('queen');

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (!queens || queens.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <Crown className="size-12 text-muted-foreground mb-4" />
        <p className="text-muted-foreground mb-4">{t('list.noHiveHistory')}</p>
        <Button size="sm" asChild>
          <Link to={`/hives/${hiveId}/queens/create`}>
            <Plus className="size-4" />
            {t('actions.addQueen')}
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">{t('title')}</h3>
        <div className="flex gap-2">
          {activeQueen && (
            <Button variant="outline" size="sm" asChild>
              <Link to={`/queens/${activeQueen.id}`}>
                {t('actions.viewDetails')}
              </Link>
            </Button>
          )}
          <Button size="sm" asChild>
            <Link to={`/hives/${hiveId}/queens/create`}>
              <Plus className="size-4" />
              {activeQueen ? t('actions.replaceQueen') : t('actions.addQueen')}
            </Link>
          </Button>
        </div>
      </div>
      <QueenTable queens={queens} showReplaced />
    </div>
  );
};
