import { useMemo } from 'react';
import { Line, LineChart, XAxis, YAxis, CartesianGrid, Legend } from 'recharts';
import { subMonths, startOfYear, parseISO, format } from 'date-fns';
import { useTranslation } from 'react-i18next';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { ChartPeriod } from './index';
import { useHive, useMeasurements } from '@/api/hooks';
import { useUnitFormat } from '@/hooks/use-unit-format';
import { useDateFormat } from '@/hooks/use-date-format';
import { WEIGHT_METRIC, type MeasurementSide } from 'shared-schemas';

function getStartDate(period: ChartPeriod): Date | null {
  const now = new Date();
  switch (period) {
    case '1month':
      return subMonths(now, 1);
    case '3months':
      return subMonths(now, 3);
    case '6months':
      return subMonths(now, 6);
    case 'ytd':
      return startOfYear(now);
    default:
      return null;
  }
}

const PALETTE = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
  'var(--chart-6)',
  'var(--chart-7)',
  'var(--chart-8)',
];

interface WeightChartProps {
  hiveId: string | undefined;
  period: ChartPeriod;
}

export const WeightChart: React.FC<WeightChartProps> = ({ hiveId, period }) => {
  const { t } = useTranslation('inspection');
  // Weight readings include both inspection weights and standalone manual
  // weigh-ins; both are stored as `weight` measurements.
  const { data: measurements } = useMeasurements(hiveId, {
    metric: WEIGHT_METRIC,
  });
  const { data: hive } = useHive(hiveId ?? '', { enabled: !!hiveId });
  const { formatWeight, getWeightUnit } = useUnitFormat();
  const { formatDate } = useDateFormat();
  const unit = getWeightUnit();

  const { rows, series } = useMemo(() => {
    const start = getStartDate(period);
    const boxById = new Map(
      (hive?.boxes ?? [])
        .filter(b => typeof b.id === 'string')
        .map(b => [b.id as string, b] as const),
    );

    const sideLabel = (s: MeasurementSide | null) =>
      s ? t(`form.weights.sides.${s}`) : t('form.weights.wholeWeight');
    const posLabel = (boxId: string | null) => {
      const box = boxId ? boxById.get(boxId) : undefined;
      if (!box) return t('form.weights.wholeHive');
      return t('form.weights.boxLabel', {
        position: box.position + 1,
        type: t(`form.weights.boxType.${box.type}`, box.type),
      });
    };

    // Stable synthetic series keys (series_0, …) keep the chart's CSS vars
    // simple regardless of box UUIDs.
    const seriesByComposite = new Map<
      string,
      { key: string; label: string; color: string }
    >();
    const rowByDate = new Map<string, Record<string, number | string>>();

    (measurements ?? []).forEach(m => {
      const d = parseISO(m.recordedAt);
      if (start && d < start) return;
      const composite = `${m.boxId ?? 'base'}__${m.side ?? 'whole'}`;
      let s = seriesByComposite.get(composite);
      if (!s) {
        const idx = seriesByComposite.size;
        s = {
          key: `series_${idx}`,
          label: `${posLabel(m.boxId)} · ${sideLabel(m.side)}`,
          color: PALETTE[idx % PALETTE.length],
        };
        seriesByComposite.set(composite, s);
      }
      const dateKey = format(d, 'yyyy-MM-dd');
      const row = rowByDate.get(dateKey) ?? { date: formatDate(d) };
      row[s.key] = formatWeight(m.value).value;
      rowByDate.set(dateKey, row);
    });

    const rows = Array.from(rowByDate.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, row]) => row);
    const series = Array.from(seriesByComposite.values());
    return { rows, series };
  }, [measurements, hive, period, t, formatWeight, formatDate]);

  if (!hiveId || rows.length === 0) return null;

  const config = Object.fromEntries(
    series.map(s => [s.key, { label: s.label, color: s.color }]),
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('form.weights.chartTitle')}</CardTitle>
        <CardDescription>
          {t('form.weights.chartDescription', { unit })}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ChartContainer config={config}>
          <LineChart data={rows}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="date" angle={-45} textAnchor="end" height={60} />
            <YAxis />
            <ChartTooltip content={<ChartTooltipContent />} />
            <Legend />
            {series.map(s => (
              <Line
                key={s.key}
                type="monotone"
                dataKey={s.key}
                name={s.label}
                stroke={`var(--color-${s.key})`}
                connectNulls
                dot
              />
            ))}
          </LineChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
};
