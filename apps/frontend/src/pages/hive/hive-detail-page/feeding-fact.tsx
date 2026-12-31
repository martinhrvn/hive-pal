import { useTranslation } from 'react-i18next';
import { ActionType, type HiveDetailResponse } from 'shared-schemas';
import { useActions } from '@/api/hooks/useActions';
import { Progress } from '@/components/ui/progress';
import { useUnitFormat } from '@/hooks/use-unit-format';
import { cn } from '@/lib/utils';
import {
  calculateFeedingTotals,
  getFeedingSeasonProgress,
} from '@/utils/feeding-calculations';
import { getSeasonDisplayName } from '@/utils/season-format';
import { HiveFact } from './hive-fact';

// `Progress` hardcodes its indicator to `bg-primary`.
const progressBarClass = (percentage: number) =>
  percentage >= 100
    ? '[&_[data-slot="progress-indicator"]]:bg-success'
    : '[&_[data-slot="progress-indicator"]]:bg-honey';

/** Sugar fed this year, and progress towards the feeding season's target. */
export const FeedingFact = ({ hive }: { hive: HiveDetailResponse }) => {
  const { t } = useTranslation(['hive', 'common']);
  const { formatWeight } = useUnitFormat();
  const { data: actions } = useActions({
    hiveId: hive.id,
    type: ActionType.FEEDING,
  });

  // Nothing to report for a hive that was never fed.
  if (!actions || actions.length === 0) return null;

  const totals = calculateFeedingTotals(actions);
  const progress = getFeedingSeasonProgress(
    actions,
    hive.settings,
    hive.apiarySettings,
  );

  return (
    <HiveFact
      data-test="hive-feeding-summary"
      label={t('hive:facts.fedThisYear')}
      value={formatWeight(totals.currentYearSugarKg).label}
      detail={
        progress && (
          <div className="space-y-1.5">
            <p>
              {t('hive:facts.feedingTarget', {
                season: getSeasonDisplayName(progress.season, t),
                amount: formatWeight(progress.sugarKg).label,
                target: formatWeight(progress.targetKg).label,
              })}
            </p>
            <Progress
              value={Math.min(progress.percentage, 100)}
              className={cn('h-1', progressBarClass(progress.percentage))}
            />
          </div>
        )
      }
    />
  );
};
