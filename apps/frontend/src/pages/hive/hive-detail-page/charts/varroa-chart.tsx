import { useCallback, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceLine,
  XAxis,
  YAxis,
} from 'recharts';
import { addDays, parseISO } from 'date-fns';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import {
  ActionResponse,
  ActionType,
  type MiteCountMethod,
  type TreatmentActionDetails,
  type VarroaControlMethod,
  type VarroaLoadUnit,
  varroaLoad,
  varroaThreshold,
} from 'shared-schemas';
import { ChartContainer, ChartTooltip } from '@/components/ui/chart';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useDateFormat } from '@/hooks/use-date-format';
import {
  formatVarroaLoad,
  parseDurationDays,
  roundVarroaLoad,
  treatmentEfficacyLabel,
  varroaControlMethodLabel,
  varroaMethodLabel,
} from '@/lib/varroa';
import { useVarroaSettings } from '@/hooks/use-varroa-settings';
import { ChartCard } from './chart-card';
import { ChartPeriod } from './index';
import { useActionChartData } from './useChartData';

const DAY_MS = 24 * 60 * 60 * 1000;
/** Padding around the plotted range, so edge points and bands aren't clipped. */
const DOMAIN_PADDING_DAYS = 3;

interface VarroaPoint {
  t: number;
  value: number;
  unit: VarroaLoadUnit;
  method: MiteCountMethod;
  mites: number;
}

/** A treatment or a non-chemical measure, marked on the chart. */
interface TreatmentSpan {
  id: string;
  source: TreatmentActionDetails | VarroaControlMethod;
  start: number;
  /** null when the duration is unknown: drawn as a line on the start day. */
  end: number | null;
}

interface VarroaSeries {
  points: VarroaPoint[];
  treatments: TreatmentSpan[];
}

// Threshold caption, just above the dashed line at the right edge.
const THRESHOLD_LABEL = {
  position: 'insideBottomRight',
  fill: 'var(--muted-foreground)',
  fontSize: 11,
} as const;

// Rotated y-axis title, centred on the axis.
const Y_AXIS_LABEL = {
  angle: -90,
  position: 'insideLeft',
  style: { textAnchor: 'middle', fill: 'var(--muted-foreground)' },
} as const;

/** 0..max in about five even steps of 1, 2 or 5 × 10ⁿ. */
const evenTicks = (max: number): { yMax: number; yTicks: number[] } => {
  const raw = max / 5;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step =
    [1, 2, 5, 10].map(m => m * magnitude).find(m => m >= raw) ?? 10 * magnitude;
  const yMax = Math.ceil(max / step) * step;
  const count = Math.round(yMax / step);
  return {
    yMax,
    yTicks: Array.from({ length: count + 1 }, (_, i) =>
      roundVarroaLoad(i * step),
    ),
  };
};

const isVarroaOrTreatment = (action: ActionResponse) =>
  action.type === ActionType.VARROA_COUNT ||
  action.type === ActionType.TREATMENT ||
  action.type === ActionType.VARROA_CONTROL;

const isVarroaCount = (action: ActionResponse) =>
  action.type === ActionType.VARROA_COUNT;

const countActions = (actions: ActionResponse[]) => actions.length;

const toSeries = (actions: ActionResponse[]): VarroaSeries => {
  const points: VarroaPoint[] = [];
  const treatments: TreatmentSpan[] = [];
  for (const action of actions) {
    const t = parseISO(action.date).getTime();
    if (action.details.type === ActionType.VARROA_COUNT) {
      const load = varroaLoad(action.details);
      if (load) {
        points.push({
          t,
          ...load,
          method: action.details.method,
          mites: action.details.mites,
        });
      }
    } else if (action.details.type === ActionType.TREATMENT) {
      const days = parseDurationDays(action.details.duration);
      treatments.push({
        id: action.id,
        source: action.details,
        start: t,
        end: days ? addDays(t, days).getTime() : null,
      });
    } else if (action.details.type === ActionType.VARROA_CONTROL) {
      const { method, days } = action.details;
      treatments.push({
        id: action.id,
        source: method,
        start: t,
        end: days ? addDays(t, days).getTime() : null,
      });
    }
  }
  points.sort((a, b) => a.t - b.t);
  return { points, treatments };
};

