import { createContext, memo, use, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { format, subMonths, isToday, isYesterday, startOfDay } from 'date-fns';
import {
  CalendarIcon,
  ActivityIcon,
  DropletsIcon,
  ChevronDownIcon,
  FileTextIcon,
  Crown,
  X,
  AlertCircle,
  Pencil,
  Trash2,
  ClipboardCheck,
  Camera,
  MoreVertical,
  CheckCircle,
  Undo2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  InspectionResponse,
  InspectionStatus,
  ActionResponse,
  ActionType,
  QuickCheckResponse,
  PhotoResponse,
  DocumentResponse,
  type ActionDetails,
  reminderObservationSchema,
  varroaLoad,
} from 'shared-schemas';
import {
  formatVarroaLoad,
  treatmentEfficacyLabel,
  varroaControlSummary,
  varroaMethodLabel,
} from '@/lib/varroa';
import {
  type ActionTone,
  actionTextClass,
  getActionMeta,
  maintenanceComponentLabel,
} from '@/lib/action-meta';
import {
  getFeedingAmountLabel,
  getFeedTypeLabel,
} from '@/utils/feed-type-label';
import { hiveStatusLabelKey } from '@/utils/status-colors';
import { Link } from 'react-router';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useScheduledInspectionActions } from '@/api/hooks/useScheduledInspectionActions';
import { useHive } from '@/api/hooks/useHives';
import { useDateFormat } from '@/hooks/use-date-format';
import { cn } from '@/lib/utils';
import { StatusPill } from './status-pill';
import { PhotoGallery } from './photo-gallery';
import { StandalonePhotoPreview } from './standalone-photo-preview';
import { DocumentDownloadLink } from './document-download-link';
import { TimelineInspectionDetails } from './timeline-inspection-details';
import { hasInspectionDetails } from './timeline-inspection-fields';

export type TimelineEvent = {
  id: string;
  date: string;
  type: 'inspection' | 'action' | 'note' | 'quick-check' | 'photo' | 'document';
  data:
    | InspectionResponse
    | ActionResponse
    | QuickCheckResponse
    | PhotoResponse
    | DocumentResponse;
};

/** A timeline event with values the list needs repeatedly, computed once. */
type DecoratedEvent = TimelineEvent & {
  timestamp: number;
  isOverdue: boolean;
};

export type EventTypeFilter =
  | 'all'
  | 'inspections'
  | 'feeding'
  | 'treatment'
  | 'harvest'
  | 'notes'
  | 'quick-checks'
  | 'photos'
  | 'documents'
  | 'other';

export type DateRangeFilter = 'all' | '1month' | '3months' | '6months' | 'year';

/**
 * Row interactions. Each handler is optional; omitting it hides the matching
 * control (e.g. no `onDeletePhoto` → no delete button on photos).
 */
export interface TimelineEventHandlers {
  onInspectionClick?: (inspection: InspectionResponse) => void;
  onActionClick?: (action: ActionResponse) => void;
  onEditAction?: (action: ActionResponse) => void;
  onDeleteAction?: (action: ActionResponse) => void;
  /** Shown on SPLIT actions only: fully revert the split (undo endpoint). */
  onUndoSplit?: (action: ActionResponse) => void;
  onDeleteQuickCheck?: (quickCheck: QuickCheckResponse) => void;
  onDeletePhoto?: (photo: PhotoResponse) => void;
  onDeleteDocument?: (document: DocumentResponse) => void;
}

export interface TimelineEventListProps {
  inspections: InspectionResponse[];
  actions: ActionResponse[];
  quickChecks: QuickCheckResponse[];
  photos?: PhotoResponse[];
  documents?: DocumentResponse[];
  isLoading?: boolean;
  maxDisplayed?: number;
  emptyMessage?: string;
  handlers?: TimelineEventHandlers;
  getHiveName?: (hiveId: string) => string | undefined;
  /** List of hives for the hive filter dropdown. When provided, a hive select is shown. */
  hives?: Array<{ id: string; name: string }>;
  /** Extra controls rendered at the end of the filter rail. */
  children?: React.ReactNode;
}

type TimelineRowContextValue = TimelineEventHandlers & {
  getHiveName?: (hiveId: string) => string | undefined;
  onDoInspection: (inspection: InspectionResponse) => void;
  onReschedule: (inspection: InspectionResponse) => void;
};

// Shared by every row so handlers aren't threaded through props.
const TimelineRowContext = createContext<TimelineRowContextValue | null>(null);

const useTimelineRow = () => {
  const ctx = use(TimelineRowContext);
  if (!ctx)
    throw new Error('Timeline rows must render inside TimelineEventList');
  return ctx;
};

const DATE_STYLES = {
  day: { month: 'short', day: 'numeric' },
  dayWithYear: { month: 'short', day: 'numeric', year: 'numeric' },
  weekday: { weekday: 'long' },
} as const satisfies Record<string, Intl.DateTimeFormatOptions>;

// One formatter per language and style, shared by every row and divider.
const dateFormatters = new Map<string, Intl.DateTimeFormat>();
const formatLocalized = (
  date: Date,
  language: string,
  style: keyof typeof DATE_STYLES,
): string => {
  const key = `${language}:${style}`;
  let formatter = dateFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(language, DATE_STYLES[style]);
    dateFormatters.set(key, formatter);
  }
  return formatter.format(date);
};

const formatEntryDate = (
  date: string,
  t: TFunction,
  language: string,
): string => {
  const d = new Date(date);
  if (isToday(d)) return t('common:timeline.today');
  if (isYesterday(d)) return t('common:timeline.yesterday');
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return formatLocalized(d, language, sameYear ? 'day' : 'dayWithYear');
};

