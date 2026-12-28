import { useMemo } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { groupHivesByCell } from '@/lib/hive-cells';
import { cn } from '@/lib/utils';
import { useHivesWithBoxes } from '@/api/hooks';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { HiveFigure, hiveFigureClassName } from './hive-figure';
import { HiveGrid } from './hive-grid';
import { HivesLoadError } from './hives-load-error';

interface HiveMinimapProps {
  apiaryId?: string;
  className?: string;
  highlightedHiveId?: string;
}

/** The apiary's layout; each hive links to its page. */
export const HiveMinimap = ({
  apiaryId,
  className,
  highlightedHiveId,
}: HiveMinimapProps) => {
  const { t } = useTranslation('hive');
  const {
    data: hives,
    isPending,
    refetch,
  } = useHivesWithBoxes({
    apiaryId,
    includeInactive: true,
  });
  const cells = useMemo(() => groupHivesByCell(hives ?? []).cells, [hives]);

  if (isPending) {
    return <Skeleton className={cn('h-32 w-full rounded-xl', className)} />;
  }
  if (!hives) {
    return (
      <HivesLoadError onRetry={() => void refetch()} className={className} />
    );
  }
  if (cells.size === 0) {
    return (
      <Card className={cn('p-4 text-sm text-muted-foreground', className)}>
        {t('layout.minimapEmpty')}
      </Card>
    );
  }

  return (
    <Card className={cn('p-4', className)}>
      <HiveGrid
        cells={cells}
        renderHive={hive => {
          const isHighlighted = hive.id === highlightedHiveId;
          return (
            <Link
              to={`/hives/${hive.id}`}
              title={hive.name}
              className={cn(
                hiveFigureClassName,
                'hover:scale-110 active:scale-105',
                isHighlighted && 'scale-110',
              )}
            >
              <HiveFigure hive={hive} isHighlighted={isHighlighted} />
            </Link>
          );
        }}
      />
    </Card>
  );
};
