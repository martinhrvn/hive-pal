import { useTranslation } from 'react-i18next';
import { AlertTriangle, AlertCircle, Info } from 'lucide-react';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { AlertItem } from './alert-item';
import type { AlertResponse, AlertSeverity } from 'shared-schemas';
import { cn } from '@/lib/utils';

interface AlertsPopoverProps {
  alerts: AlertResponse[];
  className?: string;
}

const severityConfig = {
  LOW: { icon: Info, color: 'text-info' },
  MEDIUM: { icon: AlertTriangle, color: 'text-warning' },
  HIGH: { icon: AlertCircle, color: 'text-destructive' },
};

export function AlertsPopover({ alerts, className }: AlertsPopoverProps) {
  const { t } = useTranslation('common');
  if (!alerts || alerts.length === 0) {
    return null;
  }

  // Get the highest priority alert for display
  const severityOrder: AlertSeverity[] = ['HIGH', 'MEDIUM', 'LOW'];
  const highestSeverity = severityOrder.find(severity =>
    alerts.some(alert => alert.severity === severity),
  );

  if (!highestSeverity) {
    return null;
  }

  const config = severityConfig[highestSeverity];
  const Icon = config.icon;
  const alertCount = alerts.length;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            'flex items-center gap-2 text-sm rounded px-2 py-1 -mx-2 transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            className,
          )}
        >
          <Icon className={cn('size-4', config.color)} />
          <span className="text-muted-foreground">
            {t('common:alerts.count', { count: alertCount })}
          </span>
        </button>
      </PopoverTrigger>

      <PopoverContent className="w-80 p-0" align="start">
        <div className="p-3">
          <div className="flex items-center gap-2 mb-3">
            <Icon className={cn('size-4', config.color)} />
            <h4 className="font-medium text-sm">
              {t('common:alerts.activeCount', { count: alertCount })}
            </h4>
          </div>

          <div className="space-y-1 max-h-80 overflow-y-auto">
            {alerts.map(alert => (
              <AlertItem key={alert.id} alert={alert} showActions={false} />
            ))}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
