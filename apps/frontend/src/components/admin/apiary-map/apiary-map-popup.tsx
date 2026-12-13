import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Hexagon, MapPin } from 'lucide-react';
import { CountryLabel } from '@/components/common/country-label';
import type { MapApiary } from './types';

interface ApiaryMapPopupProps {
  apiary: MapApiary;
  showOwner?: boolean;
}

/**
 * The contents of a map marker popup. Shared by the platform-wide map and the
 * admin map previews so they always show the same details.
 */
export function ApiaryMapPopup({
  apiary,
  showOwner = false,
}: Readonly<ApiaryMapPopupProps>) {
  const { t } = useTranslation('admin');
  const ownerLabel = apiary.ownerName || apiary.ownerEmail || null;
  const ownerLink =
    ownerLabel && apiary.userId ? `/admin/users/${apiary.userId}` : undefined;

  return (
    <div className="min-w-[190px] space-y-1.5 text-sm">
      <div>
        <p className="font-semibold">{apiary.name}</p>
        {apiary.country && (
          <p className="text-xs text-muted-foreground">
            <CountryLabel code={apiary.country} />
          </p>
        )}
        {apiary.location && (
          <p className="flex items-start gap-1 text-xs text-muted-foreground">
            <MapPin className="mt-0.5 size-3 shrink-0" aria-hidden />
            <span>{apiary.location}</span>
          </p>
        )}
      </div>

      <div className="space-y-0.5 text-xs text-muted-foreground">
        {apiary.hiveCount != null && (
          <p className="flex items-center gap-1">
            <Hexagon className="size-3" aria-hidden />
            {t('platformMetrics.map.hiveCount', { count: apiary.hiveCount })}
          </p>
        )}
        {apiary.latitude != null && apiary.longitude != null && (
          <p className="font-mono text-[11px]">
            {apiary.latitude.toFixed(4)}, {apiary.longitude.toFixed(4)}
          </p>
        )}
      </div>

      {showOwner && ownerLabel && (
        <div className="border-t pt-1.5">
          <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
            {t('mapPreview.owner')}
          </p>
          {ownerLink ? (
            <Link
              to={ownerLink}
              className="block font-medium text-primary hover:underline"
            >
              {ownerLabel}
            </Link>
          ) : (
            <p className="font-medium">{ownerLabel}</p>
          )}
          {apiary.ownerName && apiary.ownerEmail && (
            <p className="break-all text-[11px] text-muted-foreground">
              {apiary.ownerEmail}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