const formatDayContext = (
  date: Date,
  t: TFunction,
  language: string,
): string => {
  if (isToday(date)) return t('common:timeline.today');
  if (isYesterday(date)) return t('common:timeline.yesterday');
  return formatLocalized(date, language, 'weekday');
};

const HEXAGON_CLIP =
  'polygon(50% 0%, 93% 25%, 93% 75%, 50% 100%, 7% 75%, 7% 25%)';

// Categorical marker palette: each event kind keeps a recognisable hue.
type MarkerTone =
  | 'amber'
  | 'success'
  | 'rose'
  | 'info'
  | 'teal'
  | 'violet'
  | 'orange'
  | 'yellow'
  | 'stone'
  | 'red'
  | 'scheduled';

const markerToneClasses: Record<
  MarkerTone,
  { fill: string; ring: string; dot: string }
> = {
  amber: {
    fill: 'bg-honey',
    ring: 'bg-honey/25',
    dot: 'bg-honey-muted',
  },
  success: {
    fill: 'bg-success',
    ring: 'bg-success/25',
    dot: 'bg-success-muted',
  },
  rose: {
    fill: 'bg-rose-500 dark:bg-rose-400',
    ring: 'bg-rose-200/60 dark:bg-rose-500/20',
    dot: 'bg-rose-50 dark:bg-rose-950',
  },
  info: {
    fill: 'bg-info',
    ring: 'bg-info/25',
    dot: 'bg-info-muted',
  },
  teal: {
    fill: 'bg-teal-500 dark:bg-teal-400',
    ring: 'bg-teal-200/60 dark:bg-teal-500/20',
    dot: 'bg-teal-50 dark:bg-teal-950',
  },
  violet: {
    fill: 'bg-violet-500 dark:bg-violet-400',
    ring: 'bg-violet-200/60 dark:bg-violet-500/20',
    dot: 'bg-violet-50 dark:bg-violet-950',
  },
  orange: {
    fill: 'bg-orange-500 dark:bg-orange-400',
    ring: 'bg-orange-200/60 dark:bg-orange-500/20',
    dot: 'bg-orange-50 dark:bg-orange-950',
  },
  yellow: {
    fill: 'bg-yellow-600 dark:bg-yellow-400',
    ring: 'bg-yellow-200/60 dark:bg-yellow-500/20',
    dot: 'bg-yellow-50 dark:bg-yellow-950',
  },
  stone: {
    fill: 'bg-muted-foreground/60',
    ring: 'bg-muted',
    dot: 'bg-background',
  },
  red: {
    fill: 'bg-destructive',
    ring: 'bg-destructive/20',
    dot: 'bg-background',
  },
  scheduled: {
    fill: 'bg-background ring-1 ring-honey/70 ring-inset',
    ring: 'bg-honey/15',
    dot: 'bg-honey',
  },
};

const Hexagon: React.FC<{ tone: MarkerTone; pulse?: boolean }> = ({
  tone,
  pulse,
}) => {
  const cls = markerToneClasses[tone];
  return (
    <span className="relative inline-flex items-center justify-center size-4 shrink-0">
      <span
        className={cn(
          'absolute inset-[-4px]',
          cls.ring,
          pulse && 'animate-pulse',
        )}
        style={{ clipPath: HEXAGON_CLIP }}
        aria-hidden
      />
      <span
        className={cn('relative size-full', cls.fill)}
        style={{ clipPath: HEXAGON_CLIP }}
        aria-hidden
      />
      <span
        className={cn('absolute size-1 rounded-full', cls.dot)}
        aria-hidden
      />
    </span>
  );
};

const pillTriggerClass = (active: boolean) =>
  cn(
    'h-8 w-auto rounded-full border bg-background/70 backdrop-blur-sm gap-1.5 px-2.5 text-xs font-medium transition-colors focus:ring-ring/40',
    active
      ? 'border-honey/80 text-foreground ring-1 ring-honey/20'
      : 'text-foreground/80 hover:border-ring/60',
  );

const pillIconClass = (active: boolean) =>
  cn(
    'size-3 shrink-0',
    active ? 'text-honey-foreground' : 'text-muted-foreground',
  );

// Revealed on row hover / keyboard focus; always visible on touch screens,
// which have no hover.
const rowActionClass =
  'relative z-10 size-6 text-muted-foreground opacity-0 transition-opacity group-hover/row:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100';

/**
 * The row's title. When the row can be opened this is a button stretched over
 * the whole (`relative`) row, so mouse and keyboard share one target. Other
 * controls in the row must sit above it with `relative z-10`.
 */
const RowTitle: React.FC<{
  onOpen?: () => void;
  className?: string;
  children: React.ReactNode;
}> = ({ onOpen, className, children }) =>
  onOpen ? (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        'cursor-pointer text-left outline-none after:absolute after:inset-0 after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring',
        className,
      )}
    >
      {children}
    </button>
  ) : (
    <span className={className}>{children}</span>
  );

