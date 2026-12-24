import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';

/** Shown in place of the hive list when it could not be loaded. */
export const HiveListError = ({
  onRetry,
}: {
  readonly onRetry: () => void;
}) => {
  const { t } = useTranslation(['harvest', 'common']);
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
      <p className="text-destructive-foreground">
        {t('harvest:wizard.hivesFailed')}
      </p>
      <Button type="button" variant="outline" size="sm" onClick={onRetry}>
        {t('common:actions.tryAgain')}
      </Button>
    </div>
  );
};
