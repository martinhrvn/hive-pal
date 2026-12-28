import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowLeft } from 'lucide-react';
import { useHivesWithBoxes } from '@/api/hooks';
import {
  HiveFigure,
  hiveFigureClassName,
} from '@/components/hive-minimap/hive-figure';
import { HiveGrid } from '@/components/hive-minimap/hive-grid';
import { HivesLoadError } from '@/components/hive-minimap/hives-load-error';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { groupHivesByCell } from '@/lib/hive-cells';
import type { HiveGroup } from '@/lib/hive-groups';
import { cn } from '@/lib/utils';

interface HiveSelectMapProps {
  readonly group: HiveGroup;
  /** The chosen hive's id, or '' for none. */
  readonly value: string;
  readonly onSelect: (hiveId: string) => void;
  readonly onBack: () => void;
}

/** One apiary's layout, then the hives that have no place on it. */
const ApiaryHives = ({
  group,
  value,
  onSelect,
}: Omit<HiveSelectMapProps, 'onBack'>) => {
  const { t } = useTranslation('hive');
  const {
    data: placedHives,
    isPending,
    refetch,
  } = useHivesWithBoxes({ apiaryId: group.apiary.id, includeInactive: true });
  const cells = useMemo(
    () => groupHivesByCell(placedHives ?? []).cells,
    [placedHives],
  );

  if (isPending) return <Skeleton className="h-32 w-full" />;
  if (!placedHives) return <HivesLoadError onRetry={() => void refetch()} />;

  const selectable = new Set(group.hives.map(hive => hive.id));
  const onMap = new Set([...cells.values()].flat().map(hive => hive.id));
  const unplaced = group.hives.filter(hive => !onMap.has(hive.id));

  return (
    <div className="space-y-3">
      <HiveGrid
        cells={cells}
        renderHive={hive => {
          const isSelected = hive.id === value;
          return (
            <button
              type="button"
              title={hive.name}
              aria-pressed={isSelected}
              // Hives that can't be picked stay, so the map still matches
              // what stands in the apiary.
              disabled={!selectable.has(hive.id)}
              onClick={() => onSelect(hive.id)}
              className={cn(
                hiveFigureClassName,
                'enabled:cursor-pointer enabled:hover:scale-110 enabled:active:scale-105 disabled:opacity-40',
                isSelected && 'scale-110',
              )}
            >
              <HiveFigure hive={hive} isHighlighted={isSelected} />
            </button>
          );
        }}
      />
      {unplaced.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">
            {t('layout.unpositionedHives')}
          </p>
          <div className="flex flex-wrap gap-2">
            {unplaced.map(hive => (
              <Button
                key={hive.id}
                type="button"
                size="sm"
                variant={hive.id === value ? 'default' : 'outline'}
                aria-pressed={hive.id === value}
                onClick={() => onSelect(hive.id)}
              >
                {hive.name}
              </Button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

/** Stands in for the options: picks a hive by where it is in its apiary. */
export const HiveSelectMap = ({
  group,
  onBack,
  ...choice
}: HiveSelectMapProps) => {
  const { t } = useTranslation('hive');
  return (
    <>
      <div className="flex shrink-0 items-center gap-1 border-b p-1">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          // The button that opened the map is gone, so focus needs a new home
          autoFocus
          aria-label={t('picker.backToList')}
          title={t('picker.backToList')}
          onClick={onBack}
        >
          <ArrowLeft aria-hidden />
        </Button>
        <span className="truncate text-sm font-medium">
          {group.apiary.name}
        </span>
      </div>
      <div className="min-h-0 overflow-y-auto p-3">
        <ApiaryHives group={group} {...choice} />
      </div>
    </>
  );
};