// Label when an action has no (matching) details, e.g. legacy records.
const FALLBACK_ACTION_LABEL_KEYS: Partial<Record<ActionType, string>> = {
  [ActionType.FEEDING]: 'common:timeline.actionLabel.feeding',
  [ActionType.TREATMENT]: 'common:timeline.actionLabel.treatment',
  [ActionType.VARROA_COUNT]: 'common:varroa.title',
  [ActionType.VARROA_CONTROL]: 'common:varroa.control.title',
  [ActionType.FRAME]: 'common:timeline.actionLabel.frameManagement',
  [ActionType.HARVEST]: 'common:timeline.actionLabel.harvest',
  [ActionType.NOTE]: 'common:timeline.actionLabel.note',
  [ActionType.STATUS_CHANGE]: 'common:timeline.actionLabel.statusChange',
  [ActionType.SPLIT]: 'common:timeline.actionLabel.split',
  [ActionType.COMBINE]: 'common:timeline.actionLabel.combineSurvivor',
  [ActionType.BOX_CONFIGURATION]: 'common:timeline.boxConfiguration',
  [ActionType.MAINTENANCE]: 'common:timeline.maintenance',
};

const getFeedingLabel = (
  details: Extract<ActionDetails, { type: 'FEEDING' }>,
  t: TFunction,
): string => {
  let extra = '';
  if (details.sugarG != null) {
    extra = t('common:timeline.actionLabel.sugarEquivalent', {
      kg: Math.round(details.sugarG / 10) / 100,
    });
  } else if (details.concentration) {
    extra = ` (${details.concentration})`;
  }
  return t('common:timeline.actionLabel.fed', {
    amount: getFeedingAmountLabel(details),
    feed: getFeedTypeLabel(details.feedType),
    extra,
  });
};

const getTreatmentLabel = (
  details: Extract<ActionDetails, { type: 'TREATMENT' }>,
  t: TFunction,
): string => {
  const label =
    details.quantity == null
      ? t('common:timeline.actionLabel.treatedWithProduct', {
          product: details.product,
        })
      : t('common:timeline.actionLabel.treatedWith', {
          product: details.product,
          quantity: details.quantity,
          unit: details.unit,
        });
  const efficacy = treatmentEfficacyLabel(details, t);
  return efficacy ? `${label} · ${efficacy}` : label;
};

const getStatusChangeLabel = (
  details: Extract<ActionDetails, { type: 'STATUS_CHANGE' }>,
  t: TFunction,
): string => {
  const to = t(`hive:${hiveStatusLabelKey(details.toStatus)}`);
  return details.fromStatus
    ? t('common:timeline.actionLabel.statusChangedFromTo', {
        from: t(`hive:${hiveStatusLabelKey(details.fromStatus)}`),
        to,
      })
    : t('common:timeline.actionLabel.statusChangedTo', { to });
};

// Label built from an action's details; null when the type has none.
const getDetailsLabel = (
  details: ActionDetails,
  t: TFunction,
): string | null => {
  switch (details.type) {
    case 'FEEDING':
      return getFeedingLabel(details, t);
    case 'TREATMENT':
      return getTreatmentLabel(details, t);
    case 'VARROA_CONTROL':
      return t('common:timeline.actionLabel.varroaControl', {
        summary: varroaControlSummary(details, t),
      });
    case 'VARROA_COUNT': {
      const load = varroaLoad(details);
      return t('common:timeline.actionLabel.varroaCount', {
        result: load
          ? formatVarroaLoad(load, t)
          : t('common:varroa.mitesCount', { count: details.mites }),
        method: varroaMethodLabel(details.method, t),
      });
    }
    case 'FRAME':
      return details.quantity < 0
        ? t('common:timeline.actionLabel.removedFrames', {
            count: Math.abs(details.quantity),
          })
        : t('common:timeline.actionLabel.addedFrames', {
            count: details.quantity,
          });
    case 'HARVEST':
      return t('common:timeline.actionLabel.harvested', {
        amount: details.amount,
        unit: details.unit,
      });
    case 'STATUS_CHANGE':
      return getStatusChangeLabel(details, t);
    case 'SPLIT':
      return t(
        details.role === 'SOURCE'
          ? 'common:timeline.actionLabel.splitSource'
          : 'common:timeline.actionLabel.splitTarget',
        { count: details.framesMoved },
      );
    case 'COMBINE':
      return t(
        details.role === 'ABSORBED'
          ? 'common:timeline.actionLabel.combineAbsorbed'
          : 'common:timeline.actionLabel.combineSurvivor',
      );
    case 'MAINTENANCE':
      return t(
        details.status.toLowerCase() === 'cleaned'
          ? 'common:timeline.actionLabel.cleaned'
          : 'common:timeline.actionLabel.replaced',
        { component: maintenanceComponentLabel(details.component, t) },
      );
    default:
      return null;
  }
};

const getActionLabel = (action: ActionResponse, t: TFunction): string => {
  const details = action.details;
  const detailsLabel =
    details?.type === action.type ? getDetailsLabel(details, t) : null;
  if (detailsLabel) return detailsLabel;
  const fallbackKey = FALLBACK_ACTION_LABEL_KEYS[action.type];
  return fallbackKey ? t(fallbackKey) : action.type;
};

const getEventTone = (event: DecoratedEvent): MarkerTone => {
  if (event.type === 'inspection') {
    const ins = event.data as InspectionResponse;
    if (ins.status === InspectionStatus.SCHEDULED) {
      return event.isOverdue ? 'red' : 'scheduled';
    }
    if (ins.status === InspectionStatus.CANCELLED) return 'stone';
    return 'amber';
  }
  if (event.type === 'quick-check') return 'success';
  if (event.type === 'photo') return 'violet';
  if (event.type === 'document') return 'info';
  if (event.type === 'action') {
    const a = event.data as ActionResponse;
    return ACTION_MARKER_TONE[getActionMeta(a.type).tone];
  }
  return 'stone';
};

// Action markers follow the shared action colours.
const ACTION_MARKER_TONE: Record<ActionTone, MarkerTone> = {
  orange: 'orange',
  rose: 'rose',
  yellow: 'yellow',
  teal: 'teal',
  success: 'success',
  info: 'info',
  neutral: 'stone',
};

