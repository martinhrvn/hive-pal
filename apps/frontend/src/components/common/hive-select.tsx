import { useTranslation } from 'react-i18next';
import { useHiveGroups, type HiveScope } from '@/hooks/use-hive-groups';
import { HivesLoadError } from '@/components/hive-minimap/hives-load-error';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';

// Radix Select can't hold an empty string as an item value
const NONE = 'none';

export interface HiveSelectProps {
  /** The hive's id, or '' for none. */
  readonly value: string;
  readonly onValueChange: (hiveId: string) => void;
  /** Which apiaries to offer hives from; defaults to the one being viewed. */
  readonly scope?: HiveScope;
  readonly excludeHiveId?: string | null;
  /** Offers "no hive" as a choice, under this name. */
  readonly noneLabel?: string;
  readonly placeholder?: string;
  readonly disabled?: boolean;
  readonly className?: string;
  // Set by FormControl
  readonly id?: string;
  readonly 'aria-describedby'?: string;
  readonly 'aria-invalid'?: boolean;
}

/** Picks a hive from a list, grouped by apiary when there are several. */
export const HiveSelect = ({
  value,
  onValueChange,
  scope,
  excludeHiveId,
  noneLabel,
  placeholder,
  disabled,
  ...triggerProps
}: HiveSelectProps) => {
  const { t } = useTranslation('hive');
  const { groups, showApiaries, isLoading, isError, refetch } = useHiveGroups({
    scope,
    excludeHiveId,
  });

  if (isLoading) return <Skeleton className="h-9 w-full" />;
  if (isError) return <HivesLoadError onRetry={refetch} />;
  if (groups.length === 0 && !noneLabel) {
    return (
      <p className="text-sm text-muted-foreground">{t('picker.noHives')}</p>
    );
  }

  return (
    <Select
      value={value || (noneLabel ? NONE : '')}
      onValueChange={next => onValueChange(next === NONE ? '' : next)}
      disabled={disabled}
    >
      <SelectTrigger {...triggerProps}>
        <SelectValue placeholder={placeholder ?? t('picker.placeholder')} />
      </SelectTrigger>
      <SelectContent>
        {noneLabel && <SelectItem value={NONE}>{noneLabel}</SelectItem>}
        {groups.map(({ apiary, hives }) => (
          <SelectGroup key={apiary.id}>
            {showApiaries && <SelectLabel>{apiary.name}</SelectLabel>}
            {hives.map(hive => (
              <SelectItem key={hive.id} value={hive.id}>
                {hive.name}
              </SelectItem>
            ))}
          </SelectGroup>
        ))}
      </SelectContent>
    </Select>
  );
};
