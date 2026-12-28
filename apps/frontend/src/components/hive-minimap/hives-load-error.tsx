import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export const HivesLoadError = ({
  onRetry,
  className,
}: {
  onRetry: () => void;
  className?: string;
}) => {
  const { t } = useTranslation(['onboarding', 'common']);
  return (
    <Card
      role="alert"
      className={cn(
        'flex-row flex-wrap items-center justify-between gap-2 p-4 text-sm text-muted-foreground',
        className,
      )}
    >
      {t('onboarding:empty.loadError.hives')}
      <Button type="button" variant="outline" size="sm" onClick={onRetry}>
        {t('common:actions.tryAgain')}
      </Button>
    </Card>
  );
};
