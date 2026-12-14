import { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  CircleMarker,
  MapContainer,
  Popup,
  TileLayer,
  Tooltip,
  useMap,
} from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { cn } from '@/lib/utils';
import { ApiaryMapPopup } from './apiary-map-popup';
import type { MapApiary } from './types';

export interface ApiaryMapPreviewProps {
  points: MapApiary[];
  className?: string;
  /** Height of the map box, e.g. `h-40` or `h-[60vh]`. */
  heightClassName?: string;
  /** Pan/zoom and popups. The small hover previews leave this off. */
  interactive?: boolean;
  showOwner?: boolean;
  emptyMessage?: string;
  ariaLabel?: string;
}

interface LocatedApiary extends MapApiary {
  latitude: number;
  longitude: number;
}

const hasCoordinates = (apiary: MapApiary): apiary is LocatedApiary =>
  typeof apiary.latitude === 'number' &&
  typeof apiary.longitude === 'number' &&
  Number.isFinite(apiary.latitude) &&
  Number.isFinite(apiary.longitude);

/** Leaflet measures its container on mount; follow later layout changes. */
function ResizeMap() {
  const map = useMap();
  useEffect(() => {
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);
  return null;
}

const centerOf = (points: LocatedApiary[]): [number, number] => {
  if (points.length === 1) {
    return [points[0].latitude, points[0].longitude];
  }
  return [
    points.reduce((sum, point) => sum + point.latitude, 0) / points.length,
    points.reduce((sum, point) => sum + point.longitude, 0) / points.length,
  ];
};

export function ApiaryMapPreview({
  points,
  className,
  heightClassName = 'h-40',
  interactive = false,
  showOwner = false,
  emptyMessage,
  ariaLabel,
}: Readonly<ApiaryMapPreviewProps>) {
  const { t } = useTranslation('admin');
  const located = useMemo(() => points.filter(hasCoordinates), [points]);

  if (located.length === 0) {
    return (
      <div
        className={cn(
          'flex items-center justify-center rounded-md border bg-muted/40 p-4 text-center text-sm text-muted-foreground',
          heightClassName,
          className,
        )}
      >
        {emptyMessage ?? t('mapPreview.empty')}
      </div>
    );
  }

  const single = located.length === 1;
  const bounds: [[number, number], [number, number]] | undefined = single
    ? undefined
    : [
        [
          Math.min(...located.map(point => point.latitude)),
          Math.min(...located.map(point => point.longitude)),
        ],
        [
          Math.max(...located.map(point => point.latitude)),
          Math.max(...located.map(point => point.longitude)),
        ],
      ];

  // The interactive map is a landmark; the static preview is one picture.
  const Wrapper = interactive ? 'section' : 'div';

  return (
    <Wrapper
      className={cn(
        'overflow-hidden rounded-md border',
        heightClassName,
        className,
      )}
      role={interactive ? undefined : 'img'}
      aria-label={ariaLabel ?? t('mapPreview.title')}
    >
      <MapContainer
        className="h-full w-full"
        center={single ? centerOf(located) : undefined}
        zoom={single ? 13 : undefined}
        bounds={bounds}
        boundsOptions={{ padding: [30, 30] }}
        dragging={interactive}
        scrollWheelZoom={interactive}
        doubleClickZoom={interactive}
        boxZoom={interactive}
        keyboard={interactive}
        touchZoom={interactive}
        zoomControl={interactive}
      >
        <ResizeMap />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {located.map(apiary => (
          <CircleMarker
            key={apiary.id}
            center={[apiary.latitude, apiary.longitude]}
            radius={7}
            pathOptions={{
              color: '#ffffff',
              weight: 2,
              fillColor: '#d97706',
              fillOpacity: 1,
            }}
          >
            {interactive ? (
              <Popup>
                <ApiaryMapPopup apiary={apiary} showOwner={showOwner} />
              </Popup>
            ) : (
              <Tooltip direction="top" offset={[0, -6]}>
                {apiary.name}
              </Tooltip>
            )}
          </CircleMarker>
        ))}
      </MapContainer>
    </Wrapper>
  );
}
