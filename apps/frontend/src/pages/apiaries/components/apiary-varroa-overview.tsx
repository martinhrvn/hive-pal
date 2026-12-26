import { useMemo, useState } from 'react';
import { subYears } from 'date-fns';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  AlertTriangle,
  type LucideIcon,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Line, LineChart, ReferenceLine, XAxis, YAxis } from 'recharts';
import {
  type ActionResponse,
  ActionType,
  type HiveResponse,
  HiveStatus,
  type ResolvedVarroaSettings,
  type VarroaLoadUnit,
  varroaThreshold,
} from 'shared-schemas';
import { useActions, useHives } from '@/api/hooks';
import { StatusPill, type StatusTone } from '@/components/common/status-pill';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { ChartContainer, ChartTooltip } from '@/components/ui/chart';
import { Skeleton } from '@/components/ui/skeleton';
import { useDateFormat } from '@/hooks/use-date-format';
import { formatVarroaLoad, roundVarroaLoad } from '@/lib/varroa';
import {
  type HiveVarroaSummary,
  sortByVarroaUrgency,
  summarizeHiveVarroa,
  type VarroaCountPoint,
  type VarroaStatus,
} from '@/lib/varroa-overview';

const STATUS_TONE: Record<VarroaStatus, StatusTone> = {
  high: 'danger',
  watch: 'warning',
  low: 'success',
  handled: 'info',
  afterTreatment: 'info',
  outdated: 'neutral',
};

const TREND_ICON: Record<'up' | 'down' | 'flat', LucideIcon> = {
  up: ArrowUp,
  down: ArrowDown,
  flat: ArrowRight,
};

const CHART_CONFIG = { value: { color: 'var(--chart-1)' } };

const SparklineTooltip = ({
  active,
  payload,
}: {
  active?: boolean;
  payload?: { payload: VarroaCountPoint }[];
}) => {
  const { t } = useTranslation('common');
  const { formatDate } = useDateFormat();
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <div className="rounded-md border bg-background px-2 py-1 text-xs shadow-xl">
      <span className="font-medium tabular-nums">
        {formatVarroaLoad(point, t)}
      </span>{' '}
      <span className="text-muted-foreground">
        {formatDate(new Date(point.t))}
      </span>
    </div>
  );
};

/** The past year's counts. Tiles share both scales, so they compare. */
const Sparkline = ({
  points,
  domain,
  max,
  threshold,
}: {
  points: VarroaCountPoint[];
  domain: [number, number];
  max: number;
  threshold: number | null;
}) => (
  <ChartContainer config={CHART_CONFIG} className="aspect-auto h-14 w-full">
    <LineChart data={points} margin={{ top: 6, right: 6, bottom: 6, left: 6 }}>
      <XAxis dataKey="t" type="number" domain={domain} hide />
      <YAxis domain={[0, max]} hide />
      {threshold !== null && (
        <ReferenceLine
          y={threshold}
          stroke="var(--muted-foreground)"
          strokeDasharray="4 3"
          strokeOpacity={0.6}
        />
      )}
      <ChartTooltip content={<SparklineTooltip />} />
      <Line
        type="linear"
        dataKey="value"
        stroke="var(--color-value)"
        strokeWidth={2}
        dot={{ r: 2, fill: 'var(--color-value)' }}
        activeDot={{ r: 4 }}
        isAnimationActive={false}
      />
    </LineChart>
  </ChartContainer>
);

const HiveTile = ({
  name,
  summary,
  domain,
  max,
  threshold,
}: {
  name: string;
  summary: HiveVarroaSummary;
  domain: [number, number];
  max: number;
  threshold: number | null;
}) => {
  const { t } = useTranslation(['apiary', 'common']);
  const { formatDate } = useDateFormat();
  const { latest, status, trend, yearAverage } = summary;
  const TrendIcon = trend && TREND_ICON[trend];

  return (
    <li
      className="flex flex-col gap-2 rounded-lg border p-4"
      data-test="varroa-tile"
    >
      <div className="flex items-start justify-between gap-2">
        <Link
          to={`/hives/${summary.hiveId}`}
          className="min-w-0 truncate font-medium hover:underline"
        >
          {name}
        </Link>
        <StatusPill tone={STATUS_TONE[status]} size="sm">
          {status === 'high' && <AlertTriangle aria-hidden />}
          {t(`apiary:varroaOverview.status.${status}`)}
        </StatusPill>
      </div>
      <p className="flex items-baseline gap-1.5">
        <span className="text-2xl font-semibold">
          {roundVarroaLoad(latest.value)}
        </span>
        <span className="text-sm text-muted-foreground">
          {t(`apiary:varroaOverview.unit.${latest.unit}`)}
        </span>
        {TrendIcon && (
          <span className="ml-auto inline-flex items-center gap-1 self-center text-xs text-muted-foreground">
            <TrendIcon className="size-3.5" aria-hidden />
            {t(`apiary:varroaOverview.trend.${trend}`)}
          </span>
        )}
      </p>
      <Sparkline
        points={summary.points}
        domain={domain}
        max={max}
        threshold={threshold}
      />
      <p className="flex flex-wrap justify-between gap-x-3 text-xs text-muted-foreground">
        <span>{formatDate(new Date(latest.t))}</span>
        {yearAverage && (
          <span className="tabular-nums">
            {t('apiary:varroaOverview.yearAverage', {
              value: roundVarroaLoad(yearAverage.value),
              count: yearAverage.counts,
            })}
          </span>
        )}
      </p>
    </li>
  );
};

