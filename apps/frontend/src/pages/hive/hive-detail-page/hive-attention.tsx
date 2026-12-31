import { AlertTriangle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { HiveDetailResponse } from 'shared-schemas';
import { AlertItem } from '@/components/alerts';
import { warningLabelKey } from '@/utils/warning-labels';

/** What needs attention on this hive: active alerts and inspection warnings. */
export const HiveAttention = ({ hive }: { hive: HiveDetailResponse }) => {
  const { t } = useTranslation('hive');
  const alerts = hive.alerts ?? [];
  const warnings = hive.hiveScore?.warnings ?? [];

  return (
    <>
      {alerts.length > 0 && (
        <section aria-label={t('fields.activeAlerts')} className="space-y-2">
          {alerts.map(alert => (
            <AlertItem key={alert.id} alert={alert} className="px-4" />
          ))}
        </section>
      )}

      {warnings.length > 0 && (
        <div className="flex items-start gap-2 rounded-md bg-warning-muted px-4 py-2 text-sm text-warning-foreground">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <p>
            <span className="font-medium">
              {t('detail.inspectionWarnings')}:
            </span>{' '}
            {warnings
              .map(warning =>
                t(warningLabelKey(warning), { defaultValue: warning }),
              )
              .join(' · ')}
          </p>
        </div>
      )}
    </>
  );
};
