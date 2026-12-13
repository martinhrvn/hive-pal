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

interface ApiaryMapDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  apiaries: MapApiary[];
  title?: string;
  showOwner?: boolean;
  isLoading?: boolean;
  errorMessage?: string;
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
}: ApiaryMapDialogProps) {
  const { t } = useTranslation('admin');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{title ?? t('mapPreview.dialogTitle')}</DialogTitle>
          <DialogDescription>
            {t('mapPreview.dialogDescription', { count: apiaries.length })}
          </DialogDescription>
        </DialogHeader>
        {isLoading ? (
          <Skeleton className="h-[60vh] min-h-[320px] w-full rounded-md" />
        ) : errorMessage ? (
          <div className="flex h-[60vh] min-h-[320px] items-center justify-center rounded-md border bg-muted/40 p-4 text-center text-sm text-muted-foreground">
            {errorMessage}
          </div>
        ) : (
          <ApiaryMapPreview
            points={apiaries}
            interactive
            showOwner={showOwner}
            heightClassName="h-[60vh] min-h-[320px]"
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