/** "Formic Pro · 85% efficacy" or "Drone brood removal". */
const spanName = ({ source }: TreatmentSpan, t: TFunction): string =>
  typeof source === 'string'
    ? varroaControlMethodLabel(source, t)
    : [source.product, treatmentEfficacyLabel(source, t)]
        .filter(Boolean)
        .join(' · ');

const VarroaTooltip = ({
  active,
  payload,
}: {
  active?: boolean;
  payload?: { payload: VarroaPoint }[];
}) => {
  const { t } = useTranslation('common');
  const { formatDate } = useDateFormat();
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <div className="grid gap-1 rounded-lg border bg-background px-2.5 py-1.5 text-xs shadow-xl">
      <span className="font-medium">{formatDate(new Date(point.t))}</span>
      <span className="tabular-nums">{formatVarroaLoad(point, t)}</span>
      <span className="text-muted-foreground">
        {varroaMethodLabel(point.method, t)} ·{' '}
        {t('varroa.mitesCount', { count: point.mites })}
      </span>
    </div>
  );
};

interface VarroaChartProps {
  hiveId: string | undefined;
  period: ChartPeriod;
}

/**
 * Mite load over time for one hive, with treatments shaded across their
 * duration. Natural drop (mites/day) and bee samples (% infestation) are
 * different units, so they are never mixed on one axis: a toggle picks one.
 */
