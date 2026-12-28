import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useHivesWithBoxes } from '@/api/hooks';
import {
  HiveFigure,
  hiveFigureClassName,
} from '@/components/hive-minimap/hive-figure';
import { HiveGrid } from '@/components/hive-minimap/hive-grid';
import { HivesLoadError } from '@/components/hive-minimap/hives-load-error';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useHiveGroups } from '@/hooks/use-hive-groups';
import { groupHivesByCell } from '@/lib/hive-cells';
import type { HiveGroup } from '@/lib/hive-groups';
import { cn } from '@/lib/utils';
import type { HiveSelectProps } from './hive-select';

type Choice = Pick<HiveSelectProps, 'value' | 'onValueChange' | 'disabled'>;

/** One apiary's layout, then the hives that have no place on it. */
const ApiaryHives = ({
  group,
  value,
  onValueChange,
  disabled,
}: Choice & { group: HiveGroup }) => {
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
              disabled={disabled || !selectable.has(hive.id)}
              onClick={() => onValueChange(hive.id)}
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
            {cells.size > 0
              ? t('layout.unpositionedHives')
              : t('picker.noLayout')}
          </p>
          <div className="flex flex-wrap gap-2">
            {unplaced.map(hive => (
              <Button
                key={hive.id}
                type="button"
                size="sm"
                variant={hive.id === value ? 'default' : 'outline'}
                aria-pressed={hive.id === value}
                disabled={disabled}
                onClick={() => onValueChange(hive.id)}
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

/** Picks a hive by where it stands, one apiary at a time. */
export const HiveMapSelect = ({
  value,
  onValueChange,
  scope,
  excludeHiveId,
  noneLabel,
  disabled,
  className,
  id,
  'aria-describedby': describedBy,
}: Omit<HiveSelectProps, 'placeholder'>) => {
  const { t } = useTranslation('hive');
  const { groups, showApiaries, isLoading, isError, refetch } = useHiveGroups({
    scope,
    excludeHiveId,
  });
  const [chosenApiaryId, setChosenApiaryId] = useState<string | null>(null);

  if (isLoading) return <Skeleton className="h-32 w-full" />;
  if (isError) return <HivesLoadError onRetry={refetch} />;

  const groupOfValue = groups.find(group =>
    group.hives.some(hive => hive.id === value),
  );
  const shown =
    groups.find(group => group.apiary.id === chosenApiaryId) ??
    groupOfValue ??
    groups.at(0);
  const selectedHive = groupOfValue?.hives.find(hive => hive.id === value);

  return (
    <div
      id={id}
      aria-describedby={describedBy}
      role="group"
      aria-label={t('picker.map')}
      className={cn('min-w-0 space-y-3 rounded-md border p-3', className)}
    >
      {showApiaries && shown && (
        <Select value={shown.apiary.id} onValueChange={setChosenApiaryId}>
          <SelectTrigger
            size="sm"
            className="w-full"
            aria-label={t('fields.apiary')}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {groups.map(({ apiary }) => (
              <SelectItem key={apiary.id} value={apiary.id}>
                {apiary.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      {shown ? (
        <ApiaryHives
          key={shown.apiary.id}
          group={shown}
          value={value}
          onValueChange={onValueChange}
          disabled={disabled}
        />
      ) : (
        <p className="text-sm text-muted-foreground">{t('picker.noHives')}</p>
      )}
      {noneLabel && (
        <Button
          type="button"
          size="sm"
          variant={value === '' ? 'default' : 'outline'}
          aria-pressed={value === ''}
          disabled={disabled}
          onClick={() => onValueChange('')}
        >
          {noneLabel}
        </Button>
      )}
      {selectedHive && groupOfValue && (
        // The chosen hive may be in an apiary that isn't on screen
        <p aria-live="polite" className="text-sm font-medium">
          {showApiaries
            ? t('picker.selectedInApiary', {
                hive: selectedHive.name,
                apiary: groupOfValue.apiary.name,
              })
            : t('picker.selected', { hive: selectedHive.name })}
        </p>
      )}
    </div>
  );
};
