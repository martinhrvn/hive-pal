import { useMemo, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useApiary } from '@/hooks/use-apiary';
import { useApiaryPermission } from '@/hooks/useApiaryPermission';
import { useTranslation } from 'react-i18next';
import { useHives, useInspections } from '@/api/hooks';
import {
  HiveResponse,
  InspectionResponse,
  InspectionStatus,
} from 'shared-schemas';
import { InspectionActionSidebar } from './components';
import { ActionTypeBadges } from './components/action-type-badges';
import { ScheduledInspectionCard } from './components/scheduled-inspection-card';
import { isFuture, isPast, isToday, parseISO } from 'date-fns';
import {
  ActivityIcon,
  CalendarClockIcon,
  CalendarIcon,
  ClipboardCheckIcon,
  CloudIcon,
  CloudRainIcon,
  CrownIcon,
  EyeIcon,
  HistoryIcon,
  InfoIcon,
  PencilIcon,
  SunIcon,
  ThermometerIcon,
} from 'lucide-react';
import { TrendIndicator } from '@/components/common/trend-indicator';
import { largestRemainder } from '@/utils/math';
import { FRAME_FIELDS } from '@/constants/frame-fields';
import { getInspectionDisplayDate } from '@/utils/inspection-display-date';
import { useDateFormat } from '@/hooks/use-date-format';

import {
  MainContent,
  PageAside,
  PageGrid,
} from '@/components/layout/page-grid-layout';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { StatusPill, type StatusTone } from '@/components/common/status-pill';
import { EmptyState } from '@/components/dashboard/empty-state';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  DataTable,
  DataTableSearch,
  ColumnVisibilityMenu,
  filterRows,
  useDataTable,
  type DataTableColumn,
  type DataTableInstance,
} from '@/components/data-table';

type TFn = (key: string, options?: Record<string, unknown>) => string;

// Define tab enum for cleaner code
enum InspectionTab {
  ALL = 'all',
  RECENT = 'recent',
  UPCOMING = 'upcoming',
}