type DayGroup = {
  key: string;
  date: Date;
  events: DecoratedEvent[];
};

const groupEventsByDay = (events: DecoratedEvent[]): DayGroup[] => {
  const map = new Map<string, DayGroup>();
  for (const event of events) {
    const date = startOfDay(event.timestamp);
    const key = format(date, 'yyyy-MM-dd');
    let group = map.get(key);
    if (!group) {
      group = { key, date, events: [] };
      map.set(key, group);
    }
    group.events.push(event);
  }
  return Array.from(map.values());
};

const matchesActionFilter = (
  filter: EventTypeFilter,
  type: ActionResponse['type'],
) => {
  switch (filter) {
    case 'all':
      return true;
    case 'feeding':
      return type === 'FEEDING';
    case 'treatment':
      return (
        type === 'TREATMENT' ||
        type === 'VARROA_COUNT' ||
        type === 'VARROA_CONTROL'
      );
    case 'harvest':
      return type === 'HARVEST';
    case 'notes':
      return type === 'NOTE';
    case 'other':
      return (
        type === 'FRAME' ||
        type === 'OTHER' ||
        type === 'BOX_CONFIGURATION' ||
        type === 'MAINTENANCE' ||
        type === 'STATUS_CHANGE' ||
        type === 'SPLIT' ||
        type === 'COMBINE'
      );
    default:
      return false;
  }
};

const rangeStartDate = (range: DateRangeFilter): Date | null => {
  const months = { '1month': 1, '3months': 3, '6months': 6, year: 12 } as const;
  return range === 'all' ? null : subMonths(new Date(), months[range]);
};

type TimelineSources = Pick<
  TimelineEventListProps,
  'inspections' | 'actions' | 'quickChecks' | 'photos' | 'documents'
>;

// Parse each date once; filtering, sorting and grouping reuse the timestamp.
const toEvents = (
  type: TimelineEvent['type'],
  items: TimelineEvent['data'][] = [],
): DecoratedEvent[] =>
  items.map(data => ({
    id: `${type}-${data.id}`,
    date: data.date,
    type,
    data,
    timestamp: new Date(data.date).getTime(),
    isOverdue: false,
  }));

const toInspectionEvents = (inspections: InspectionResponse[]) => {
  const now = Date.now();
  return toEvents('inspection', inspections).map((event, index) => ({
    ...event,
    isOverdue:
      inspections[index].status === InspectionStatus.SCHEDULED &&
      event.timestamp < now,
  }));
};

const buildTimelineEvents = (
  { inspections, actions, quickChecks, photos, documents }: TimelineSources,
  filter: { type: EventTypeFilter; dateRange: DateRangeFilter; hiveId: string },
): DecoratedEvent[] => {
  const shows = (type: EventTypeFilter) =>
    filter.type === 'all' || filter.type === type;
  const startTime = rangeStartDate(filter.dateRange)?.getTime() ?? -Infinity;
  const matchesHive = ({ data }: DecoratedEvent) =>
    filter.hiveId === 'all' ||
    ('hiveId' in data && data.hiveId === filter.hiveId);

  return (
    [
      shows('inspections') ? toInspectionEvents(inspections) : [],
      toEvents(
        'action',
        actions.filter(({ type }) => matchesActionFilter(filter.type, type)),
      ),
      shows('quick-checks') ? toEvents('quick-check', quickChecks) : [],
      shows('photos') ? toEvents('photo', photos) : [],
      shows('documents') ? toEvents('document', documents) : [],
    ]
      .flat()
      .filter(event => event.timestamp >= startTime && matchesHive(event))
      // Overdue inspections first, then newest first.
      .sort((a, b) => {
        if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;
        return b.timestamp - a.timestamp;
      })
  );
};

const HiveBadge: React.FC<{ data: TimelineEvent['data'] }> = ({ data }) => {
  const { getHiveName } = useTimelineRow();
  const hiveId = 'hiveId' in data ? (data.hiveId as string) : undefined;
  const name = hiveId ? getHiveName?.(hiveId) : undefined;
  if (!name) return null;
  return (
    <Badge variant="outline" className="text-xs py-0 ml-1">
      {name}
    </Badge>
  );
};

// Links a COMBINE entry to the other hive of the pair. Prefers the timeline's
// own name lookup (apiary timeline); otherwise loads the hive, which still
// resolves once it has been archived.
const CombineCounterpartLink: React.FC<{ action: ActionResponse }> = ({
  action,
}) => {
  const { getHiveName } = useTimelineRow();
  const counterpartId =
    action.details?.type === 'COMBINE'
      ? (action.details.counterpartHiveId ?? undefined)
      : undefined;
  const knownName = counterpartId ? getHiveName?.(counterpartId) : undefined;
  const { data: counterpart } = useHive(counterpartId ?? '', {
    enabled: Boolean(counterpartId) && !knownName,
  });
  const name = knownName ?? counterpart?.name;
  if (!counterpartId || !name) return null;
  return (
    <Link
      to={`/hives/${counterpartId}`}
      className="relative z-10 ml-1 font-medium underline-offset-2 hover:underline"
    >
      {name}
    </Link>
  );
};

const DeleteRowButton: React.FC<{ onDelete: () => void }> = ({ onDelete }) => {
  const { t } = useTranslation('common');
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={t('actions.delete')}
      className={cn(rowActionClass, 'hover:text-destructive')}
      onClick={onDelete}
    >
      <Trash2 className="size-3" />
    </Button>
  );
};

