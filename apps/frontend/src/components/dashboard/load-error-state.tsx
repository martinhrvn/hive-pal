import { CloudOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { EmptyState } from './empty-state';

/** Shown when a request failed, so whether there is any data is unknown. */
export function LoadErrorState({
  title,
  onRetry,
}: Readonly<{
  title: string;
  onRetry: () => void;
}>) {
  const { t } = useTranslation(['onboarding', 'common']);
  return (
    <div role="alert">
      <EmptyState
        icon={<CloudOff />}
        title={title}
        description={t('onboarding:empty.loadError.description')}
      >
        <Button onClick={onRetry}>{t('common:actions.tryAgain')}</Button>
      </EmptyState>
    </div>
  );
}
