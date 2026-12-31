import { cn } from '@/lib/utils';

const WIDTH = 72;
const HEIGHT = 24;
const PAD = 3;

type SparklineProps = {
  /** Oldest first. Renders nothing with fewer than two values. */
  values: number[];
  className?: string;
};

/** Tiny decorative trend line; the numbers belong in text next to it. */
export function Sparkline({ values, className }: SparklineProps) {
  if (values.length < 2) return null;

  const min = Math.min(...values);
  const range = Math.max(...values) - min || 1;
  const points = values.map((value, i) => ({
    x: PAD + (i / (values.length - 1)) * (WIDTH - 2 * PAD),
    y: HEIGHT - PAD - ((value - min) / range) * (HEIGHT - 2 * PAD),
  }));
  const last = points[points.length - 1];

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className={cn('h-6 w-18 shrink-0 text-honey', className)}
      aria-hidden
    >
      <polyline
        points={points.map(p => `${p.x},${p.y}`).join(' ')}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={last.x} cy={last.y} r={2.5} fill="currentColor" />
    </svg>
  );
}
