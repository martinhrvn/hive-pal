import { Skeleton } from '@/components/ui/skeleton';

const ROWS = ['a', 'b', 'c', 'd', 'e'];
const CELLS = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];

/** Loading placeholder shaped like the sheet's hive rows. */
export const SheetRowsSkeleton = () => (
  <div className="rounded-xl border bg-card shadow-sm">
    {ROWS.map(row => (
      <div
        key={row}
        className="flex items-center gap-3 border-b px-3 py-2.5 last:border-b-0"
      >
        <div className="w-40 shrink-0 space-y-1.5">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-3 w-16" />
        </div>
        {CELLS.map(cell => (
          <Skeleton key={cell} className="h-8 w-14 rounded-md" />
        ))}
        <Skeleton className="h-8 flex-1 rounded-md" />
      </div>
    ))}
  </div>
);

/** Loading placeholder for the whole sheet: toolbar, rows, footer. */
export const SheetSkeleton = () => (
  <div className="space-y-4">
    <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-4 shadow-sm">
      <Skeleton className="h-9 w-32" />
      <Skeleton className="h-9 w-40" />
      <Skeleton className="h-9 w-56" />
      <Skeleton className="h-9 w-40" />
    </div>
    <SheetRowsSkeleton />
  </div>
);
