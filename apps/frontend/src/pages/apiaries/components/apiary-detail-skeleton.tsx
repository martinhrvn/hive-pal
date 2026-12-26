import {
  MainContent,
  PageAside,
  PageGrid,
} from '@/components/layout/page-grid-layout';
import { Skeleton } from '@/components/ui/skeleton';

/** Layout-shaped placeholder for the apiary page. */
export const ApiaryDetailSkeleton = () => (
  <PageGrid>
    <MainContent>
      <div className="space-y-6" aria-busy="true">
        <div className="space-y-2">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-4 w-40" />
        </div>
        <Skeleton className="h-9 w-full max-w-md" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Skeleton className="h-72 w-full rounded-xl" />
          <Skeleton className="h-72 w-full rounded-xl" />
        </div>
      </div>
    </MainContent>
    <PageAside>
      <Skeleton className="h-64 w-full rounded-xl" />
    </PageAside>
  </PageGrid>
);