/** Varroa records of the active apiary's hives, one list per hive. */
const useVarroaActionsByHive = (startDate: string) => {
  const counts = useActions({ type: ActionType.VARROA_COUNT, startDate });
  const treatments = useActions({ type: ActionType.TREATMENT, startDate });
  const controls = useActions({ type: ActionType.VARROA_CONTROL, startDate });
  const byHive = useMemo(() => {
    const map = new Map<string, ActionResponse[]>();
    for (const list of [counts.data, treatments.data, controls.data]) {
      for (const action of list ?? []) {
        if (!action.hiveId) continue;
        const own = map.get(action.hiveId);
        if (own) own.push(action);
        else map.set(action.hiveId, [action]);
      }
    }
    return map;
  }, [counts.data, treatments.data, controls.data]);
  return {
    byHive,
    isLoading: counts.isLoading || treatments.isLoading || controls.isLoading,
    isError: counts.isError || treatments.isError || controls.isError,
  };
};

const summarizeHives = (
  hives: HiveResponse[],
  byHive: Map<string, ActionResponse[]>,
  settings: ResolvedVarroaSettings,
  now: Date,
) => {
  const summaries: HiveVarroaSummary[] = [];
  const uncounted: HiveResponse[] = [];
  for (const hive of hives) {
    if (hive.status !== HiveStatus.ACTIVE) continue;
    const summary = summarizeHiveVarroa(
      hive.id,
      byHive.get(hive.id) ?? [],
      settings,
      now,
    );
    if (summary) summaries.push(summary);
    else uncounted.push(hive);
  }
  return { summaries: sortByVarroaUrgency(summaries, settings), uncounted };
};

interface ApiaryVarroaOverviewProps {
  apiaryId: string;
  settings: ResolvedVarroaSettings;
}

/** Every hive's latest mite load at a glance, the most urgent first. */
export const ApiaryVarroaOverview = ({
  apiaryId,
  settings,
}: ApiaryVarroaOverviewProps) => {
  const { t } = useTranslation('apiary');
  // Fixed per visit, so the query keys stay stable.
  const [now] = useState(() => new Date());
  const [start] = useState(() => subYears(now, 1));
  const { data: hives } = useHives({ apiaryId });
  const { byHive, isLoading, isError } = useVarroaActionsByHive(
    start.toISOString(),
  );
  const { summaries, uncounted } = useMemo(
    () => summarizeHives(hives ?? [], byHive, settings, now),
    [hives, byHive, settings, now],
  );
  const names = new Map(hives?.map(h => [h.id, h.name]));
  const domain: [number, number] = [start.getTime(), now.getTime()];
  const maxOf = (unit: VarroaLoadUnit) =>
    Math.max(
      (varroaThreshold(unit, settings) ?? 0) * 1.2,
      ...summaries
        .filter(s => s.latest.unit === unit)
        .flatMap(s => s.points.map(p => p.value)),
      1,
    );
  const max = {
    PERCENT: maxOf('PERCENT'),
    MITES_PER_DAY: maxOf('MITES_PER_DAY'),
  };

  const content = () => {
    if (isError)
      return (
        <p className="text-sm text-muted-foreground">
          {t('varroaOverview.loadError')}
        </p>
      );
    if (isLoading || !hives)
      return (
        <div
          className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
          aria-busy="true"
        >
          <Skeleton className="h-44 rounded-lg" />
          <Skeleton className="h-44 rounded-lg" />
        </div>
      );
    if (summaries.length === 0)
      return (
        <p className="text-sm text-muted-foreground">
          {t('varroaOverview.empty')}
        </p>
      );
    return (
      <>
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {summaries.map(summary => (
            <HiveTile
              key={summary.hiveId}
              name={names.get(summary.hiveId) ?? ''}
              summary={summary}
              domain={domain}
              max={max[summary.latest.unit]}
              threshold={varroaThreshold(summary.latest.unit, settings)}
            />
          ))}
        </ul>
        {uncounted.length > 0 && (
          <p className="mt-4 text-sm text-muted-foreground">
            {t('varroaOverview.uncounted')}{' '}
            {uncounted.map((hive, i) => (
              <span key={hive.id}>
                {i > 0 && ', '}
                <Link to={`/hives/${hive.id}`} className="underline">
                  {hive.name}
                </Link>
              </span>
            ))}
          </p>
        )}
      </>
    );
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('varroaOverview.title')}</CardTitle>
        <CardDescription>{t('varroaOverview.description')}</CardDescription>
      </CardHeader>
      <CardContent>{content()}</CardContent>
    </Card>
  );
};
