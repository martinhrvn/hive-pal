import type { ReactNode } from 'react';

/** Label and value pairs. */
export const LotDetails = ({
  items,
}: {
  readonly items: { label: string; value: ReactNode }[];
}) => (
  <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
    {items.map(({ label, value }) => (
      <div key={label} className="min-w-0">
        <dt className="text-sm font-medium text-muted-foreground">{label}</dt>
        <dd className="font-medium break-words">{value}</dd>
      </div>
    ))}
  </dl>
);
