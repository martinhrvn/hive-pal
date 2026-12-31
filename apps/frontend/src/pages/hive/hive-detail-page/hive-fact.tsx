import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * Hairline-divided row of facts: two per row, one row when there is room.
 * The first fact is the `wide` one, so an even-numbered last one is alone.
 */
export const HiveFactGrid = ({ children }: { children: ReactNode }) => (
  <div
    className={cn(
      'grid grid-cols-2 gap-px border-t bg-border',
      '[&>:last-child:nth-child(even)]:col-span-2',
      '@2xl/editorial:auto-cols-fr @2xl/editorial:grid-flow-col @2xl/editorial:grid-cols-none',
      '@2xl/editorial:[&>:last-child:nth-child(even)]:col-span-1',
    )}
  >
    {children}
  </div>
);

type HiveFactProps = {
  label: ReactNode;
  value: ReactNode;
  /** One short line under the value. */
  detail?: ReactNode;
  /** Right of the value, e.g. a trend line or a menu. */
  aside?: ReactNode;
  /** Takes two columns. */
  wide?: boolean;
  'data-test'?: string;
};

export const HiveFact = ({
  label,
  value,
  detail,
  aside,
  wide,
  'data-test': dataTest,
}: HiveFactProps) => (
  <div
    className={cn(
      'flex min-w-0 items-start justify-between gap-2 bg-card px-4 py-3 @lg/editorial:px-6',
      wide && 'col-span-2',
    )}
    data-test={dataTest}
  >
    <div className="min-w-0 flex-1 space-y-1">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-lg leading-tight font-semibold">{value}</div>
      {detail && <div className="text-xs text-muted-foreground">{detail}</div>}
    </div>
    {aside}
  </div>
);
