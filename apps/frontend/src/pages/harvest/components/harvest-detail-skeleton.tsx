import { Skeleton } from '@/components/ui/skeleton';

export const HarvestDetailSkeleton = () => (
  <div className="space-y-6 p-6" aria-hidden>
    <div className="flex items-center gap-3">
      <Skeleton className="size-9" />
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-6 w-20 rounded-full" />
    </div>
    <Skeleton className="h-64 rounded-xl" />
    <Skeleton className="h-40 rounded-xl" />
    <Skeleton className="h-48 rounded-xl" />
  </div>
);