const InspectionEntry: React.FC<{ event: DecoratedEvent }> = ({ event }) => {
  const { t } = useTranslation('common');
  const { getHiveName, onInspectionClick, onDoInspection, onReschedule } =
    useTimelineRow();
  const inspection = event.data as InspectionResponse;
  const isScheduled = inspection.status === InspectionStatus.SCHEDULED;
  const isCancelled = inspection.status === InspectionStatus.CANCELLED;
  const { isOverdue } = event;
  const [expanded, setExpanded] = useState(false);
  const expandable = !isCancelled && hasInspectionDetails(inspection);
  const toggleLabel = expanded
    ? t('common:timeline.hideDetails')
    : t('common:timeline.showDetails');

  return (
    <>
      <div
        className={cn(
          'relative rounded-md -mx-2 px-2 py-1.5 transition-colors',
          isOverdue
            ? 'bg-destructive/5 hover:bg-destructive/10 ring-1 ring-inset ring-destructive/20'
            : !isScheduled && 'hover:bg-accent/70',
        )}
      >
        <div className="flex items-start justify-between gap-1.5">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              {isOverdue ? (
                <AlertCircle className="size-3.5 text-destructive-foreground shrink-0" />
              ) : (
                <CalendarIcon
                  className={cn(
                    'size-3.5 shrink-0',
                    isScheduled ? 'text-honey' : 'text-muted-foreground',
                  )}
                />
              )}
              <RowTitle
                onOpen={
                  onInspectionClick && !isScheduled
                    ? () => onInspectionClick(inspection)
                    : undefined
                }
                className="font-medium text-sm text-foreground"
              >
                {isScheduled
                  ? t('common:timeline.inspectHive', {
                      hiveName: getHiveName?.(inspection.hiveId) ?? '',
                    })
                  : t('common:timeline.inspection')}
              </RowTitle>
              {!isScheduled && <HiveBadge data={inspection} />}
              {isOverdue && (
                <StatusPill tone="danger" size="sm">
                  {t('common:timeline.overdue')}
                </StatusPill>
              )}
              {isScheduled && !isOverdue && (
                <StatusPill tone="warning" size="sm">
                  {t('common:timeline.scheduled')}
                </StatusPill>
              )}
              {isCancelled && (
                <StatusPill size="sm">
                  {t('common:timeline.cancelled')}
                </StatusPill>
              )}
            </div>

            {!isScheduled && !isCancelled && inspection.observations && (
              <div className="flex items-center gap-1.5 mt-1.5 flex-wrap tabular-nums">
                {inspection.observations.strength !== null && (
                  <StatusPill size="sm">
                    <ActivityIcon />
                    {t('common:timeline.strength')}:{' '}
                    {inspection.observations.strength}
                  </StatusPill>
                )}
                {inspection.observations.honeyStores !== null && (
                  <StatusPill tone="warning" size="sm">
                    <DropletsIcon />
                    {t('common:timeline.honey')}:{' '}
                    {inspection.observations.honeyStores}
                  </StatusPill>
                )}
                {inspection.observations.queenSeen !== null && (
                  <StatusPill
                    tone={
                      inspection.observations.queenSeen ? 'warning' : 'neutral'
                    }
                    size="sm"
                  >
                    <Crown />
                    {inspection.observations.queenSeen
                      ? t('common:timeline.queenSeen')
                      : t('common:timeline.queenNotSeen')}
                  </StatusPill>
                )}
              </div>
            )}

            {inspection.notes && (
              <div className="flex items-start gap-1.5 mt-1.5 text-xs text-muted-foreground">
                <FileTextIcon className="size-3 mt-0.5 shrink-0" />
                <p
                  className={cn(
                    'min-w-0 break-words',
                    expanded ? 'whitespace-pre-wrap' : 'line-clamp-2',
                  )}
                >
                  {inspection.notes}
                </p>
              </div>
            )}
          </div>

          {expandable && (
            <Button
              variant="ghost"
              size="icon"
              className="relative z-10 size-7 shrink-0 opacity-60 hover:opacity-100"
              title={toggleLabel}
              aria-label={toggleLabel}
              aria-expanded={expanded}
              aria-controls={`inspection-details-${inspection.id}`}
              onClick={() => setExpanded(prev => !prev)}
            >
              <ChevronDownIcon
                className={cn(
                  'size-4 transition-transform',
                  expanded && 'rotate-180',
                )}
              />
            </Button>
          )}

          {isScheduled && !isCancelled && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-7 shrink-0 opacity-60 hover:opacity-100"
                >
                  <MoreVertical className="size-4" />
                  <span className="sr-only">
                    {t('common:actions.openMenu')}
                  </span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                <DropdownMenuItem onClick={() => onDoInspection(inspection)}>
                  <CheckCircle className="size-4 mr-2" />
                  {t('common:timeline.doInspection')}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => onReschedule(inspection)}>
                  <CalendarIcon className="size-4 mr-2" />
                  {t('common:timeline.reschedule')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>
      {/* Outside the row, which the title button covers. */}
      {expandable && expanded && (
        <div id={`inspection-details-${inspection.id}`}>
          <TimelineInspectionDetails inspection={inspection} />
        </div>
      )}
    </>
  );
};

const isReminderTag = (tag: string): boolean =>
  (reminderObservationSchema.options as readonly string[]).includes(tag);

const QuickCheckEntry: React.FC<{ quickCheck: QuickCheckResponse }> = ({
  quickCheck,
}) => {
  const { t } = useTranslation(['common', 'inspection']);
  const { onDeleteQuickCheck } = useTimelineRow();
  return (
    <div className="flex items-start gap-2">
      <ClipboardCheck className="size-3.5 mt-0.5 text-success shrink-0" />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 flex-wrap text-sm font-medium text-foreground">
          {t('common:quickCheck.title')}
          <HiveBadge data={quickCheck} />
        </div>
        {quickCheck.tags.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-1">
            {quickCheck.tags.map(tag => (
              <StatusPill key={tag} tone="success" size="sm">
                {t(
                  `inspection:observations.${isReminderTag(tag) ? 'reminder' : 'additional'}.${tag}`,
                )}
              </StatusPill>
            ))}
          </div>
        )}
        {quickCheck.note && (
          <div className="text-xs text-muted-foreground mt-1 line-clamp-2">
            {quickCheck.note}
          </div>
        )}
        {quickCheck.photos.length > 0 && (
          <div className="mt-1.5">
            <PhotoGallery
              quickCheckId={quickCheck.id}
              photos={quickCheck.photos}
            />
          </div>
        )}
      </div>
      {onDeleteQuickCheck && (
        <DeleteRowButton onDelete={() => onDeleteQuickCheck(quickCheck)} />
      )}
    </div>
  );
};

