import { X, Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import type { AlertResponse } from 'shared-schemas';
import { cn } from '@/lib/utils';
import { useAlertActions } from './use-alert-actions';

interface AlertItemProps {
  alert: AlertResponse;
  showActions?: boolean;
  className?: string;
}

export function AlertItem({
  alert,
  showActions = true,
  className,
}: AlertItemProps) {
  const { isLoading, config, Icon, handleDismiss, handleResolve, timeAgo } =
    useAlertActions(alert);
  const { t } = useTranslation('common');

  return (
    <div
      className={cn(
        'flex items-start gap-2 p-2 rounded-md',
        config.bgColor,
        className,
      )}
    >
      <Icon className={cn('mt-0.5 size-4 shrink-0', config.color)} />

      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium leading-tight text-foreground">
          {alert.message}
        </p>
        <p className="text-xs text-muted-foreground mt-1">{timeAgo}</p>
      </div>

      {showActions && (
        <div className="flex items-center shrink-0 gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t('actions.resolve')}
            title={t('actions.resolve')}
            onClick={handleResolve}
            disabled={isLoading}
            className="size-6 hover:bg-success/15"
          >
            <Check className="size-3 text-success-foreground" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t('actions.dismiss')}
            title={t('actions.dismiss')}
            onClick={handleDismiss}
            disabled={isLoading}
            className="size-6"
          >
            <X className="size-3 text-muted-foreground" />
          </Button>
        </div>
      )}
    </div>
  );
}
