import type { TFunction } from 'i18next';
import { AlertOctagon, AlertTriangle, Eye, Info } from 'lucide-react';
import type {
  HiveScaleInsightAlert,
  HiveScaleInsightSeverity,
} from '@/api/hooks/useHiveScale';

/**
 * Visual config per severity. Mirrors the four levels emitted by the
 * HiveScale backend's `insights.py` (see server/insights.py for sources).
 */
export const severityConfig: Record<
  HiveScaleInsightSeverity,
  {
    labelKey: string;
    icon: typeof Info;
    badgeClass: string;
    rowClass: string;
    iconClass: string;
    rank: number;
  }
> = {
  critical: {
    labelKey: 'insights.severity.critical',
    icon: AlertOctagon,
    badgeClass:
      'bg-red-100 text-red-900 border-red-200 dark:bg-red-900/40 dark:text-red-100 dark:border-red-800',
    rowClass:
      'border-red-200 bg-red-50/60 dark:bg-red-950/30 dark:border-red-900',
    iconClass: 'text-red-600 dark:text-red-400',
    rank: 4,
  },
  warning: {
    labelKey: 'insights.severity.warning',
    icon: AlertTriangle,
    badgeClass:
      'bg-amber-100 text-amber-900 border-amber-200 dark:bg-amber-900/40 dark:text-amber-100 dark:border-amber-800',
    rowClass:
      'border-amber-200 bg-amber-50/60 dark:bg-amber-950/30 dark:border-amber-900',
    iconClass: 'text-amber-600 dark:text-amber-400',
    rank: 3,
  },
  watch: {
    labelKey: 'insights.severity.watch',
    icon: Eye,
    badgeClass:
      'bg-yellow-100 text-yellow-900 border-yellow-200 dark:bg-yellow-900/40 dark:text-yellow-100 dark:border-yellow-800',
    rowClass:
      'border-yellow-200 bg-yellow-50/60 dark:bg-yellow-950/30 dark:border-yellow-900',
    iconClass: 'text-yellow-600 dark:text-yellow-500',
    rank: 2,
  },
  info: {
    labelKey: 'insights.severity.info',
    icon: Info,
    badgeClass:
      'bg-blue-100 text-blue-900 border-blue-200 dark:bg-blue-900/40 dark:text-blue-100 dark:border-blue-800',
    rowClass:
      'border-blue-200 bg-blue-50/60 dark:bg-blue-950/30 dark:border-blue-900',
    iconClass: 'text-blue-600 dark:text-blue-400',
    rank: 1,
  },
};

function severityRank(severity: HiveScaleInsightSeverity): number {
  return severityConfig[severity]?.rank ?? 0;
}

export function channelLabel(
  channel: number,
  scale1Name: string,
  scale2Name: string,
  t: TFunction,
): string {
  if (channel === 1) return scale1Name;
  if (channel === 2) return scale2Name;
  return t('insights.hiveChannel', { channel });
}

/**
 * Sort alerts by severity (highest first), then by most recent window end.
 */
export function sortAlerts(
  alerts: HiveScaleInsightAlert[] | undefined,
): HiveScaleInsightAlert[] {
  if (!alerts) return [];
  return [...alerts].sort((a, b) => {
    const sev = severityRank(b.severity) - severityRank(a.severity);
    if (sev !== 0) return sev;
    const ta = a.window_end ? new Date(a.window_end).getTime() : 0;
    const tb = b.window_end ? new Date(b.window_end).getTime() : 0;
    return tb - ta;
  });
}