const PhotoEntry: React.FC<{ photo: PhotoResponse }> = ({ photo }) => {
  const { t } = useTranslation('common');
  const { onDeletePhoto } = useTimelineRow();
  return (
    <div className="flex items-start gap-2">
      <Camera className="size-3.5 mt-0.5 text-violet-600 dark:text-violet-400 shrink-0" />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 flex-wrap text-sm font-medium text-foreground">
          {t('common:timeline.photo')}
          <HiveBadge data={photo} />
        </div>
        {photo.caption && (
          <div className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
            {photo.caption}
          </div>
        )}
        <StandalonePhotoPreview
          photoId={photo.id}
          fileName={photo.fileName}
          caption={photo.caption}
        />
      </div>
      {onDeletePhoto && (
        <DeleteRowButton onDelete={() => onDeletePhoto(photo)} />
      )}
    </div>
  );
};

const DocumentEntry: React.FC<{ document: DocumentResponse }> = ({
  document,
}) => {
  const { onDeleteDocument } = useTimelineRow();
  return (
    <div className="flex items-start gap-2">
      <FileTextIcon className="size-3.5 mt-0.5 text-info shrink-0" />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 flex-wrap text-sm font-medium text-foreground">
          {document.title}
          <HiveBadge data={document} />
        </div>
        {document.notes && (
          <div className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
            {document.notes}
          </div>
        )}
        <DocumentDownloadLink
          documentId={document.id}
          fileName={document.fileName}
        />
      </div>
      {onDeleteDocument && (
        <DeleteRowButton onDelete={() => onDeleteDocument(document)} />
      )}
    </div>
  );
};

/** On the side a split left queenless: where its next queen comes from. */
const SplitQueenSourceLine: React.FC<{ action: ActionResponse }> = ({
  action,
}) => {
  const { t } = useTranslation('hive');
  if (action.details.type !== ActionType.SPLIT) return null;
  const { role, queenDisposition, queenSource } = action.details;
  const queenlessRole = queenDisposition === 'MOVED_TO_NEW' ? 'SOURCE' : 'NEW';
  if (!queenSource || role !== queenlessRole) return null;
  return (
    <div className="mt-0.5 text-xs text-muted-foreground">
      {t('split.newQueenRow')}: {t(`split.queenSource.${queenSource}`)}
    </div>
  );
};

const ActionEntry: React.FC<{ action: ActionResponse }> = ({ action }) => {
  const { t } = useTranslation(['common', 'hive']);
  const { onActionClick, onEditAction, onDeleteAction, onUndoSplit } =
    useTimelineRow();
  const { Icon } = getActionMeta(action.type);

  return (
    <div
      className={cn(
        'relative flex items-start gap-2',
        onActionClick &&
          'rounded-md -mx-2 px-2 py-1 -mt-1 hover:bg-accent/70 transition-colors',
      )}
    >
      <Icon
        className={cn('mt-0.5 size-4 shrink-0', actionTextClass(action.type))}
        aria-hidden
      />
      <div className="flex-1 min-w-0">
        <div className="text-sm text-foreground/90">
          <RowTitle
            onOpen={onActionClick ? () => onActionClick(action) : undefined}
          >
            {getActionLabel(action, t)}
          </RowTitle>
          <CombineCounterpartLink action={action} />
          <HiveBadge data={action} />
          {action.inspectionId && (
            <StatusPill tone="warning" size="sm" asChild>
              <Link
                to={`/inspections/${action.inspectionId}`}
                className="relative z-10 ml-1 align-middle font-normal"
              >
                {t('common:timeline.fromInspection')}
              </Link>
            </StatusPill>
          )}
        </div>
        <SplitQueenSourceLine action={action} />
        {action.notes && (
          <div className="text-xs text-muted-foreground mt-0.5">
            {action.notes}
          </div>
        )}
      </div>
      {!action.harvestId && (onEditAction || onDeleteAction) && (
        <div className="flex items-center gap-0.5">
          {onUndoSplit && action.type === ActionType.SPLIT && (
            <Button
              variant="ghost"
              size="icon"
              className={rowActionClass}
              title={t('common:timeline.undoSplit')}
              aria-label={t('common:timeline.undoSplit')}
              onClick={() => onUndoSplit(action)}
            >
              <Undo2 className="size-3" />
            </Button>
          )}
          {onEditAction && (
            <Button
              variant="ghost"
              size="icon"
              className={rowActionClass}
              aria-label={t('common:actions.edit')}
              onClick={() => onEditAction(action)}
            >
              <Pencil className="size-3" />
            </Button>
          )}
          {onDeleteAction && (
            <DeleteRowButton onDelete={() => onDeleteAction(action)} />
          )}
        </div>
      )}
    </div>
  );
};

