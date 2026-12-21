import { useMemo, useState, type KeyboardEvent } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { format } from 'date-fns';
import { toast } from 'sonner';
import {
  AlertCircle,
  CalendarIcon,
  CheckCircle2,
  Eraser,
  Save,
  X,
} from 'lucide-react';
import type { HiveWithBoxesResponse } from 'shared-schemas';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { InspectionDateTimePicker } from '@/components/inspection-date-time-picker';
import { useHivesWithBoxes } from '@/api/hooks/useHives';
import { useCreateInspection } from '@/api/hooks/useInspections';
import { useWeatherForDate } from '@/api/hooks/useWeather';
import { useDateFormat } from '@/hooks/use-date-format';
import { useIsMobile } from '@/hooks/use-mobile';
import { trackEvent } from '@/lib/analytics';
import { cn } from '@/lib/utils';
import { mapWeatherConditionToForm } from '@/utils/weather-mapping';
import {
  columnsForMode,
  type InspectionMode,
  type SheetColumn,
  type SheetColumnKey,
  type SheetRow,
} from './columns';
import { buildSheetInspectionPayload, isRowFilled } from './build-payload';
import { SheetField } from './sheet-field';
import { SheetColumnPicker } from './sheet-column-picker';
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
  const { formatDate, weekStartsOn } = useDateFormat();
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
  const columns = modeColumns.filter(column =>
    visibleKeys.includes(column.key),
  );

  const pendingHives = hives.filter(
    hive => !savedRows[hive.id] && isRowFilled(draft.rows[hive.id]),
  );

  const setCell = (hiveId: string, key: SheetColumnKey, value: unknown) => {
    setDraft(prev => {
      const nextRow = withRowValue(prev.rows[hiveId], key, value);
      const rows = { ...prev.rows };
      if (isRowFilled(nextRow)) rows[hiveId] = nextRow;
      else delete rows[hiveId];
      return { ...prev, rows };
    });
    if (failedIds.has(hiveId)) {
      setFailedIds(prev => {
        const next = new Set(prev);
        next.delete(hiveId);
        return next;
      });
    }
  };

  const clearRow = (hiveId: string) => {
    setDraft(prev => {
      const rows = { ...prev.rows };
      delete rows[hiveId];
      return { ...prev, rows };
    });
  };

  const setDate = (next: Date) =>
    setDraft(prev => ({ ...prev, date: next.toISOString() }));

  // Picking a day keeps the time already set.
  const handleDaySelect = (day: Date | undefined) => {
    if (!day) return;
    const next = new Date(day);
    next.setHours(date.getHours(), date.getMinutes(), 0, 0);
    setDate(next);
  };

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

  const columnLabel = (column: SheetColumn) =>
    t(`inspection:${column.labelKey}`);

  const renderStatus = (hive: HiveWithBoxesResponse) => {
    const saved = savedRows[hive.id];
    if (saved) {
      return (
        <Link
          to={`/inspections/${saved.inspectionId}`}
          className="inline-flex items-center gap-1 text-xs text-success-foreground hover:underline"
        >
          <CheckCircle2 className="size-4" />
          {t('inspection:bulk.row.saved')}
        </Link>
      );
    }
    if (failedIds.has(hive.id)) {
      return (
        <span className="inline-flex items-center gap-1 text-xs text-destructive">
          <AlertCircle className="size-4" />
          {t('inspection:bulk.row.failed')}
        </span>
      );
    }
    if (isRowFilled(draft.rows[hive.id])) {
      return (
        <Button
          variant="ghost"
          size="icon"
          className="size-7"
          onClick={() => clearRow(hive.id)}
          aria-label={t('inspection:bulk.row.clear', { hive: hive.name })}
          title={t('inspection:bulk.row.clear', { hive: hive.name })}
        >
          <X className="size-4" />
        </Button>
      );
    }
    return null;
  };

  const renderHiveName = (hive: HiveWithBoxesResponse) => (
    <div className="min-w-0">
      <div className="truncate font-medium">{hive.name}</div>
      {hive.lastInspectionDate && (
        <div className="text-xs text-muted-foreground">
          {t('inspection:bulk.row.lastInspected', {
            date: formatDate(hive.lastInspectionDate),
          })}
        </div>
      )}
    </div>
  );

  const renderField = (
    hive: HiveWithBoxesResponse,
    column: SheetColumn,
    rowIndex: number,
  ) => {
    const saved = savedRows[hive.id];
    return (
      <SheetField
        column={column}
        mode={mode}
        row={saved?.row ?? draft.rows[hive.id]}
        label={`${hive.name}: ${columnLabel(column)}`}
        position={{ 'data-row': rowIndex, 'data-col': column.key }}
        disabled={!!saved || isSaving}
        placeholder={
          column.key === 'strength' && hive.lastInspectionStrength != null
            ? String(hive.lastInspectionStrength)
            : undefined
        }
        onChange={value => setCell(hive.id, column.key, value)}
      />
    );
  };

  const toolbar = (
    <div className="flex flex-col gap-4 rounded-md border bg-card p-4 lg:flex-row lg:flex-wrap lg:items-center lg:gap-x-6">
      <div className="flex flex-wrap items-center gap-3">
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" className="justify-start font-normal">
              <CalendarIcon className="mr-2 size-4" />
              {formatDate(date)}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <Calendar
              mode="single"
              selected={date}
              onSelect={handleDaySelect}
              weekStartsOn={weekStartsOn}
              autoFocus
            />
          </PopoverContent>
        </Popover>
        <InspectionDateTimePicker
          date={date}
          isAllDay={draft.isAllDay}
          onDateChange={setDate}
          onIsAllDayChange={isAllDay =>
            setDraft(prev => ({ ...prev, isAllDay }))
          }
          switchId="bulk-inspection-all-day"
        />
      </div>
      <SheetWeather
        value={weather}
        onChange={weatherOverride =>
          setDraft(prev => ({ ...prev, weatherOverride }))
        }
      >
        {autoWeather ? (
          draft.weatherOverride ? (
            <button
              type="button"
              onClick={() =>
                setDraft(prev => ({ ...prev, weatherOverride: null }))
              }
              className="text-xs text-muted-foreground hover:text-foreground hover:underline"
            >
              {t('inspection:bulk.weather.reset')}
            </button>
          ) : (
            <span className="text-xs text-muted-foreground">
              {t('inspection:bulk.weather.auto')}
            </span>
          )
        ) : null}
      </SheetWeather>
      <div className="lg:ml-auto">
        <SheetColumnPicker
          columns={modeColumns}
          visible={visibleKeys}
          onToggle={toggleColumn}
        />
      </div>
    </div>
  );

  const renderBody = () => {
    if (isLoading) return <Skeleton className="h-64 w-full" />;
    if (hives.length === 0) {
      return (
        <div className="rounded-md border bg-card px-4 py-10 text-center text-sm text-muted-foreground">
          {t('inspection:bulk.noHives')}
        </div>
      );
    }

    // Phones get one card per hive; the table is built for a desktop keyboard.
    if (isMobile) {
      return (
        <div className="space-y-3">
          {hives.map((hive, rowIndex) => (
            <section
              key={hive.id}
              aria-label={hive.name}
              className={cn(
                'rounded-md border bg-card p-3',
                savedRows[hive.id] && 'opacity-70',
              )}
            >
              <div className="mb-3 flex items-start justify-between gap-2">
                {renderHiveName(hive)}
                {renderStatus(hive)}
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                {columns.map(column => (
                  <div
                    key={column.key}
                    className={cn(
                      'flex items-center justify-between gap-2',
                      column.kind === 'text' &&
                        'col-span-2 flex-col items-stretch',
                    )}
                  >
                    <span className="text-xs text-muted-foreground">
                      {columnLabel(column)}
                    </span>
                    {renderField(hive, column, rowIndex)}
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      );
    }

    return (
      // contain: inline-size stops the table's natural width from widening
      // the page; it scrolls inside its own container instead.
      <div
        onKeyDown={handleGridKeyDown}
        className="rounded-md border bg-card [contain:inline-size]"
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
                  className={cn(
                    'text-xs',
                    column.kind !== 'text' && 'text-center',
                  )}
                >
                  {columnLabel(column)}
                </TableHead>
              ))}
              <TableHead className="w-20">
                <span className="sr-only">{t('inspection:fields.status')}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {hives.map((hive, rowIndex) => (
              <TableRow
                key={hive.id}
                className={cn(savedRows[hive.id] && 'opacity-70')}
              >
                <TableCell className="sticky left-0 z-10 max-w-56 bg-card">
                  {renderHiveName(hive)}
                </TableCell>
                {columns.map(column => (
                  <TableCell
                    key={column.key}
                    className={cn(
                      'py-1.5',
                      column.kind !== 'text' && 'text-center',
                    )}
                  >
                    {renderField(hive, column, rowIndex)}
                  </TableCell>
                ))}
                <TableCell className="whitespace-nowrap py-1.5">
                  {renderStatus(hive)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    );
  };

  const hasAnything =
    Object.keys(draft.rows).length > 0 ||
    Object.keys(savedRows).length > 0 ||
    draft.weatherOverride !== null;

  return (
    <div className="min-w-0 space-y-4">
      {toolbar}
      {renderBody()}
      <div className="sticky bottom-4 z-20 flex flex-wrap items-center justify-between gap-3 rounded-md border bg-background/95 p-3 shadow-sm backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="w-full text-xs text-muted-foreground sm:w-auto">
          {t('inspection:bulk.summary', {
            count: pendingHives.length,
            total: hives.length,
          })}
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleClearSheet}
            disabled={!hasAnything || isSaving}
          >
            <Eraser className="mr-2 size-4" />
            {t('inspection:bulk.clear')}
          </Button>
          <Button
            onClick={handleSave}
            disabled={pendingHives.length === 0 || isSaving}
          >
            <Save className="mr-2 size-4" />
            {isSaving
              ? t('inspection:bulk.saving')
              : pendingHives.length === 0
                ? t('inspection:bulk.saveNone')
                : t('inspection:bulk.save', { count: pendingHives.length })}
          </Button>
        </div>
      </div>
    </div>
  );
};