export const VarroaChart: React.FC<VarroaChartProps> = ({ hiveId, period }) => {
  const { t } = useTranslation(['hive', 'common']);
  const { formatDate } = useDateFormat();
  const settings = useVarroaSettings(hiveId);
  const { points, treatments } = useActionChartData(
    hiveId,
    period,
    isVarroaOrTreatment,
    toSeries,
  );
  // All-time count, to tell "no counts yet" (hide) from "none in this period".
  const countsEver = useActionChartData(
    hiveId,
    'all',
    isVarroaCount,
    countActions,
  );
  const [chosenUnit, setChosenUnit] = useState<VarroaLoadUnit | null>(null);
  const formatTick = useCallback(
    (value: number) => formatDate(new Date(value)),
    [formatDate],
  );

  if (!hiveId || countsEver === 0) return null;

  if (points.length === 0) {
    return (
      <ChartCard
        className="lg:col-span-2"
        title={t('hive:charts.varroa.title')}
        description={t('hive:charts.varroa.description')}
      >
        <p className="text-sm text-muted-foreground">
          {t('hive:charts.varroa.noCountsInPeriod')}
        </p>
      </ChartCard>
    );
  }

  const units = new Set(points.map(p => p.unit));
  // Default to the unit of the latest count; keep the user's pick while it
  // still has data in the selected period.
  const unit =
    chosenUnit && units.has(chosenUnit)
      ? chosenUnit
      : points[points.length - 1].unit;
  const shown = points.filter(p => p.unit === unit);

  const times = [
    ...shown.map(p => p.t),
    ...treatments.flatMap(tr => (tr.end ? [tr.start, tr.end] : [tr.start])),
  ];
  const padding = DOMAIN_PADDING_DAYS * DAY_MS;
  const domain: [number, number] = [
    Math.min(...times) - padding,
    Math.max(...times) + padding,
  ];
  const threshold = varroaThreshold(unit, settings);
  // Headroom above the highest count; the threshold is always in view.
  const headroom = Math.max(...shown.map(p => p.value)) * 1.15;
  const { yMax, yTicks } = evenTicks(
    Math.max(headroom, threshold === null ? 1 : threshold * 1.3),
  );
  // Treatment labels sit inside the plot: right of the mark in the left half,
  // left of it in the right half, so none is clipped at the edge.
  const midpoint = (domain[0] + domain[1]) / 2;
  const treatmentLabel = (tr: TreatmentSpan) => ({
    value: spanName(tr, t),
    position:
      tr.start < midpoint
        ? ('insideTopLeft' as const)
        : ('insideTopRight' as const),
    fill: 'var(--foreground)',
    fontSize: 11,
  });

  const config = {
    value: {
      label:
        unit === 'PERCENT'
          ? t('hive:charts.varroa.percentAxis')
          : t('hive:charts.varroa.perDayAxis'),
      color: 'var(--chart-1)',
    },
  };

  return (
    <ChartCard
      className="lg:col-span-2"
      title={t('hive:charts.varroa.title')}
      description={t('hive:charts.varroa.description')}
    >
      {units.size > 1 && (
        <Tabs
          value={unit}
          onValueChange={value => setChosenUnit(value as VarroaLoadUnit)}
          className="mb-3"
        >
          <TabsList>
            <TabsTrigger value="PERCENT">
              {t('hive:charts.varroa.percentTab')}
            </TabsTrigger>
            <TabsTrigger value="MITES_PER_DAY">
              {t('hive:charts.varroa.perDayTab')}
            </TabsTrigger>
          </TabsList>
        </Tabs>
      )}
      <ChartContainer config={config} data-test="varroa-chart">
        <LineChart data={shown} margin={{ top: 20, right: 12 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="t"
            type="number"
            scale="time"
            domain={domain}
            tickFormatter={formatTick}
            minTickGap={24}
            angle={-45}
            textAnchor="end"
            height={60}
          />
          <YAxis
            domain={[0, yMax]}
            ticks={yTicks}
            tickFormatter={(v: number) =>
              unit === 'PERCENT'
                ? `${roundVarroaLoad(v)}%`
                : `${roundVarroaLoad(v)}`
            }
            label={{ ...Y_AXIS_LABEL, value: config.value.label }}
          />
          {treatments.map(tr =>
            tr.end ? (
              <ReferenceArea
                key={tr.id}
                x1={tr.start}
                x2={tr.end}
                fill="var(--chart-4)"
                fillOpacity={0.15}
                stroke="var(--chart-4)"
                strokeOpacity={0.4}
                ifOverflow="hidden"
                label={treatmentLabel(tr)}
              />
            ) : (
              <ReferenceLine
                key={tr.id}
                x={tr.start}
                stroke="var(--chart-4)"
                strokeWidth={2}
                label={treatmentLabel(tr)}
              />
            ),
          )}
          {threshold !== null && (
            <ReferenceLine
              y={threshold}
              stroke="var(--muted-foreground)"
              strokeDasharray="6 4"
              label={{
                value: t(
                  unit === 'PERCENT'
                    ? 'hive:charts.varroa.threshold'
                    : 'hive:charts.varroa.thresholdPerDay',
                  { threshold },
                ),
                ...THRESHOLD_LABEL,
              }}
            />
          )}
          <ChartTooltip content={<VarroaTooltip />} />
          {/* Straight segments: counts are sparse samples, and a smoothed
              curve would suggest loads that were never measured. */}
          <Line
            type="linear"
            dataKey="value"
            stroke="var(--color-value)"
            strokeWidth={2}
            dot={{ r: 4, fill: 'var(--color-value)' }}
            activeDot={{ r: 6 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ChartContainer>
      {treatments.length > 0 && (
        <p className="mt-2 text-xs text-muted-foreground">
          {t('hive:charts.varroa.treatmentLegend')}
        </p>
      )}
      <p className="sr-only">
        {shown
          .map(p => `${formatDate(new Date(p.t))}: ${formatVarroaLoad(p, t)}`)
          .concat(
            treatments.map(
              tr => `${formatDate(new Date(tr.start))}: ${spanName(tr, t)}`,
            ),
          )
          .join('; ')}
      </p>
    </ChartCard>
  );
};