const TimelineEventRow = memo(function TimelineEventRow({
  event,
}: {
  event: DecoratedEvent;
}) {
  const { t, i18n } = useTranslation('common');
  const { formatTime } = useDateFormat();
  const tone = getEventTone(event);
  const data = event.data;
  const createdByUserName =
    'createdByUserName' in data ? data.createdByUserName : undefined;

  let entry: React.ReactNode;
  switch (event.type) {
    case 'inspection':
      entry = <InspectionEntry event={event} />;
      break;
    case 'quick-check':
      entry = <QuickCheckEntry quickCheck={data as QuickCheckResponse} />;
      break;
    case 'photo':
      entry = <PhotoEntry photo={data as PhotoResponse} />;
      break;
    case 'document':
      entry = <DocumentEntry document={data as DocumentResponse} />;
      break;
    default:
      entry = <ActionEntry action={data as ActionResponse} />;
  }

  return (
    <div className="relative grid grid-cols-[28px_1fr] gap-x-3 sm:gap-x-4 pb-4 group/row">
      {/* honeycomb marker + spine segment */}
      <div className="relative flex justify-center pt-1.5">
        <div
          className="absolute top-0 bottom-[-16px] left-1/2 -translate-x-px w-px border-l border-dashed"
          aria-hidden
        />
        <div className="relative z-10 bg-background p-0.5 rounded-full">
          <Hexagon tone={tone} pulse={event.isOverdue} />
        </div>
      </div>

      <div className="min-w-0 pt-0.5">
        {/* date + time + author */}
        <div className="flex items-center gap-2 mb-1">
          <span className="font-overline tabular-nums text-muted-foreground">
            {formatEntryDate(event.date, t, i18n.language)}
            <span className="text-muted-foreground/50 mx-1.5">·</span>
            <span className="text-muted-foreground/80">
              {formatTime(event.date)}
            </span>
          </span>
          {createdByUserName && (
            <>
              <span className="text-muted-foreground/50" aria-hidden>
                ·
              </span>
              <span className="text-xs text-muted-foreground truncate">
                {createdByUserName}
              </span>
            </>
          )}
        </div>
        {entry}
      </div>
    </div>
  );
});

const DayDivider: React.FC<{ date: Date; isFirst: boolean }> = ({
  date,
  isFirst,
}) => {
  const { t, i18n } = useTranslation('common');
  const shortDate = formatLocalized(date, i18n.language, 'day');
  return (
    <div
      className={cn(
        'sticky top-0 z-20 grid grid-cols-[28px_1fr] gap-x-3 sm:gap-x-4 bg-background/80 backdrop-blur-md',
        isFirst ? 'pb-2 pt-1' : 'pb-2 pt-3',
      )}
    >
      <div aria-hidden />
      <div className="flex items-center gap-2.5 min-w-0">
        <span className="font-overline text-muted-foreground shrink-0 tabular-nums">
          {formatDayContext(date, t, i18n.language)}
          <span className="text-muted-foreground/50 mx-1.5">·</span>
          {shortDate}
        </span>
        <div
          className="h-px flex-1 bg-gradient-to-r from-border to-transparent"
          aria-hidden
        />
      </div>
    </div>
  );
};

const TimelineSkeleton = () => (
  <div className="relative" aria-busy="true">
    {[1, 2, 3].map(i => (
      <div
        key={i}
        className="relative grid grid-cols-[28px_1fr] gap-x-3 sm:gap-x-4 pb-6"
      >
        <div className="relative flex justify-center pt-1.5">
          {i < 3 && (
            <div className="absolute top-0 bottom-[-24px] left-1/2 -translate-x-px w-px border-l border-dashed" />
          )}
          <Skeleton
            className="relative z-10 size-4 rounded-none"
            style={{ clipPath: HEXAGON_CLIP }}
          />
        </div>
        <div className="flex-1 space-y-2 pt-0.5">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-4 w-3/4" />
        </div>
      </div>
    ))}
  </div>
);

