import { useCallback, useMemo, useState, type KeyboardEvent } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { HomeIcon } from 'lucide-react';
import type { HiveWithBoxesResponse } from 'shared-schemas';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { EmptyState } from '@/components/dashboard/empty-state';
import { useHivesWithBoxes } from '@/api/hooks/useHives';
import { useCreateInspection } from '@/api/hooks/useInspections';
import { useWeatherForDate } from '@/api/hooks/useWeather';
import { useIsMobile } from '@/hooks/use-mobile';
import { trackEvent } from '@/lib/analytics';
import { mapWeatherConditionToForm } from '@/utils/weather-mapping';
import {
  columnsForMode,
  type InspectionMode,
  type SheetColumnKey,
  type SheetRow,
} from './columns';
import { buildSheetInspectionPayload, isRowFilled } from './build-payload';
import { SheetColumnPicker } from './sheet-column-picker';
import { SheetFooter } from './sheet-footer';
import { SheetCard, SheetTableRow, type RowStatus } from './sheet-row';
import { SheetRowsSkeleton } from './sheet-skeleton';
import { SheetToolbar } from './sheet-toolbar';
import { SheetWeather } from './sheet-weather';
import {
  emptyDraft,
  useSheetColumns,
  useSheetDraft,
  type WeatherOverride,
} from './use-sheet-storage';

const NO_WEATHER: WeatherOverride = {
  temperature: null,
  weatherConditions: null,
};

const broodFrameTotal = (hive: HiveWithBoxesResponse): number | null =>
  hive.boxes
    .filter(box => box.type === 'BROOD')
    .reduce((sum, box) => sum + box.frameCount, 0) || null;

const withRowValue = (
  row: SheetRow | undefined,
  key: SheetColumnKey,
  value: unknown,
): SheetRow => {
  const current = row ?? { observations: {} };
  if (key === 'notes') {
    return { ...current, notes: (value as string | null) ?? undefined };
  }
  return {
    ...current,
    observations: { ...current.observations, [key]: value },
  };
};

const withoutId = (ids: Set<string>, id: string): Set<string> => {
  if (!ids.has(id)) return ids;
  const next = new Set(ids);
  next.delete(id);
  return next;
};

interface SavedRow {
  inspectionId: string;
  row: SheetRow;
}

// Arrow up/down (and Enter in a text field) move to the same column in the
// neighbouring row, spreadsheet style. Tab already moves along the row.
const handleGridKeyDown = (e: KeyboardEvent<HTMLElement>) => {
  const target = e.target as HTMLElement;
  const { row, col } = target.dataset;
  if (row === undefined || col === undefined) return;
  // Select triggers use the arrow keys to open their list.
  if (target.getAttribute('role') === 'combobox') return;

  let delta = 0;
  if (e.key === 'ArrowDown') delta = 1;
  else if (e.key === 'ArrowUp') delta = -1;
  else if (e.key === 'Enter' && target.tagName === 'INPUT') {
    delta = e.shiftKey ? -1 : 1;
  }
  if (delta === 0) return;

  const next = e.currentTarget.querySelector<HTMLElement>(
    `[data-row="${Number(row) + delta}"][data-col="${col}"]`,
  );
  if (next) {
    e.preventDefault();
    next.focus();
  }
};

interface BulkInspectionSheetProps {
  apiaryId: string;
  mode: InspectionMode;
}

/**
 * One row per hive of an apiary, one column per observation. Date, time and
 * weather are set once for the whole sheet; saving creates an inspection for
 * every row that has something filled in.
 */
