import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, ChevronDown, Map as MapIcon } from 'lucide-react';
import { HivesLoadError } from '@/components/hive-minimap/hives-load-error';
import { Button } from '@/components/ui/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Skeleton } from '@/components/ui/skeleton';
import { useHiveGroups, type HiveScope } from '@/hooks/use-hive-groups';
import { filterHiveGroups, type HiveGroup } from '@/lib/hive-groups';
import { cn } from '@/lib/utils';
import { HiveSelectMap } from './hive-select-map';

// cmdk can't highlight an item whose value is an empty string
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

interface HiveChoicesProps {
  readonly groups: HiveGroup[];
  readonly value: string;
  readonly noneLabel?: string;
  readonly onSelect: (hiveId: string) => void;
}

const SelectedMark = ({ isSelected }: { isSelected: boolean }) => (
  <Check
    aria-hidden
    className={cn('ml-auto text-honey', !isSelected && 'invisible')}
  />
);

/** The searchable options, by apiary. */
const HiveOptions = ({
  groups,
  value,
  noneLabel,
  onSelect,
  onShowMap,
}: HiveChoicesProps & { readonly onShowMap: (apiaryId: string) => void }) => {
  const { t } = useTranslation(['hive', 'common']);
  const [search, setSearch] = useState('');
  const matches = filterHiveGroups(groups, search);

  return (
    <Command
      // filterHiveGroups keeps the hives in order; cmdk would rank them
      shouldFilter={false}
      defaultValue={value || (noneLabel ? NONE : undefined)}
      label={t('hive:picker.placeholder')}
      className="min-h-0"
    >
      <CommandInput
        autoFocus
        value={search}
        onValueChange={setSearch}
        placeholder={t('hive:picker.search')}
      />
      <CommandList label={t('hive:picker.placeholder')}>
        <CommandEmpty>{t('common:table.noResults')}</CommandEmpty>
        {noneLabel && !search.trim() && (
          <CommandGroup>
            <CommandItem value={NONE} onSelect={() => onSelect('')}>
              {noneLabel}
              <SelectedMark isSelected={value === ''} />
            </CommandItem>
          </CommandGroup>
        )}
        {matches.map(({ apiary, hives, hasLayout }) => (
          <div key={apiary.id} className="relative">
            <CommandGroup heading={apiary.name}>
              {hives.map(hive => (
                <CommandItem
                  key={hive.id}
                  value={hive.id}
                  onSelect={() => onSelect(hive.id)}
                >
                  <span className="truncate">{hive.name}</span>
                  <SelectedMark isSelected={hive.id === value} />
                </CommandItem>
              ))}
            </CommandGroup>
            {hasLayout && (
              // Beside the group, as cmdk hides headings from screen readers
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                className="absolute top-1.5 right-1.5 text-muted-foreground after:absolute after:-inset-1.5"
                aria-label={t('hive:picker.showMap', { apiary: apiary.name })}
                title={t('hive:picker.showMap', { apiary: apiary.name })}
                onClick={() => onShowMap(apiary.id)}
                // Otherwise cmdk takes Enter as picking the highlighted hive
                onKeyDown={event => {
                  if (event.key === 'Enter') event.stopPropagation();
                }}
              >
                <MapIcon aria-hidden className="size-3.5" />
              </Button>
            )}
          </div>
        ))}
      </CommandList>
    </Command>
  );
};

// Lives inside PopoverContent, which unmounts on close, so every opening
// starts from the full list.
const HiveChoices = ({ groups, value, ...props }: HiveChoicesProps) => {
  const [mapApiaryId, setMapApiaryId] = useState<string | null>(null);
  const mapGroup = groups.find(group => group.apiary.id === mapApiaryId);

  return mapGroup ? (
    <HiveSelectMap
      group={mapGroup}
      value={value}
      onSelect={props.onSelect}
      onBack={() => setMapApiaryId(null)}
    />
  ) : (
    <HiveOptions
      groups={groups}
      value={value}
      onShowMap={setMapApiaryId}
      {...props}
    />
  );
};

/**
 * Picks a hive from a searchable list. An apiary with a layout can also show
 * its map in place of the options.
 */
export const HiveSelect = ({
  value,
  onValueChange,
  scope,
  excludeHiveId,
  noneLabel,
  placeholder,
  className,
  ...triggerProps
}: HiveSelectProps) => {
  const { t } = useTranslation('hive');
  const [open, setOpen] = useState(false);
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

  const selectedGroup = groups.find(group =>
    group.hives.some(hive => hive.id === value),
  );
  const selectedHive = selectedGroup?.hives.find(hive => hive.id === value);
  const label = selectedHive?.name ?? (value === '' ? noneLabel : undefined);

  return (
    // Modal, or the list can't be scrolled with the wheel inside a dialog
    <Popover modal open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={cn('min-w-0 justify-between font-normal', className)}
          {...triggerProps}
        >
          <span className={cn('truncate', !label && 'text-muted-foreground')}>
            {label ?? placeholder ?? t('picker.placeholder')}
            {showApiaries && selectedGroup && (
              <span className="ml-2 text-muted-foreground">
                {selectedGroup.apiary.name}
              </span>
            )}
          </span>
          <ChevronDown aria-hidden className="opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        collisionPadding={8}
        // A wide layout may outgrow the field, but not the screen
        className="flex max-h-(--radix-popover-content-available-height) w-fit max-w-(--radix-popover-content-available-width) min-w-(--radix-popover-trigger-width) flex-col overflow-hidden p-0"
      >
        <HiveChoices
          groups={groups}
          value={value}
          noneLabel={noneLabel}
          onSelect={hiveId => {
            onValueChange(hiveId);
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
};
