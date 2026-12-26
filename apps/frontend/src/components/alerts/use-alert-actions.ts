import { useTranslation } from 'react-i18next';
import { AlertTriangle, AlertCircle, Info } from 'lucide-react';
import { useDismissAlert, useResolveAlert } from '@/api/hooks';
import { formatRelativeTime } from '@/utils/relative-time';
import type { AlertResponse } from 'shared-schemas';

export const severityConfig = {
  LOW: {
    icon: Info,
    color: 'text-info',
    bgColor: 'bg-info-muted',
    borderColor: 'border-info/30',
  },
  MEDIUM: {
    icon: AlertTriangle,
    color: 'text-warning',
    bgColor: 'bg-warning-muted',
    borderColor: 'border-warning/30',
  },
  HIGH: {
    icon: AlertCircle,
    color: 'text-destructive-foreground',
    bgColor: 'bg-destructive/10',
    borderColor: 'border-destructive/30',
  },
};

export function useAlertActions(alert: AlertResponse) {
  const { i18n } = useTranslation();
  const dismissAlert = useDismissAlert();
  const resolveAlert = useResolveAlert();

  const config = severityConfig[alert.severity];

  return {
    isLoading: dismissAlert.isPending || resolveAlert.isPending,
    config,
    Icon: config.icon,
    handleDismiss: () => dismissAlert.mutate(alert.id),
    handleResolve: () => resolveAlert.mutate(alert.id),
    timeAgo: formatRelativeTime(alert.createdAt, i18n.language),
  };
}