export const BulkInspectionSheet = ({
  apiaryId,
  mode,
}: BulkInspectionSheetProps) => {
  const { t } = useTranslation(['inspection', 'common']);
  const isMobile = useIsMobile();

  const [draft, setDraft] = useSheetDraft(apiaryId);
  const [visibleKeys, toggleColumn] = useSheetColumns(mode);
  const [savedRows, setSavedRows] = useState<Record<string, SavedRow>>({});
  const [failedIds, setFailedIds] = useState<Set<string>>(() => new Set());
  const [isSaving, setIsSaving] = useState(false);

  const { data: hives = [], isLoading } = useHivesWithBoxes({ apiaryId });
  const { mutateAsync: createInspection } = useCreateInspection();

  const date = new Date(draft.date);
  const isFuture = date > new Date();
  const { data: weatherData } = useWeatherForDate(
    apiaryId,
    format(date, 'yyyy-MM-dd'),
    { enabled: !isFuture },
  );

  // Weather data fills the header until the user edits it.
  const autoWeather: WeatherOverride | null =
    weatherData && !isFuture
      ? {
          temperature: Math.round(weatherData.temperature),
          weatherConditions: mapWeatherConditionToForm(weatherData.condition),
        }
      : null;
  const weather = draft.weatherOverride ?? autoWeather ?? NO_WEATHER;

  const modeColumns = useMemo(() => columnsForMode(mode), [mode]);
  // Stable between keystrokes so the memoised rows can skip re-rendering.
  const columns = useMemo(
    () => modeColumns.filter(column => visibleKeys.includes(column.key)),
    [modeColumns, visibleKeys],
  );

  const pendingHives = hives.filter(
    hive => !savedRows[hive.id] && isRowFilled(draft.rows[hive.id]),
  );

  // Stable handlers (functional updates only) keep the rows memoised.
  const setCell = useCallback(
    (hiveId: string, key: SheetColumnKey, value: unknown) => {
      setDraft(prev => {
        const nextRow = withRowValue(prev.rows[hiveId], key, value);
        const rows = { ...prev.rows };
        if (isRowFilled(nextRow)) rows[hiveId] = nextRow;
        else delete rows[hiveId];
        return { ...prev, rows };
      });
      setFailedIds(prev => withoutId(prev, hiveId));
    },
    [setDraft],
  );

  const clearRow = useCallback(
    (hiveId: string) => {
      setDraft(prev => {
        const rows = { ...prev.rows };
        delete rows[hiveId];
        return { ...prev, rows };
      });
      setFailedIds(prev => withoutId(prev, hiveId));
    },
    [setDraft],
  );

  const handleClearSheet = () => {
    const previous = draft;
    setDraft(emptyDraft());
    setSavedRows({});
    setFailedIds(new Set());
    toast(t('inspection:bulk.toast.cleared'), {
      action: {
        label: t('inspection:bulk.undo'),
        onClick: () => setDraft(previous),
      },
    });
  };

  const handleSave = async () => {
    if (pendingHives.length === 0) return;
    setIsSaving(true);
    try {
      const header = { date, isAllDay: draft.isAllDay, ...weather };
      const results = await Promise.allSettled(
        pendingHives.map(hive =>
          createInspection({
            data: buildSheetInspectionPayload({
              hiveId: hive.id,
              row: draft.rows[hive.id],
              header,
              mode,
              totalFrames: broodFrameTotal(hive),
            }),
            apiaryId,
          }),
        ),
      );

      const saved: Record<string, SavedRow> = {};
      const failed = new Set<string>();
      results.forEach((result, i) => {
        const hive = pendingHives[i];
        if (result.status === 'fulfilled') {
          saved[hive.id] = {
            inspectionId: result.value.id,
            row: draft.rows[hive.id],
          };
        } else {
          failed.add(hive.id);
        }
      });

      setSavedRows(prev => ({ ...prev, ...saved }));
      setFailedIds(failed);
      // Saved rows leave the stored draft; failed ones stay for a retry.
      setDraft(prev => {
        const rows = { ...prev.rows };
        for (const hiveId of Object.keys(saved)) delete rows[hiveId];
        return { ...prev, rows };
      });

      const savedCount = Object.keys(saved).length;
      if (failed.size === 0) {
        toast.success(t('inspection:bulk.toast.saved', { count: savedCount }));
      } else {
        toast.error(
          t('inspection:bulk.toast.partial', {
            saved: savedCount,
            failed: failed.size,
          }),
        );
      }
      trackEvent('Bulk Inspection Saved', {
        saved: savedCount,
        failed: failed.size,
        mode,
        columns: columns.length,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const rowStatus = (hiveId: string): RowStatus => {
    if (savedRows[hiveId]) return 'saved';
    if (failedIds.has(hiveId)) return 'failed';
    return isRowFilled(draft.rows[hiveId]) ? 'filled' : 'idle';
  };

  const rowProps = (hive: HiveWithBoxesResponse, rowIndex: number) => ({
    hive,
    rowIndex,
    values: savedRows[hive.id]?.row ?? draft.rows[hive.id],
    status: rowStatus(hive.id),
    savedInspectionId: savedRows[hive.id]?.inspectionId,
    columns,
    mode,
    isSaving,
    onCellChange: setCell,
    onClearRow: clearRow,
  });

  const renderBody = () => {
    if (isLoading) return <SheetRowsSkeleton />;
    // Phones get one card per hive; the table is built for a desktop keyboard.
    if (isMobile) {
      return (
        <div className="space-y-3">
          {hives.map((hive, rowIndex) => (
            <SheetCard key={hive.id} {...rowProps(hive, rowIndex)} />
          ))}
        </div>
      );
    }

    return (
      // contain: inline-size stops the table's natural width from widening
      // the page; it scrolls inside its own container instead.
      <div
        onKeyDown={handleGridKeyDown}
        className="rounded-xl border bg-card shadow-sm [contain:inline-size]"
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="sticky left-0 z-10 min-w-40 bg-card">
                {t('inspection:fields.hive')}
              </TableHead>
              {columns.map(column => (
                <TableHead
                  key={column.key}
                  className={
                    column.kind === 'text' ? 'text-xs' : 'text-center text-xs'
                  }
                >
                  {t(`inspection:${column.labelKey}`)}
                </TableHead>
              ))}
              <TableHead className="w-20">
                <span className="sr-only">{t('inspection:fields.status')}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {hives.map((hive, rowIndex) => (
              <SheetTableRow key={hive.id} {...rowProps(hive, rowIndex)} />
            ))}
          </TableBody>
        </Table>
      </div>
    );
  };

  // Nothing to fill in: skip the toolbar and footer, just offer a way out.
  if (!isLoading && hives.length === 0) {
    return (
      <EmptyState
        icon={<HomeIcon />}
        title={t('inspection:bulk.noHivesTitle')}
        description={t('inspection:bulk.noHives')}
      >
        <Button asChild>
          <Link to="/hives/create">{t('common:actions.newHive')}</Link>
        </Button>
      </EmptyState>
    );
  }

  return (
    <div className="min-w-0 space-y-4">
      <SheetToolbar
        date={date}
        isAllDay={draft.isAllDay}
        onDateChange={next =>
          setDraft(prev => ({ ...prev, date: next.toISOString() }))
        }
        onIsAllDayChange={isAllDay => setDraft(prev => ({ ...prev, isAllDay }))}
      >
        <SheetWeather
          value={weather}
          onChange={weatherOverride =>
            setDraft(prev => ({ ...prev, weatherOverride }))
          }
        >
          {autoWeather ? (
            <WeatherSourceHint
              isOverridden={draft.weatherOverride !== null}
              onReset={() =>
                setDraft(prev => ({ ...prev, weatherOverride: null }))
              }
            />
          ) : null}
        </SheetWeather>
        <div className="lg:ml-auto">
          <SheetColumnPicker
            columns={modeColumns}
            visible={visibleKeys}
            onToggle={toggleColumn}
          />
        </div>
      </SheetToolbar>
      {renderBody()}
      <SheetFooter
        pendingCount={pendingHives.length}
        totalCount={hives.length}
        canClear={
          Object.keys(draft.rows).length > 0 ||
          Object.keys(savedRows).length > 0 ||
          draft.weatherOverride !== null
        }
        isSaving={isSaving}
        onClear={handleClearSheet}
        onSave={handleSave}
      />
    </div>
  );
};

/** Says the weather came from the weather data, or offers to go back to it. */
const WeatherSourceHint = ({
  isOverridden,
  onReset,
}: {
  isOverridden: boolean;
  onReset: () => void;
}) => {
  const { t } = useTranslation('inspection');
  if (!isOverridden) {
    return (
      <span className="text-xs text-muted-foreground">
        {t('bulk.weather.auto')}
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={onReset}
      className="rounded-md text-xs text-muted-foreground outline-none hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring"
    >
      {t('bulk.weather.reset')}
    </button>
  );
};