export const TimelineEventList: React.FC<TimelineEventListProps> = ({
  inspections,
  actions,
  quickChecks,
  photos,
  documents,
  isLoading,
  maxDisplayed = 10,
  emptyMessage,
  handlers,
  getHiveName,
  hives,
  children,
}) => {
  const { t } = useTranslation('common');
  const [showAll, setShowAll] = useState(false);
  const [eventTypeFilter, setEventTypeFilter] =
    useState<EventTypeFilter>('all');
  const [dateRangeFilter, setDateRangeFilter] =
    useState<DateRangeFilter>('all');
  const [hiveFilter, setHiveFilter] = useState<string>('all');

  const {
    setReschedulingInspection,
    handleDoInspection,
    rescheduleDialogElement,
  } = useScheduledInspectionActions(hiveId =>
    getHiveName ? (getHiveName(hiveId) ?? hiveId) : hiveId,
  );

  const rowContext = useMemo<TimelineRowContextValue>(
    () => ({
      ...handlers,
      getHiveName,
      onDoInspection: handleDoInspection,
      onReschedule: setReschedulingInspection,
    }),
    [handlers, getHiveName, handleDoInspection, setReschedulingInspection],
  );

  const timelineEvents = useMemo(
    () =>
      buildTimelineEvents(
        { inspections, actions, quickChecks, photos, documents },
        {
          type: eventTypeFilter,
          dateRange: dateRangeFilter,
          hiveId: hiveFilter,
        },
      ),
    [
      inspections,
      actions,
      quickChecks,
      photos,
      documents,
      eventTypeFilter,
      dateRangeFilter,
      hiveFilter,
    ],
  );

  const displayedEvents = useMemo(
    () => (showAll ? timelineEvents : timelineEvents.slice(0, maxDisplayed)),
    [showAll, timelineEvents, maxDisplayed],
  );
  const groupedDays = useMemo(
    () => groupEventsByDay(displayedEvents),
    [displayedEvents],
  );

  const hasActiveFilters =
    eventTypeFilter !== 'all' ||
    dateRangeFilter !== 'all' ||
    hiveFilter !== 'all';

  if (isLoading) {
    return <TimelineSkeleton />;
  }

  return (
    <TimelineRowContext value={rowContext}>
      {/* Filter rail */}
      <div className="flex gap-2 mb-5 flex-wrap items-center">
        <Select
          value={eventTypeFilter}
          onValueChange={value => setEventTypeFilter(value as EventTypeFilter)}
        >
          <SelectTrigger
            className={pillTriggerClass(eventTypeFilter !== 'all')}
          >
            <ActivityIcon
              className={pillIconClass(eventTypeFilter !== 'all')}
            />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">
              {t('common:timeline.allEvents')}
            </SelectItem>
            <SelectItem value="inspections">
              {t('common:timeline.inspections')}
            </SelectItem>
            <SelectItem value="feeding">
              {t('common:timeline.feeding')}
            </SelectItem>
            <SelectItem value="treatment">
              {t('common:timeline.treatments')}
            </SelectItem>
            <SelectItem value="harvest">
              {t('common:timeline.harvests')}
            </SelectItem>
            <SelectItem value="quick-checks">
              {t('common:quickCheck.title')}
            </SelectItem>
            <SelectItem value="photos">
              {t('common:timeline.photos')}
            </SelectItem>
            <SelectItem value="documents">
              {t('common:timeline.documents')}
            </SelectItem>
            <SelectItem value="notes">{t('common:timeline.notes')}</SelectItem>
            <SelectItem value="other">{t('common:timeline.other')}</SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={dateRangeFilter}
          onValueChange={value => setDateRangeFilter(value as DateRangeFilter)}
        >
          <SelectTrigger
            className={pillTriggerClass(dateRangeFilter !== 'all')}
          >
            <CalendarIcon
              className={pillIconClass(dateRangeFilter !== 'all')}
            />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('common:timeline.allTime')}</SelectItem>
            <SelectItem value="1month">
              {t('common:timeline.lastMonth')}
            </SelectItem>
            <SelectItem value="3months">
              {t('common:timeline.last3Months')}
            </SelectItem>
            <SelectItem value="6months">
              {t('common:timeline.last6Months')}
            </SelectItem>
            <SelectItem value="year">
              {t('common:timeline.lastYear')}
            </SelectItem>
          </SelectContent>
        </Select>

        {hives && hives.length > 0 && (
          <Select value={hiveFilter} onValueChange={setHiveFilter}>
            <SelectTrigger className={pillTriggerClass(hiveFilter !== 'all')}>
              <Hexagon tone="amber" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">
                {t('common:timeline.allHives')}
              </SelectItem>
              {hives.map(hive => (
                <SelectItem key={hive.id} value={hive.id}>
                  {hive.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        {hasActiveFilters && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setEventTypeFilter('all');
              setDateRangeFilter('all');
              setHiveFilter('all');
            }}
            className="h-8 px-2 text-xs text-muted-foreground hover:text-foreground"
          >
            <X className="size-3" />
            {t('common:timeline.clearFilters')}
          </Button>
        )}

        {children && <div className="flex gap-2 ml-auto">{children}</div>}
      </div>

      <div className="relative">
        {displayedEvents.length === 0 ? (
          <div className="flex flex-col items-center text-center py-12 px-4 rounded-xl border border-dashed">
            <div
              className="size-10 mb-3 bg-honey-muted"
              style={{ clipPath: HEXAGON_CLIP }}
              aria-hidden
            />
            <p className="text-sm text-muted-foreground max-w-xs">
              {hasActiveFilters
                ? t('common:timeline.noMatchingFilters')
                : (emptyMessage ?? t('common:timeline.noActivity'))}
            </p>
          </div>
        ) : (
          <>
            {groupedDays.map((group, gi) => (
              <div key={group.key}>
                <DayDivider date={group.date} isFirst={gi === 0} />
                {group.events.map(event => (
                  <TimelineEventRow key={event.id} event={event} />
                ))}
              </div>
            ))}

            {timelineEvents.length > maxDisplayed && (
              <div className="grid grid-cols-[28px_1fr] gap-x-3 sm:gap-x-4 pt-1 pb-2">
                <div />
                <Button
                  variant="ghost"
                  onClick={() => setShowAll(!showAll)}
                  className="justify-start text-xs h-8 px-2 text-muted-foreground hover:text-foreground w-fit"
                >
                  {showAll
                    ? t('common:timeline.showLess')
                    : t('common:timeline.showMore', {
                        count: timelineEvents.length - maxDisplayed,
                      })}
                  <ChevronDownIcon
                    className={cn(
                      'size-3 transition-transform',
                      showAll && 'rotate-180',
                    )}
                  />
                </Button>
              </div>
            )}
          </>
        )}
      </div>

      {rescheduleDialogElement}
    </TimelineRowContext>
  );
};
