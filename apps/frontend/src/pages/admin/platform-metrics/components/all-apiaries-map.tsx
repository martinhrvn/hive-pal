import React from 'react';
import { TileLayer, Marker, MapContainer, Popup, Tooltip } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { useTranslation } from 'react-i18next';
import L, { Icon } from 'leaflet';
import { useAdminApiariesMap } from '@/api/hooks/useAdminApiaries';
import { ApiaryMapPopup } from '@/components/admin/apiary-map/apiary-map-popup';
import type { ApiaryMapPoint } from 'shared-schemas';

// Fix for default marker icon issue with bundlers
const defaultIcon = new Icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  iconRetinaUrl:
    'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

L.Marker.prototype.options.icon = defaultIcon;

// Calculate bounds from apiaries to fit all markers. A single marker gets a
// fixed zoom instead: a zero-area box would be the world at maximum zoom.
const getBounds = (
  apiaries: ApiaryMapPoint[],
): L.LatLngBoundsExpression | undefined => {
  if (apiaries.length < 2) return undefined;

  const lats = apiaries.map(a => a.latitude);
  const lngs = apiaries.map(a => a.longitude);

  return [
    [Math.min(...lats), Math.min(...lngs)],
    [Math.max(...lats), Math.max(...lngs)],
  ];
};

// Default center (Europe) for the empty state; a single marker gets its own
// position and a closer zoom.
const SINGLE_MARKER_ZOOM = 13;

export const AllApiariesMap: React.FC = () => {
  const { t } = useTranslation('admin');
  const { data: apiaries, isLoading, error } = useAdminApiariesMap();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-[400px] text-muted-foreground">
        {t('platformMetrics.map.loading')}
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-[400px] text-destructive">
        {t('platformMetrics.map.failed')}
      </div>
    );
  }

  if (!apiaries || apiaries.length === 0) {
    return (
      <div className="flex items-center justify-center h-[400px] text-muted-foreground">
        {t('platformMetrics.map.empty')}
      </div>
    );
  }

  const bounds = getBounds(apiaries);
  const single = apiaries.length === 1;
  const center: L.LatLngExpression | undefined = single
    ? [apiaries[0].latitude, apiaries[0].longitude]
    : undefined;

  return (
    <div className="h-[400px] w-full border rounded-md overflow-hidden">
      <MapContainer
        className="w-full h-full"
        center={center}
        zoom={single ? SINGLE_MARKER_ZOOM : undefined}
        bounds={bounds}
        boundsOptions={{ padding: [50, 50] }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {apiaries.map(apiary => (
          <Marker
            key={apiary.id}
            position={[apiary.latitude, apiary.longitude]}
            icon={defaultIcon}
          >
            <Tooltip direction="top" offset={[0, -30]}>
              {apiary.name}
              {apiary.ownerName ? ` · ${apiary.ownerName}` : ''}
            </Tooltip>
            <Popup>
              <ApiaryMapPopup apiary={apiary} showOwner />
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
};
