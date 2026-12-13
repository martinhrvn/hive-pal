import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MapPin } from 'lucide-react';
import type { MapApiary } from '@/components/admin/apiary-map/types';
import { Button } from '@/components/ui/button';
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from '@/components/ui/hover-card';
import { Skeleton } from '@/components/ui/skeleton';

const ApiaryMapPreview = lazy(() =>
  import('@/components/admin/apiary-map/apiary-map-preview').then(module => ({
    default: module.ApiaryMapPreview,
  })),
);
const ApiaryMapDialog = lazy(() =>
  import('@/components/admin/apiary-map/apiary-map-dialog').then(module => ({
    default: module.ApiaryMapDialog,
  })),
);

interface ApiaryMapCellProps {
  apiary: MapApiary;
}

/** Map bubble in one apiary breakdown row; hover previews, click enlarges. */
export function ApiaryMapCell({ apiary }: Readonly<ApiaryMapCellProps>) {
  const { t } = useTranslation('admin');
  const [hoverOpen, setHoverOpen] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);

  if (apiary.latitude == null || apiary.longitude == null) {
    return <span className="text-muted-foreground">{t('status.dash')}</span>;
  }

  const openDialog = () => {
    setHoverOpen(false);
    setDialogOpen(true);
  };

  return (
    <>
      <HoverCard
        open={hoverOpen}
        onOpenChange={setHoverOpen}
        openDelay={150}
        closeDelay={100}
      >
        <HoverCardTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="size-8"
            onClick={openDialog}
            aria-label={t('mapPreview.openNamed', { name: apiary.name })}
          >
            <MapPin className="size-4" aria-hidden />
          </Button>
        </HoverCardTrigger>
        <HoverCardContent align="start" className="w-80 space-y-2 p-2">
          <p className="truncate px-1 text-sm font-medium">{apiary.name}</p>
          <Suspense fallback={<Skeleton className="h-40 w-full rounded-md" />}>
            <ApiaryMapPreview points={[apiary]} heightClassName="h-40" />
          </Suspense>
          <Button
            variant="ghost"
            size="sm"
            className="w-full"
            onClick={openDialog}
          >
            {t('mapPreview.open')}
          </Button>
        </HoverCardContent>
      </HoverCard>

      {dialogOpen && (
        <Suspense fallback={null}>
          <ApiaryMapDialog
            open={dialogOpen}
            onOpenChange={setDialogOpen}
            apiaries={[apiary]}
            title={t('mapPreview.apiaryDialogTitle', { name: apiary.name })}
          />
        </Suspense>
      )}
    </>
  );
}
