import { useTranslation } from 'react-i18next';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { ApiaryMapPreview } from './apiary-map-preview';
import type { MapApiary } from './types';

const MAP_HEIGHT = 'h-[60vh] min-h-[320px]';

interface ApiaryMapDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  apiaries: MapApiary[];
  title?: string;
  showOwner?: boolean;
  isLoading?: boolean;
  errorMessage?: string;
}

interface MapDialogBodyProps {
  apiaries: MapApiary[];
  showOwner: boolean;
  isLoading: boolean;
  errorMessage?: string;
}

function MapDialogBody({
  apiaries,
  showOwner,
  isLoading,
  errorMessage,
}: Readonly<MapDialogBodyProps>) {
  if (isLoading) {
    return <Skeleton className={`${MAP_HEIGHT} w-full rounded-md`} />;
  }

  if (errorMessage) {
    return (
      <div
        className={`flex ${MAP_HEIGHT} items-center justify-center rounded-md border bg-muted/40 p-4 text-center text-sm text-muted-foreground`}
      >
        {errorMessage}
      </div>
    );
  }

  return (
    <ApiaryMapPreview
      points={apiaries}
      interactive
      showOwner={showOwner}
      heightClassName={MAP_HEIGHT}
    />
  );
}

/** The enlarged, interactive version of a map preview. */
export function ApiaryMapDialog({
  open,
  onOpenChange,
  apiaries,
  title,
  showOwner = false,
  isLoading = false,
  errorMessage,
}: Readonly<ApiaryMapDialogProps>) {
  const { t } = useTranslation('admin');
  // There is no count to show until the apiaries have loaded.
  const loaded = !isLoading && !errorMessage;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{title ?? t('mapPreview.dialogTitle')}</DialogTitle>
          <DialogDescription className={loaded ? undefined : 'sr-only'}>
            {loaded
              ? t('mapPreview.dialogDescription', { count: apiaries.length })
              : t('mapPreview.title')}
          </DialogDescription>
        </DialogHeader>
        <MapDialogBody
          apiaries={apiaries}
          showOwner={showOwner}
          isLoading={isLoading}
          errorMessage={errorMessage}
        />
      </DialogContent>
    </Dialog>
  );
}
