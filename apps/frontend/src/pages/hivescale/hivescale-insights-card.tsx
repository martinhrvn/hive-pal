import { useTranslation } from 'react-i18next';
import { ExternalLink, Info } from 'lucide-react';
import { formatDistanceToNowStrict } from 'date-fns';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import {
  HiveScaleInsightAlert,
  HiveScaleInsightSeverity,
} from '@/api/hooks/useHiveScale';
import { channelLabel, severityConfig } from './hivescale-insights';

/**
 * Public link to the long-form description of every detector. Lives in the
 * HiveScale backend repo because the algorithms (and their thresholds) live
 * there too.
 */
const INSIGHTS_DOCS_URL =
  'https://github.com/MacNite/HiveScale/tree/main/docs/insights.md';

/**
 * Short, human-readable summary of every detector currently implemented in
 * `server/insights.py`. The list of titles/details is provided by the
 * translation file (`insights.detectors`); keep that in sync with
 * `docs/insights.md` and with the detectors in `compute_insights()`.
 */
interface DetectorSummary {
  title: string;
  detail: string;
}

/**
 * Info tooltip listing every active detector plus a link to the full docs.
 * Extracted so it can be reused outside the standalone insights card.
 */
export function InsightsInfoTooltip() {
  const { t } = useTranslation('hivescale');
  const rawDetectors = t('insights.detectors', { returnObjects: true });
  const detectors: DetectorSummary[] = Array.isArray(rawDetectors)
    ? (rawDetectors as DetectorSummary[])
    : [];
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-7 w-7 shrink-0"
          aria-label={t('insights.tooltip.ariaLabel')}
        >
          <Info className="h-4 w-4" />
        </Button>
      </TooltipTrigger>
      <TooltipContent
        side="bottom"
        align="start"
        className="max-w-md space-y-2 text-left"
      >
        <p className="font-medium">{t('insights.tooltip.title')}</p>
        <p className="text-xs text-muted-foreground">
          {t('insights.tooltip.description')}
        </p>
        <ul className="space-y-1.5 text-xs">
          {detectors.map(d => (
            <li key={d.title}>
              <span className="font-medium">{d.title}:</span>{' '}
              <span className="text-muted-foreground">{d.detail}</span>
            </li>
          ))}
        </ul>
        <a
          href={INSIGHTS_DOCS_URL}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 pt-1 text-xs font-medium text-blue-400 hover:text-blue-300 hover:underline"
        >
          {t('insights.tooltip.fullDocs')}
          <ExternalLink className="h-3 w-3" />
        </a>
      </TooltipContent>
    </Tooltip>
  );
}

/**
 * Renders a list of insight alerts using the shared severity styling.
 * `showHive` controls whether the per-row hive label is shown (useful when
 * the list is already scoped to a single hive).
 */
export function HiveScaleAlertList({
  alerts,
  scale1Name,
  scale2Name,
  showHive = true,
}: Readonly<{
  alerts: HiveScaleInsightAlert[];
  scale1Name: string;
  scale2Name: string;
  showHive?: boolean;
}>) {
  const { t } = useTranslation('hivescale');
  return (
    <ul className="space-y-2">
      {alerts.map(alert => {
        const cfg = severityConfig[alert.severity];
        const Icon = cfg.icon;
        const windowEnd = alert.window_end ? new Date(alert.window_end) : null;
        const hiveName = channelLabel(alert.channel, scale1Name, scale2Name, t);

        return (
          <li
            key={alert.id}
            className={cn(
              'rounded-md border p-3 transition-colors',
              cfg.rowClass,
            )}
          >
            <div className="flex items-start gap-3">
              <Icon
                className={cn('mt-0.5 h-5 w-5 shrink-0', cfg.iconClass)}
                aria-hidden
              />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <p className="font-medium leading-tight">{alert.title}</p>
                  <div className="flex items-center gap-2">
                    <Badge
                      variant="outline"
                      className={cn('text-xs', cfg.badgeClass)}
                    >
                      {t(cfg.labelKey)}
                    </Badge>
                    {showHive && (
                      <span className="text-xs text-muted-foreground">
                        {hiveName}
                      </span>
                    )}
                  </div>
                </div>
                <p className="text-sm text-muted-foreground">
                  {alert.description}
                </p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  <span>
                    {t('insights.confidence', {
                      value: Math.round((alert.confidence ?? 0) * 100),
                    })}
                  </span>
                  {windowEnd && (
                    <span>
                      {formatDistanceToNowStrict(windowEnd, {
                        addSuffix: true,
                      })}
                    </span>
                  )}
                  {alert.source && (
                    <span className="truncate">
                      {t('insights.source', { source: alert.source })}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Compact severity pill suitable for placing inside a card header such as
 * the per-hive `LatestValuePanel`. Pass the highest severity for the channel
 * and an optional count; renders nothing when severity is null.
 */
export function HiveScaleSeverityPill({
  severity,
  count,
  className,
}: Readonly<{
  severity: HiveScaleInsightSeverity | null | undefined;
  count?: number;
  className?: string;
}>) {
  const { t } = useTranslation('hivescale');
  if (!severity) return null;
  const cfg = severityConfig[severity];
  if (!cfg) return null;
  const Icon = cfg.icon;
  return (
    <Badge
      variant="outline"
      className={cn(
        'gap-1 px-1.5 py-0 text-[10px] font-medium',
        cfg.badgeClass,
        className,
      )}
    >
      <Icon className={cn('h-3 w-3', cfg.iconClass)} aria-hidden />
      <span>{t(cfg.labelKey)}</span>
      {count && count > 1 ? <span>· {count}</span> : null}
    </Badge>
  );
}
