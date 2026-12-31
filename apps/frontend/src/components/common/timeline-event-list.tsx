import { createContext, memo, use, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { format, isSameDay, isToday, subMonths } from 'date-fns';
import {
  AlertCircle,
  CalendarIcon,
  Camera,
  CheckCircle,
  ChevronDownIcon,
  ClipboardCheck,
  ClipboardList,
  FileTextIcon,
  type LucideIcon,
  MoreHorizontal,
  Pencil,
  Trash2,
  Undo2,
  X,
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
import { getActionMeta, maintenanceComponentLabel } from '@/lib/action-meta';
import { pendingInspections } from '@/lib/inspection-order';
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
import { AuthContext } from '@/context/auth-context/auth-context';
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
  /** Planned inspection, listed above the history until it is done. */
  isUpcoming: boolean;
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
  /** Where an action's row leads; rows without a target aren't clickable. */
  getActionHref?: (action: ActionResponse) => string | undefined;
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
  /** Heading shown on the same line as the filters. */
  title?: string;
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
  full: { dateStyle: 'full' },
  month: { month: 'long', year: 'numeric' },
  monthDay: { month: 'short', day: 'numeric' },
  weekday: { weekday: 'short' },
} as const satisfies Record<string, Intl.DateTimeFormatOptions>;

// One formatter per language and style, shared by every row and heading.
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

/**
 * The row's title. When the row can be opened this is a link or button stretched over
 * the whole (`relative`) row, so mouse and keyboard share one target. Other
 * controls in the row must sit above it with `relative z-10`.
 */
const RowTitle: React.FC<{
  href?: string;
  onOpen?: () => void;
  children: React.ReactNode;
}> = ({ href, onOpen, children }) => {
  const className = cn(
    'font-medium',
    (href || onOpen) &&
      'cursor-pointer text-left outline-none after:absolute after:inset-0 after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring',
  );
  if (href) {
    return (
      <Link to={href} className={className}>
        {children}
      </Link>
    );
  }
  return onOpen ? (
    <button type="button" onClick={onOpen} className={className}>
      {children}
    </button>
  ) : (
    <span className={className}>{children}</span>
  );
};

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

type TimelineSection = {
  key: string;
  label: string;
  events: DecoratedEvent[];
};

/** Upcoming inspections first, then the history by month. */
const groupIntoSections = (
  events: DecoratedEvent[],
  upcomingLabel: string,
  language: string,
): TimelineSection[] => {
  const sections = new Map<string, TimelineSection>();
  for (const event of events) {
    const label = event.isUpcoming
      ? upcomingLabel
      : formatLocalized(new Date(event.timestamp), language, 'month');
    const key = event.isUpcoming
      ? 'upcoming'
      : format(event.timestamp, 'yyyy-MM');
    const section = sections.get(key);
    if (section) section.events.push(event);
    else sections.set(key, { key, label, events: [event] });
  }
  return Array.from(sections.values());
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
    isUpcoming: false,
    isOverdue: false,
  }));

const toInspectionEvents = (inspections: InspectionResponse[]) => {
  const now = Date.now();
  const pending = new Set(pendingInspections(inspections));
  return toEvents('inspection', inspections).map((event, index) => {
    const inspection = inspections[index];
    const isUpcoming = pending.has(inspection);
    return {
      ...event,
      isUpcoming,
      isOverdue:
        isUpcoming &&
        (inspection.status === InspectionStatus.OVERDUE ||
          event.timestamp < now),
    };
  });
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
      // Upcoming inspections first, the most pressing on top, then newest first.
      .sort((a, b) => {
        if (a.isUpcoming !== b.isUpcoming) return a.isUpcoming ? -1 : 1;
        return a.isUpcoming
          ? a.timestamp - b.timestamp
          : b.timestamp - a.timestamp;
      })
  );
};

const HiveBadge: React.FC<{ data: TimelineEvent['data'] }> = ({ data }) => {
  const { getHiveName } = useTimelineRow();
  const hiveId = 'hiveId' in data ? (data.hiveId as string) : undefined;
  const name = hiveId ? getHiveName?.(hiveId) : undefined;
  if (!name) return null;
  return (
    <Badge variant="outline" className="py-0 text-xs font-normal">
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
      className="relative z-10 font-medium underline-offset-2 hover:underline"
    >
      {name}
    </Link>
  );
};

