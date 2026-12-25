import { Skeleton } from '@/components/ui/skeleton';

/** Three rows in the shape of the hive list. */
export const HiveListSkeleton = () => (
  <div className="space-y-3" aria-hidden>
    {[0, 1, 2].map(row => (
      <div key={row} className="flex items-center gap-4 py-2">
        <Skeleton className="size-4" />
        <Skeleton className="h-4 w-40" />
      </div>
    ))}
  </div>
);
