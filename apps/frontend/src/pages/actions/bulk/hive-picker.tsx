import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Search } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

interface PickerHive {
  id: string;
  name: string;
}

interface HivePickerProps {
  hives: readonly PickerHive[];
  selected: ReadonlySet<string>;
  onSelectedChange: (next: Set<string>) => void;
}

/** Filterable checkbox list of hives, with select all / clear visible. */
export const HivePicker = ({
  hives,
  selected,
  onSelectedChange,
}: HivePickerProps) => {
  const { t } = useTranslation('common');
  const [filter, setFilter] = useState('');

  const filteredHives = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return hives;
    return hives.filter(h => h.name.toLowerCase().includes(q));
  }, [hives, filter]);

  const allFilteredSelected =
    filteredHives.length > 0 && filteredHives.every(h => selected.has(h.id));
  const selectedCount = hives.filter(h => selected.has(h.id)).length;

  const toggleHive = (hiveId: string, checked: boolean) => {
    const next = new Set(selected);
    if (checked) next.add(hiveId);
    else next.delete(hiveId);
    onSelectedChange(next);
  };

  const toggleAllVisible = () => {
    const next = new Set(selected);
    for (const h of filteredHives) {
      if (allFilteredSelected) next.delete(h.id);
      else next.add(h.id);
    }
    onSelectedChange(next);
  };

  return (
    <section>
      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {t('bulkAdd.sections.hives')}
        </h2>
        <div className="flex items-center gap-3 text-xs">
          <button
            type="button"
            className="rounded-sm text-muted-foreground outline-none hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
            onClick={toggleAllVisible}
            disabled={filteredHives.length === 0}
          >
            {allFilteredSelected
              ? t('bulkAdd.hives.clearVisible')
              : t('bulkAdd.hives.selectAll')}
          </button>
          <span className="tabular-nums text-muted-foreground">
            {selectedCount}/{hives.length}
          </span>
        </div>
      </div>

      <div className="relative mb-2">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={filter}
          onChange={e => setFilter(e.target.value)}
          placeholder={t('bulkAdd.hives.filterPlaceholder')}
          aria-label={t('bulkAdd.hives.filterPlaceholder')}
          className="h-8 pl-8 text-sm"
        />
      </div>

      <div className="max-h-[calc(100vh-22rem)] min-h-[200px] overflow-y-auto rounded-md border bg-card">
        {filteredHives.length === 0 ? (
          <div className="px-3 py-6 text-center text-xs text-muted-foreground">
            {t('bulkAdd.hives.noMatches', { filter })}
          </div>
        ) : (
          filteredHives.map(hive => {
            const checked = selected.has(hive.id);
            return (
              <label
                key={hive.id}
                className={cn(
                  'flex cursor-pointer items-center gap-3 border-b px-3 py-2 text-sm last:border-b-0 hover:bg-accent/40',
                  checked && 'bg-accent/30',
                )}
              >
                <Checkbox
                  checked={checked}
                  onCheckedChange={c => toggleHive(hive.id, c === true)}
                />
                <span className="flex-1 truncate">{hive.name}</span>
              </label>
            );
          })
        )}
      </div>
    </section>
  );
};