interface RowMenuItem {
  label: string;
  Icon: LucideIcon;
  onSelect: () => void;
  destructive?: boolean;
}

// 32px button with a 44px touch target.
const rowControlClass =
  'relative z-10 size-8 text-muted-foreground after:absolute after:-inset-1.5 hover:text-foreground';

const RowMenu: React.FC<{ items: RowMenuItem[] }> = ({ items }) => {
  const { t } = useTranslation('common');
  if (items.length === 0) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={rowControlClass}
          aria-label={t('actions.openMenu')}
        >
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        {items.map(({ label, Icon, onSelect, destructive }) => (
          <DropdownMenuItem
            key={label}
            variant={destructive ? 'destructive' : 'default'}
            onSelect={onSelect}
          >
            <Icon />
            {label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

const useDeleteItem = (onDelete: (() => void) | undefined): RowMenuItem[] => {
  const { t } = useTranslation('common');
  return onDelete
    ? [
        {
          label: t('actions.delete'),
          Icon: Trash2,
          onSelect: onDelete,
          destructive: true,
        },
      ]
    : [];
};

/** Secondary text under a row's title: notes, captions and the like. */
const RowNote: React.FC<{ className?: string; children: React.ReactNode }> = ({
  className,
  children,
}) => (
  <p
    className={cn(
      'mt-0.5 max-w-prose text-sm break-words text-muted-foreground',
      className,
    )}
  >
    {children}
  </p>
);

/** The day in the left column, written out once per day for sighted users. */
const RowDate: React.FC<{ event: DecoratedEvent; showDay: boolean }> = ({
  event,
  showDay,
}) => {
  const { t, i18n } = useTranslation('common');
  const date = new Date(event.timestamp);
  const fullDate = formatLocalized(date, i18n.language, 'full');
  const monthDay = formatLocalized(date, i18n.language, 'monthDay');
  const weekday = isToday(date)
    ? t('timeline.today')
    : formatLocalized(date, i18n.language, 'weekday');
  return (
    <time dateTime={date.toISOString()} className="pt-2.5 text-sm tabular-nums">
      <span className="sr-only">{fullDate}</span>
      {showDay && (
        <span aria-hidden className="flex flex-wrap items-baseline gap-x-1.5">
          {event.isUpcoming ? (
            <span className="font-medium">{monthDay}</span>
          ) : (
            <>
              <span className="min-w-4 font-medium">{date.getDate()}</span>
              <span className="text-xs text-muted-foreground">{weekday}</span>
            </>
          )}
        </span>
      )}
    </time>
  );
};

interface EntryProps {
  event: DecoratedEvent;
  showDay: boolean;
}

/**
 * One line of the timeline: day, icon, title with its facts, then time and a
 * single control at the end. `children` go below the title.
 */
const TimelineRow: React.FC<
  EntryProps & {
    Icon: LucideIcon;
    iconClassName?: string;
    title: string;
    href?: string;
    onOpen?: () => void;
    /** Short extras on the title's line. */
    facts?: React.ReactNode;
    /** Menu or toggle at the end of the row. */
    control?: React.ReactNode;
    children?: React.ReactNode;
  }
> = ({
  event,
  showDay,
  Icon,
  iconClassName,
  title,
  href,
  onOpen,
  facts,
  control,
  children,
}) => {
  const { formatTime } = useDateFormat();
  const { data } = event;
  const ownName = use(AuthContext)?.user?.name;
  const isAllDay = 'isAllDay' in data && data.isAllDay;
  const author =
    'createdByUserName' in data ? data.createdByUserName : undefined;
  // Beside the title on phones, at the end of the row on wider screens.
  const meta = (
    <span className="flex gap-2 text-xs leading-5 text-muted-foreground tabular-nums">
      {author && author !== ownName && (
        <span className="max-w-36 truncate">{author}</span>
      )}
      {!isAllDay && formatTime(event.date)}
    </span>
  );

  return (
    <li className="group/row grid grid-cols-[3rem_2rem_minmax(0,1fr)] gap-x-2 pb-1 sm:grid-cols-[4.5rem_2rem_minmax(0,1fr)] sm:gap-x-3">
      <RowDate event={event} showDay={showDay} />

      <div className="relative -mb-1 flex justify-center">
        <span
          aria-hidden
          className="absolute inset-y-0 w-px bg-border group-first/row:top-5 group-last/row:bottom-auto group-last/row:h-5 group-only/row:hidden"
        />
        {/* Opaque backing, so the line doesn't show through the tint. */}
        <span className="relative mt-1 size-8 rounded-full bg-background">
          <span
            className={cn(
              'flex size-full items-center justify-center rounded-full bg-muted text-muted-foreground',
              iconClassName,
            )}
          >
            <Icon className="size-4" aria-hidden />
          </span>
        </span>
      </div>

      <div
        className={cn(
          'relative flex min-w-0 items-start gap-2 rounded-md pl-2 transition-colors',
          (href || onOpen) && 'hover:bg-accent/60',
        )}
      >
        <div className="min-w-0 flex-1 py-2.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm">
            <RowTitle href={href} onOpen={onOpen}>
              {title}
            </RowTitle>
            <HiveBadge data={data} />
            {facts}
            <span className="sm:hidden">{meta}</span>
          </div>
          {children}
        </div>
        <span className="pt-2.5 max-sm:hidden">{meta}</span>
        <span className="mt-1 size-8 shrink-0">{control}</span>
      </div>
    </li>
  );
};

const Fact: React.FC<{ label: string; value: number }> = ({ label, value }) => (
  <span className="text-muted-foreground">
    {label}{' '}
    <span className="inline-block min-w-4 text-foreground tabular-nums">
      {value}
    </span>
  </span>
);

const InspectionFacts: React.FC<{ inspection: InspectionResponse }> = ({
  inspection: { observations },
}) => {
  const { t } = useTranslation('common');
  if (!observations) return null;
  const { strength, honeyStores, queenSeen } = observations;
  return (
    <>
      {strength != null && (
        <Fact label={t('timeline.strength')} value={strength} />
      )}
      {honeyStores != null && (
        <Fact label={t('timeline.honey')} value={honeyStores} />
      )}
      {queenSeen != null && (
        <span className="text-muted-foreground">
          {queenSeen ? t('timeline.queenSeen') : t('timeline.queenNotSeen')}
        </span>
      )}
    </>
  );
};

const ScheduledInspectionEntry: React.FC<EntryProps> = row => {
  const { t } = useTranslation('common');
  const { onDoInspection, onReschedule } = useTimelineRow();
  const inspection = row.event.data as InspectionResponse;
  const { isOverdue } = row.event;

  return (
    <TimelineRow
      {...row}
      Icon={isOverdue ? AlertCircle : CalendarIcon}
      iconClassName={
        isOverdue
          ? 'bg-destructive/10 text-destructive-foreground'
          : 'bg-honey-muted text-honey-foreground'
      }
      title={t('timeline.inspection')}
      facts={
        isOverdue && (
          <StatusPill tone="danger" size="sm">
            {t('timeline.overdue')}
          </StatusPill>
        )
      }
      control={
        <RowMenu
          items={[
            {
              label: t('timeline.doInspection'),
              Icon: CheckCircle,
              onSelect: () => onDoInspection(inspection),
            },
            {
              label: t('timeline.reschedule'),
              Icon: CalendarIcon,
              onSelect: () => onReschedule(inspection),
            },
          ]}
        />
      }
    >
      {inspection.notes && (
        <RowNote className="line-clamp-2">{inspection.notes}</RowNote>
      )}
    </TimelineRow>
  );
};

const PastInspectionEntry: React.FC<EntryProps> = row => {
  const { t } = useTranslation('common');
  const { onInspectionClick } = useTimelineRow();
  const inspection = row.event.data as InspectionResponse;
  const isCancelled = inspection.status === InspectionStatus.CANCELLED;
  // Cancelled, or missed and followed by another inspection.
  const notDone = inspection.status !== InspectionStatus.COMPLETED;
  const [expanded, setExpanded] = useState(false);
  const expandable = !notDone && hasInspectionDetails(inspection);
  const toggleLabel = expanded
    ? t('timeline.hideDetails')
    : t('timeline.showDetails');
  const detailsId = `inspection-details-${inspection.id}`;

  return (
    <TimelineRow
      {...row}
      Icon={ClipboardList}
      iconClassName={
        notDone ? undefined : 'bg-honey-muted text-honey-foreground'
      }
      title={t('timeline.inspection')}
      onOpen={
        onInspectionClick ? () => onInspectionClick(inspection) : undefined
      }
      facts={
        notDone ? (
          <span className="text-muted-foreground">
            {isCancelled ? t('timeline.cancelled') : t('timeline.overdue')}
          </span>
        ) : (
          <InspectionFacts inspection={inspection} />
        )
      }
      control={
        expandable && (
          <Button
            variant="ghost"
            size="icon"
            className={rowControlClass}
            title={toggleLabel}
            aria-label={toggleLabel}
            aria-expanded={expanded}
            aria-controls={detailsId}
            onClick={() => setExpanded(prev => !prev)}
          >
            <ChevronDownIcon
              className={cn('transition-transform', expanded && 'rotate-180')}
            />
          </Button>
        )
      }
    >
      {inspection.notes && (
        <RowNote className={expanded ? 'whitespace-pre-wrap' : 'line-clamp-2'}>
          {inspection.notes}
        </RowNote>
      )}
      {expandable && expanded && (
        // Above the title button, which covers the rest of the row.
        <div id={detailsId} className="relative z-10 cursor-auto">
          <TimelineInspectionDetails inspection={inspection} />
        </div>
      )}
    </TimelineRow>
  );
};

const isReminderTag = (tag: string): boolean =>
  (reminderObservationSchema.options as readonly string[]).includes(tag);

const QuickCheckEntry: React.FC<EntryProps> = row => {
  const { t } = useTranslation(['common', 'inspection']);
  const { onDeleteQuickCheck } = useTimelineRow();
  const quickCheck = row.event.data as QuickCheckResponse;
  const menuItems = useDeleteItem(
    onDeleteQuickCheck && (() => onDeleteQuickCheck(quickCheck)),
  );
  return (
    <TimelineRow
      {...row}
      Icon={ClipboardCheck}
      title={t('common:quickCheck.title')}
      facts={
        quickCheck.tags.length > 0 && (
          <span className="flex flex-wrap gap-1">
            {quickCheck.tags.map(tag => {
              const isReminder = isReminderTag(tag);
              return (
                <StatusPill
                  key={tag}
                  tone={isReminder ? 'warning' : 'neutral'}
                  size="sm"
                >
                  {t(
                    `inspection:observations.${isReminder ? 'reminder' : 'additional'}.${tag}`,
                  )}
                </StatusPill>
              );
            })}
          </span>
        )
      }
      control={<RowMenu items={menuItems} />}
    >
      {quickCheck.note && (
        <RowNote className="line-clamp-2">{quickCheck.note}</RowNote>
      )}
      {quickCheck.photos.length > 0 && (
        <div className="mt-2">
          <PhotoGallery
            quickCheckId={quickCheck.id}
            photos={quickCheck.photos}
          />
        </div>
      )}
    </TimelineRow>
  );
};

const PhotoEntry: React.FC<EntryProps> = row => {
  const { t } = useTranslation('common');
  const { onDeletePhoto } = useTimelineRow();
  const photo = row.event.data as PhotoResponse;
  const menuItems = useDeleteItem(
    onDeletePhoto && (() => onDeletePhoto(photo)),
  );
  return (
    <TimelineRow
      {...row}
      Icon={Camera}
      title={t('timeline.photo')}
      control={<RowMenu items={menuItems} />}
    >
      {photo.caption && (
        <RowNote className="line-clamp-2">{photo.caption}</RowNote>
      )}
      <StandalonePhotoPreview
        photoId={photo.id}
        fileName={photo.fileName}
        caption={photo.caption}
      />
    </TimelineRow>
  );
};

const DocumentEntry: React.FC<EntryProps> = row => {
  const { onDeleteDocument } = useTimelineRow();
  const document = row.event.data as DocumentResponse;
  const menuItems = useDeleteItem(
    onDeleteDocument && (() => onDeleteDocument(document)),
  );
  return (
    <TimelineRow
      {...row}
      Icon={FileTextIcon}
      title={document.title}
      control={<RowMenu items={menuItems} />}
    >
      {document.notes && (
        <RowNote className="line-clamp-2">{document.notes}</RowNote>
      )}
      <DocumentDownloadLink
        documentId={document.id}
        fileName={document.fileName}
      />
    </TimelineRow>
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
    <RowNote>
      {t('split.newQueenRow')}: {t(`split.queenSource.${queenSource}`)}
    </RowNote>
  );
};

const ActionEntry: React.FC<EntryProps> = row => {
  const { t } = useTranslation(['common', 'hive']);
  const { getActionHref, onEditAction, onDeleteAction, onUndoSplit } =
    useTimelineRow();
  const action = row.event.data as ActionResponse;
  const { harvestId } = action;
  // A harvest's own page is where its entry is changed.
  const deleteItems = useDeleteItem(
    onDeleteAction && !harvestId ? () => onDeleteAction(action) : undefined,
  );
  const menuItems: RowMenuItem[] = [];
  if (onEditAction && !harvestId) {
    menuItems.push({
      label: t('common:actions.edit'),
      Icon: Pencil,
      onSelect: () => onEditAction(action),
    });
  }
  if (onUndoSplit && action.type === ActionType.SPLIT) {
    menuItems.push({
      label: t('common:timeline.undoSplit'),
      Icon: Undo2,
      onSelect: () => onUndoSplit(action),
    });
  }
  menuItems.push(...deleteItems);

  return (
    <TimelineRow
      {...row}
      Icon={getActionMeta(action.type).Icon}
      title={getActionLabel(action, t)}
      href={getActionHref?.(action)}
      facts={
        <>
          <CombineCounterpartLink action={action} />
          {action.inspectionId && (
            <Link
              to={`/inspections/${action.inspectionId}`}
              className="relative z-10 text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
            >
              {t('common:timeline.fromInspection')}
            </Link>
          )}
        </>
      }
      control={<RowMenu items={menuItems} />}
    >
      <SplitQueenSourceLine action={action} />
      {action.notes && <RowNote>{action.notes}</RowNote>}
    </TimelineRow>
  );
};

const TimelineEventRow = memo(function TimelineEventRow(row: EntryProps) {
  switch (row.event.type) {
    case 'inspection':
      return row.event.isUpcoming ? (
        <ScheduledInspectionEntry {...row} />
      ) : (
        <PastInspectionEntry {...row} />
      );
    case 'quick-check':
      return <QuickCheckEntry {...row} />;
    case 'photo':
      return <PhotoEntry {...row} />;
    case 'document':
      return <DocumentEntry {...row} />;
    default:
      return <ActionEntry {...row} />;
  }
});

const TimelineSkeleton = () => (
  <div aria-busy="true" className="space-y-1">
    <Skeleton className="mb-3 h-4 w-28" />
    {[1, 2, 3, 4].map(i => (
      <div key={i} className="flex h-10 items-center gap-3">
        <Skeleton className="h-4 w-12 sm:w-18" />
        <Skeleton className="size-8 rounded-full" />
        <Skeleton className="h-4 w-1/2" />
      </div>
    ))}
  </div>
);

/** Quiet select in the toolbar; filled once it narrows the list. */
const FilterSelect = <T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string }[];
}) => (
  <Select value={value} onValueChange={next => onChange(next as T)}>
    <SelectTrigger
      size="sm"
      aria-label={label}
      className={cn(
        'border-transparent px-2 shadow-none hover:bg-accent dark:bg-transparent',
        value === 'all' ? 'text-muted-foreground' : 'bg-accent dark:bg-accent',
      )}
    >
      <SelectValue />
    </SelectTrigger>
    <SelectContent>
      {options.map(option => (
        <SelectItem key={option.value} value={option.value}>
          {option.label}
        </SelectItem>
      ))}
    </SelectContent>
  </Select>
);

export const TimelineEventList: React.FC<TimelineEventListProps> = ({
  inspections,
  actions,
  quickChecks,
  photos,
  documents,
  isLoading,
  maxDisplayed = 10,
  title,
  emptyMessage,
  handlers,
  getHiveName,
  hives,
  children,
}) => {
  const { t, i18n } = useTranslation('common');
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
  const sections = useMemo(
    () =>
      groupIntoSections(displayedEvents, t('timeline.upcoming'), i18n.language),
    [displayedEvents, t, i18n.language],
  );

  const hasActiveFilters =
    eventTypeFilter !== 'all' ||
    dateRangeFilter !== 'all' ||
    hiveFilter !== 'all';

  const clearFilters = () => {
    setEventTypeFilter('all');
    setDateRangeFilter('all');
    setHiveFilter('all');
  };

  return (
    <TimelineRowContext value={rowContext}>
      <div
        className="mb-4 flex flex-wrap items-center gap-2"
        data-test="timeline-toolbar"
      >
        {title && <h2 className="mr-auto text-base font-semibold">{title}</h2>}
        <div
          className={cn(
            'flex flex-wrap items-center gap-1',
            title ? 'max-sm:order-last max-sm:-ml-2 max-sm:w-full' : '-ml-2',
          )}
        >
          <FilterSelect
            label={t('timeline.filterEventType')}
            value={eventTypeFilter}
            onChange={setEventTypeFilter}
            options={[
              { value: 'all', label: t('timeline.allEvents') },
              { value: 'inspections', label: t('timeline.inspections') },
              { value: 'feeding', label: t('timeline.feeding') },
              { value: 'treatment', label: t('timeline.treatments') },
              { value: 'harvest', label: t('timeline.harvests') },
              { value: 'quick-checks', label: t('quickCheck.title') },
              { value: 'photos', label: t('timeline.photos') },
              { value: 'documents', label: t('timeline.documents') },
              { value: 'notes', label: t('timeline.notes') },
              { value: 'other', label: t('timeline.other') },
            ]}
          />
          <FilterSelect
            label={t('timeline.filterDateRange')}
            value={dateRangeFilter}
            onChange={setDateRangeFilter}
            options={[
              { value: 'all', label: t('timeline.allTime') },
              { value: '1month', label: t('timeline.lastMonth') },
              { value: '3months', label: t('timeline.last3Months') },
              { value: '6months', label: t('timeline.last6Months') },
              { value: 'year', label: t('timeline.lastYear') },
            ]}
          />
          {hives && hives.length > 0 && (
            <FilterSelect
              label={t('timeline.filterHive')}
              value={hiveFilter}
              onChange={setHiveFilter}
              options={[
                { value: 'all', label: t('timeline.allHives') },
                ...hives.map(({ id, name }) => ({ value: id, label: name })),
              ]}
            />
          )}
          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="icon"
              className="size-8 text-muted-foreground"
              title={t('timeline.clearFilters')}
              aria-label={t('timeline.clearFilters')}
              onClick={clearFilters}
            >
              <X />
            </Button>
          )}
        </div>
        {children}
      </div>

      {isLoading && <TimelineSkeleton />}

      {!isLoading && sections.length === 0 && (
        <p className="py-6 text-sm text-muted-foreground">
          {hasActiveFilters
            ? t('timeline.noMatchingFilters')
            : (emptyMessage ?? t('timeline.noActivity'))}
        </p>
      )}

      {!isLoading && sections.length > 0 && (
        <div className="space-y-6">
          {sections.map(section => (
            <section key={section.key} aria-label={section.label}>
              <h3 className="mb-1 text-sm text-muted-foreground first-letter:uppercase">
                {section.label}
              </h3>
              <ol>
                {section.events.map((event, index) => (
                  <TimelineEventRow
                    key={event.id}
                    event={event}
                    showDay={
                      index === 0 ||
                      !isSameDay(
                        event.timestamp,
                        section.events[index - 1].timestamp,
                      )
                    }
                  />
                ))}
              </ol>
            </section>
          ))}

          {timelineEvents.length > maxDisplayed && (
            <Button
              variant="outline"
              size="sm"
              className="w-full"
              onClick={() => setShowAll(!showAll)}
            >
              {showAll
                ? t('timeline.showLess')
                : t('timeline.showMore', {
                    count: timelineEvents.length - maxDisplayed,
                  })}
              <ChevronDownIcon
                className={cn('transition-transform', showAll && 'rotate-180')}
              />
            </Button>
          )}
        </div>
      )}

      {rescheduleDialogElement}
    </TimelineRowContext>
  );
};
