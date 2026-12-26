import { lazy, Suspense } from 'react';
import { Skeleton } from '@/components/ui/skeleton';

// Lazy load the map component (heavy ~200KB)
const MapPicker = lazy(() => import('@/components/common/map-picker'));

/** Read-only map card with the apiary's pin. */
export const ApiaryMap = ({
  latitude,
  longitude,
}: {
  latitude: number;
  longitude: number;
}) => (
  <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
    <MapPicker initialLocation={{ lat: latitude, lng: longitude }} readOnly />
  </Suspense>
);