export const InspectionListPage = () => {
  const { t } = useTranslation(['inspection', 'common']);
  // Get view type from URL param, defaults to 'all'
  const { view } = useParams<{ view: string }>();
  const activeTab = (view as InspectionTab) || InspectionTab.ALL;

  const navigate = useNavigate();
  const { activeApiary } = useApiary();
  const { canEdit, canEditApiary } = useApiaryPermission();
  const isSubjective = activeApiary?.settings?.inspectionType === 'subjective';
  const [selectedHiveId, setSelectedHiveId] = useState<string | undefined>(
    undefined,
  );

  // Fetch inspections and hives
  const {
    data: inspections,
    isLoading: isLoadingInspections,
    refetch: refetchInspections,
  } = useInspections(
    selectedHiveId && selectedHiveId !== 'all'
      ? { hiveId: selectedHiveId }
      : undefined,
  );

  const { data: hivesData, isLoading: isLoadingHives } = useHives();
  const { formatDate, formatTime } = useDateFormat();

  // Strength of each inspection's previous inspection of the same hive, for
  // the trend arrow. Computed from the full list so sorting or searching the
  // table cannot change it.
  const previousStrength = useMemo(() => {
    const previous = new Map<string, number | null>();
    const latestByHive = new Map<string, number | null>();
    const oldestFirst = [...(inspections ?? [])].sort(
      (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
    );
    for (const inspection of oldestFirst) {
      if (latestByHive.has(inspection.hiveId)) {
        previous.set(
          inspection.id,
          latestByHive.get(inspection.hiveId) ?? null,
        );
      }
      latestByHive.set(
        inspection.hiveId,
        inspection.observations?.strength ?? null,
      );
    }
    return previous;
  }, [inspections]);

  // Declarative columns for the inspection tables. Kept stable per relevant
  // input so the table state doesn't churn.
  const columns = useMemo(
    () =>
      buildInspectionColumns({
        t,
        hives: hivesData ?? [],
        isSubjective,
        activeTab,
        canEditApiary,
        formatDate,
        formatTime,
        previousStrength,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- canEditApiary is recreated per render; it depends on hivesData/apiaries only
    [
      t,
      hivesData,
      isSubjective,
      activeTab,
      formatDate,
      formatTime,
      previousStrength,
    ],
  );

  // Handle tab changes
  const handleTabChange = (value: string) => {
    navigate(
      value === InspectionTab.ALL
        ? '/inspections'
        : `/inspections/list/${value}`,
    );
  };

  // Filter inspections based on tab and search term
  const filteredInspections = useMemo(() => {
    if (!inspections) return [];

    // First apply search filter
    const searchFiltered = [...inspections];

    // Then apply tab filter
    switch (activeTab) {
      case InspectionTab.RECENT:
        return searchFiltered.filter(inspection => {
          const inspectionDate = parseISO(inspection.date as string);
          return isPast(inspectionDate) && !isToday(inspectionDate);
        });

      case InspectionTab.UPCOMING:
        return searchFiltered.filter(inspection => {
          const inspectionDate = parseISO(inspection.date as string);
          return isFuture(inspectionDate) || isToday(inspectionDate);
        });

      case InspectionTab.ALL:
      default:
        return searchFiltered;
    }
  }, [inspections, activeTab]);

  // Sort inspections by date (most recent first for past, soonest first for upcoming)
  const sortedInspections = useMemo(() => {
    return [...filteredInspections].sort((a, b) => {
      const dateA = new Date(a.date);
      const dateB = new Date(b.date);

      if (activeTab === InspectionTab.UPCOMING) {
        return dateA.getTime() - dateB.getTime(); // Ascending (soonest first)
      } else {
        return dateB.getTime() - dateA.getTime(); // Descending (most recent first)
      }
    });
  }, [filteredInspections, activeTab]);

  // The Upcoming tab shows scheduled inspections as cards; its table only
  // lists the rest (cancelled, …).
  const tableRows = useMemo(
    () =>
      activeTab === InspectionTab.UPCOMING
        ? sortedInspections.filter(
            inspection =>
              inspection.status !== InspectionStatus.SCHEDULED &&
              inspection.status !== InspectionStatus.COMPLETED,
          )
        : sortedInspections,
    [sortedInspections, activeTab],
  );

  // One table for all tabs: rows arrive sorted by date, and the search and
  // the persisted column visibility are shared across the tabs.
  const table = useDataTable({
    data: tableRows,
    columns,
    getRowId: inspection => inspection.id,
    features: {
      sorting: true,
      filtering: true,
      columnVisibility: 'inspections',
    },
  });

  const isLoading = isLoadingInspections || isLoadingHives;

  const emptyState = (
    <EmptyState
      icon={<ClipboardCheckIcon />}
      title={t('inspection:list.noInspections')}
      description={t('inspection:list.emptyDescription')}
    >
      {canEdit && (
        <Button asChild>
          <Link to="/inspections/create">{t('inspection:list.emptyCta')}</Link>
        </Button>
      )}
    </EmptyState>
  );

  return (
    <PageGrid>
      <MainContent>
        {/* Tabs for filtering */}
        <Tabs defaultValue={activeTab} onValueChange={handleTabChange}>
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 mb-6">
            <TabsList className="mb-2 sm:mb-0">
              <TabsTrigger
                value={InspectionTab.ALL}
                className="flex items-center gap-1"
              >
                <ClipboardCheckIcon className="size-4" />
                <span>{t('inspection:tabs.all')}</span>
              </TabsTrigger>
              <TabsTrigger
                value={InspectionTab.RECENT}
                className="flex items-center gap-1"
              >
                <HistoryIcon className="size-4" />
                <span>{t('inspection:tabs.recent')}</span>
              </TabsTrigger>
              <TabsTrigger
                value={InspectionTab.UPCOMING}
                className="flex items-center gap-1"
              >
                <CalendarClockIcon className="size-4" />
                <span>{t('inspection:tabs.upcoming')}</span>
              </TabsTrigger>
            </TabsList>

            <div className="flex flex-col sm:flex-row gap-4">
              <DataTableSearch
                table={table}
                placeholder={t('inspection:list.searchPlaceholder')}
              />

              <div className="w-full sm:w-64">
                <Select
                  value={selectedHiveId}
                  onValueChange={value => setSelectedHiveId(value)}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue
                      placeholder={t('inspection:list.filterByHive')}
                    />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">
                      {t('inspection:list.allHives')}
                    </SelectItem>
                    {hivesData?.map(hive => (
                      <SelectItem key={hive.id} value={hive.id}>
                        {hive.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Choose which table columns are visible (persisted per user). */}
              <ColumnVisibilityMenu table={table} />
            </div>
          </div>

          <TabsContent value={InspectionTab.ALL}>
            <DataTable
              table={table}
              showToolbar={false}
              isLoading={isLoading}
              caption={t('inspection:list.allInspections')}
              emptyState={emptyState}
            />
          </TabsContent>

          <TabsContent value={InspectionTab.RECENT}>
            <DataTable
              table={table}
              showToolbar={false}
              isLoading={isLoading}
              caption={t('inspection:list.recentInspections')}
              emptyState={emptyState}
            />
          </TabsContent>

          <TabsContent value={InspectionTab.UPCOMING}>
            {isLoading ? (
              <DataTable table={table} showToolbar={false} isLoading />
            ) : (
              renderUpcomingInspections(
                // The search applies to the scheduled cards as well.
                filterRows(
                  sortedInspections,
                  table.getState().globalFilter,
                  columns,
                ),
                hivesData,
                t,
                refetchInspections,
                table,
                emptyState,
              )
            )}
          </TabsContent>
        </Tabs>
      </MainContent>

      <PageAside>
        <InspectionActionSidebar
          onRefreshData={() => refetchInspections()}
          selectedHiveId={selectedHiveId}
          onChangeView={handleTabChange}
          currentView={activeTab}
        />
      </PageAside>
    </PageGrid>
  );
};

const indexHives = (hives: HiveResponse[] = []) =>
  new Map(hives.map(hive => [hive.id, hive]));

const getHiveName = (
  hiveId: string,
  hives: Map<string, HiveResponse>,
  t: (key: string) => string,
) => hives.get(hiveId)?.name ?? t('inspection:list.unknownHive');

const INSPECTION_STATUS_TONE: Partial<Record<InspectionStatus, StatusTone>> = {
  [InspectionStatus.SCHEDULED]: 'info',
  [InspectionStatus.COMPLETED]: 'success',
  [InspectionStatus.OVERDUE]: 'danger',
};

const getStatusBadge = (
  status: InspectionStatus,
  t: (key: string) => string,
) => (
  <StatusPill size="sm" tone={INSPECTION_STATUS_TONE[status] ?? 'neutral'}>
    {t(`inspection:status.${status.toLowerCase()}`)}
  </StatusPill>
);

/**
 * Renders the weather cell content: temperature and weather icon
 */
const renderWeatherCell = (
  inspection: InspectionResponse,
  t: (key: string) => string,
) => {
  return (
    <div className="flex items-center gap-2">
      {inspection.temperature && (
        <div className="flex items-center gap-1 text-muted-foreground">
          <ThermometerIcon className="size-4" />
          <span>{inspection.temperature}°</span>
        </div>
      )}
      {inspection.weatherConditions ? (
        <div className="flex items-center gap-1">
          {getWeatherIcon(inspection.weatherConditions)}
        </div>
      ) : (
        <span className="text-muted-foreground italic">
          {t('inspection:fields.notRecorded')}
        </span>
      )}
    </div>
  );
};

/**
 * Renders the strength/frame cell with popover containing frame breakdown
 */
const renderStrengthCell = ({
  inspection,
  activeTab,
  isSubjective,
  strength,
  totalFrames,
  strengthDelta,
  frameCounts,
  framePcts,
  obs,
  t,
}: {
  inspection: InspectionResponse;
  activeTab: InspectionTab;
  isSubjective: boolean;
  strength: number | null;
  totalFrames: number | null;
  strengthDelta: number | null;
  frameCounts: number[];
  framePcts: number[] | null;
  obs: NonNullable<InspectionResponse['observations']> | undefined;
  t: (key: string) => string;
}) => {
  // If subjective, upcoming, or scheduled - show status badge instead
  if (
    isSubjective ||
    activeTab === InspectionTab.UPCOMING ||
    inspection.status === InspectionStatus.SCHEDULED
  ) {
    return getStatusBadge(inspection.status, t);
  }

  // Otherwise show strength with popover
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="flex items-center gap-1 p-0 h-auto"
        >
          {strength == null ? (
            <span className="text-muted-foreground text-sm">—</span>
          ) : (
            <>
              <span className="font-medium tabular-nums">
                {strength}
                {totalFrames != null ? `/${totalFrames}` : ''}
              </span>
              <TrendIndicator delta={strengthDelta} iconClassName="size-3" />
            </>
          )}
          <InfoIcon className="size-3 text-muted-foreground ml-1" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-60">
        <div className="space-y-3">
          <h4 className="font-medium text-sm">
            {t('inspection:list.broodNestStats')}
          </h4>

          {framePcts ? (
            <div className="space-y-1.5">
              {FRAME_FIELDS.map((f, i) => {
                if (frameCounts[i] === 0) return null;
                return (
                  <div key={f.key} className="flex items-center gap-2">
                    <span
                      className="size-2 rounded-full shrink-0"
                      style={{ backgroundColor: f.color }}
                    />
                    <span className="text-sm flex-1">
                      {t(`inspection:observations.${f.obsKey}`)}
                    </span>
                    <span className="text-sm font-medium tabular-nums">
                      {framePcts[i]}%
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              {t('inspection:list.noFrameData')}
            </p>
          )}

          {obs?.queenCells != null && obs.queenCells > 0 && (
            <div className="flex items-center gap-2 pt-2 border-t">
              <CrownIcon className="h-3.5 w-3.5 text-rose-500 shrink-0" />
              <span className="text-sm flex-1">
                {t('inspection:observations.queenCells')}
              </span>
              <span className="text-sm font-medium tabular-nums">
                {obs.queenCells}
              </span>
            </div>
          )}

          {inspection.score?.warnings &&
            inspection.score.warnings.length > 0 && (
              <div className="pt-2 border-t">
                <h5 className="text-sm font-medium text-warning-foreground flex items-center gap-1 mb-1">
                  <ActivityIcon className="size-3" />
                  {t('inspection:scores.warnings')}
                </h5>
                <ul className="text-xs space-y-1">
                  {inspection.score.warnings.map(warning => (
                    <li key={warning} className="text-muted-foreground">
                      {warning}
                    </li>
                  ))}
                </ul>
              </div>
            )}
        </div>
      </PopoverContent>
    </Popover>
  );
};

/**
 * Declarative column set for the inspection tables. Every column carries a
 * stable `id` used for persisted visibility; the leading `rowActions` column
 * cannot be hidden so a row always has an affordance to open (and, with edit
 * permission, edit) the inspection.
 */
const buildInspectionColumns = ({
  t,
  hives,
  isSubjective,
  activeTab,
  canEditApiary,
  formatDate,
  formatTime,
  previousStrength,
}: {
  t: TFn;
  hives: HiveResponse[];
  isSubjective: boolean;
  activeTab: InspectionTab;
  // Per-row edit permission, keyed by the inspection's hive's apiary.
  canEditApiary: (apiaryId?: string | null) => boolean;
  formatDate: (date: Date | string) => string;
  formatTime: (date: Date | string) => string;
  // Strength of the previous inspection of the same hive, by inspection id.
  previousStrength: Map<string, number | null>;
}): DataTableColumn<InspectionResponse>[] => {
  const hiveById = indexHives(hives);
  const canEditInspection = (inspection: InspectionResponse) =>
    canEditApiary(hiveById.get(inspection.hiveId)?.apiaryId);
  const showsStatus = activeTab === InspectionTab.UPCOMING || isSubjective;
  const strengthHeader = showsStatus
    ? t('inspection:fields.status')
    : t('inspection:observations.strength');

  return [
    {
      // Leading row actions: open the inspection and (with edit permission) jump
      // straight to its edit form. Kept on the left so it stays visible even
      // when a wide table scrolls horizontally, and non-hideable so every row
      // always has these affordances. Icon-only with accessible labels.
      id: 'rowActions',
      header: <span className="sr-only">{t('inspection:actions.view')}</span>,
      enableHiding: false,
      meta: {
        menuLabel: t('inspection:actions.view'),
        cellClassName: 'w-0 whitespace-nowrap',
      },
      cell: ({ row: inspection }) => (
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" className="size-8" asChild>
            <Link
              to={`/inspections/${inspection.id}`}
              aria-label={t('inspection:actions.view')}
              title={t('inspection:actions.view')}
            >
              <EyeIcon className="size-4" />
            </Link>
          </Button>
          {canEditInspection(inspection) && (
            <Button variant="ghost" size="icon" className="size-8" asChild>
              <Link
                to={`/inspections/${inspection.id}/edit`}
                aria-label={t('inspection:actions.edit')}
                title={t('inspection:actions.edit')}
              >
                <PencilIcon className="size-4" />
              </Link>
            </Button>
          )}
        </div>
      ),
    },
    {
      id: 'dateTime',
      header: t('inspection:fields.dateTime'),
      accessorFn: inspection => new Date(inspection.date),
      meta: {
        menuLabel: t('inspection:fields.dateTime'),
        cellClassName: 'font-medium',
      },
      cell: ({ row: inspection }) => (
        <div className="flex items-center gap-2">
          <CalendarIcon className="size-4 text-muted-foreground" />
          {formatDate(new Date(inspection.date))}
          <br />
          <span className="text-xs text-muted-foreground">
            {formatTime(new Date(inspection.date))}
          </span>
        </div>
      ),
    },
    {
      id: 'hive',
      header: t('inspection:fields.hive'),
      // Cap the width so long hive names don't stretch the column; the full
      // name stays available on hover.
      accessorFn: inspection => getHiveName(inspection.hiveId, hiveById, t),
      cell: ({ value }) => {
        const name = value as string;
        return (
          <span className="block max-w-[7rem] truncate" title={name}>
            {name}
          </span>
        );
      },
    },
    {
      id: 'weather',
      header: t('inspection:fields.weather'),
      cell: ({ row: inspection }) => renderWeatherCell(inspection, t),
    },
    {
      id: 'strength',
      header: strengthHeader,
      accessorFn: inspection =>
        showsStatus ? inspection.status : inspection.observations?.strength,
      enableGlobalFilter: false,
      sortDescFirst: !showsStatus,
      meta: { menuLabel: t('inspection:fields.strength') },
      cell: ({ row: inspection }) => {
        const obs = inspection.observations;
        const strength = obs?.strength ?? null;
        const totalFrames = obs?.totalFrames ?? null;
        const prevStrength = previousStrength.get(inspection.id) ?? null;
        const strengthDelta =
          strength != null && prevStrength != null
            ? strength - prevStrength
            : null;

        const frameCounts = FRAME_FIELDS.map(
          f => (obs?.[f.obsKey] as number | null | undefined) ?? 0,
        );
        const frameTotal = frameCounts.reduce((a, b) => a + b, 0);
        const framePcts =
          frameTotal > 0 ? largestRemainder(frameCounts, frameTotal) : null;

        return renderStrengthCell({
          inspection,
          activeTab,
          isSubjective,
          strength,
          totalFrames,
          strengthDelta,
          frameCounts,
          framePcts,
          obs,
          t,
        });
      },
    },
    {
      id: 'queenSeen',
      header: t('inspection:fields.queenSeen'),
      accessorFn: inspection => inspection.observations?.queenSeen,
      cell: ({ row: inspection }) =>
        inspection.observations?.queenSeen === null ? (
          <span className="text-muted-foreground italic">
            {t('inspection:fields.notRecorded')}
          </span>
        ) : (
          <span
            className={
              inspection.observations?.queenSeen
                ? 'text-success-foreground'
                : 'text-warning-foreground'
            }
          >
            {inspection.observations?.queenSeen
              ? t('inspection:fields.yes')
              : t('inspection:fields.no')}
          </span>
        ),
    },
    {
      id: 'notes',
      header: t('inspection:fields.notes'),
      accessorFn: inspection => inspection.notes?.trim(),
      enableSorting: false,
      // Off by default — the user enables it via the Columns menu. Abbreviated
      // to a single truncated line; the full text shows on hover.
      meta: { defaultHidden: true, cellClassName: 'max-w-[12rem]' },
      cell: ({ value }) => {
        const notes = value as string | undefined;
        if (!notes) {
          return <span className="text-muted-foreground">—</span>;
        }
        return (
          <span
            className="block truncate text-sm text-muted-foreground"
            title={notes}
          >
            {notes}
          </span>
        );
      },
    },
    {
      // The beekeeping actions recorded in the inspection (feeding, treatment,
      // frames, …), shown as compact chips. This is what "Actions" means here.
      id: 'actions',
      header: t('inspection:fields.actions'),
      cell: ({ row: inspection }) => (
        <ActionTypeBadges
          actions={inspection.actions ?? []}
          weightCount={inspection.weights?.length ?? 0}
        />
      ),
    },
  ];
};

const renderUpcomingInspections = (
  inspections: InspectionResponse[],
  hives: HiveResponse[] | undefined,
  t: TFn,
  refetchInspections: () => void,
  table: DataTableInstance<InspectionResponse>,
  emptyState: ReactNode,
) => {
  const hiveById = indexHives(hives);
  // Filter only scheduled inspections for cards
  const scheduledInspections = inspections.filter(
    inspection => inspection.status === InspectionStatus.SCHEDULED,
  );

  // Group inspections by date category
  const today = [];
  const upcoming = [];
  const overdue = [];

  for (const inspection of scheduledInspections) {
    const inspectionDate = getInspectionDisplayDate(inspection);
    if (isToday(inspectionDate)) {
      today.push(inspection);
    } else if (isPast(inspectionDate)) {
      overdue.push(inspection);
    } else {
      upcoming.push(inspection);
    }
  }

  return (
    <div className="space-y-6">
      {/* Overdue inspections */}
      {overdue.length > 0 && (
        <div>
          <h3 className="text-lg font-semibold text-destructive mb-3 flex items-center gap-2">
            <CalendarClockIcon className="size-5" />
            {t('inspection:scheduled.overdueInspections')} ({overdue.length})
          </h3>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {overdue.map(inspection => (
              <ScheduledInspectionCard
                key={inspection.id}
                inspection={inspection}
                hiveName={getHiveName(inspection.hiveId, hiveById, t)}
                onUpdate={refetchInspections}
              />
            ))}
          </div>
        </div>
      )}

      {/* Today's inspections */}
      {today.length > 0 && (
        <div>
          <h3 className="text-lg font-semibold text-info-foreground mb-3 flex items-center gap-2">
            <CalendarClockIcon className="size-5" />
            {t('inspection:scheduled.todaysInspections')} ({today.length})
          </h3>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {today.map(inspection => (
              <ScheduledInspectionCard
                key={inspection.id}
                inspection={inspection}
                hiveName={getHiveName(inspection.hiveId, hiveById, t)}
                onUpdate={refetchInspections}
              />
            ))}
          </div>
        </div>
      )}

      {/* Upcoming inspections */}
      {upcoming.length > 0 && (
        <div>
          <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
            <CalendarClockIcon className="size-5" />
            {t('inspection:scheduled.upcomingInspections')} ({upcoming.length})
          </h3>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {upcoming.map(inspection => (
              <ScheduledInspectionCard
                key={inspection.id}
                inspection={inspection}
                hiveName={getHiveName(inspection.hiveId, hiveById, t)}
                onUpdate={refetchInspections}
              />
            ))}
          </div>
        </div>
      )}

      {/* Show non-scheduled, non-completed inspections in a table below */}
      {table.getTotalRowCount() > 0 && (
        <div>
          <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
            <HistoryIcon className="size-5" />
            {t('inspection:scheduled.otherUpcomingInspections')}
          </h3>
          <DataTable
            table={table}
            showToolbar={false}
            caption={t('inspection:list.cancelledInspections')}
          />
        </div>
      )}

      {scheduledInspections.length === 0 &&
        table.getTotalRowCount() === 0 &&
        emptyState}
    </div>
  );
};

// Helper function to determine the appropriate weather icon
const getWeatherIcon = (weatherCondition: string | null | undefined) => {
  if (!weatherCondition) return null;

  const condition = weatherCondition.toLowerCase();

  // Return the appropriate icon based on weather condition keywords
  if (condition.includes('sunny') || condition.includes('clear')) {
    return <SunIcon className="size-4 text-honey" />;
  } else if (condition.includes('partly cloudy')) {
    return <CloudIcon className="size-4 text-info" />;
  } else if (condition.includes('cloudy') || condition.includes('overcast')) {
    return <CloudIcon className="size-4 text-muted-foreground" />;
  } else if (condition.includes('rain')) {
    return <CloudRainIcon className="size-4 text-info" />;
  }

  // Default to thermometer if no specific condition matches
  return <ThermometerIcon className="size-4 text-muted-foreground" />;
};
