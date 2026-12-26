import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

/** Row-shaped placeholder for the invite and member lists. */
export const SharingListSkeleton = () => (
  <div className="space-y-2" aria-busy="true">
    <Skeleton className="h-14 w-full rounded-md" />
    <Skeleton className="h-14 w-full rounded-md" />
  </div>
);

/** Shown in place of a list that could not be loaded. */
export const SharingListError = ({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) => {
  const { t } = useTranslation('common');
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground"
    >
      {message}
      <Button variant="outline" size="sm" onClick={onRetry}>
        {t('actions.tryAgain')}
      </Button>
    </div>
  );
};
