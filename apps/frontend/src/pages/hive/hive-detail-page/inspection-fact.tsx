import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { HiveDetailResponse, InspectionResponse } from 'shared-schemas';
import { useInspections } from '@/api/hooks/useInspections';
import { Skeleton } from '@/components/ui/skeleton';
import { useDateFormat } from '@/hooks/use-date-format';
import { daysAgo, formatRelativeDays } from '@/utils/relative-time';
import { HiveFact } from './hive-fact';
import { completedInspections, nextInspection } from '@/lib/inspection-order';

const NextInspection = ({
  inspection,
}: {
  inspection?: InspectionResponse;
}) => {
  const { t } = useTranslation('hive');
  const { formatDate } = useDateFormat();
  if (!inspection) return <>{t('facts.noneScheduled')}</>;

  const overdue = daysAgo(inspection.date) > 0;
  const date = formatDate(inspection.date);
  return (
    <Link
      to={`/inspections/${inspection.id}`}
      className={
        overdue
          ? 'font-medium text-warning-foreground hover:underline'
          : 'hover:underline'
      }
    >
      {overdue
        ? t('facts.overdueSince', { date })
        : t('facts.nextInspection', { date })}
    </Link>
  );
};

/** When the hive was last looked at, and when it is due again. */
export const InspectionFact = ({ hive }: { hive: HiveDetailResponse }) => {
  const { t, i18n } = useTranslation('hive');
  const { data: inspections, isPending } = useInspections({
    hiveId: hive.id,
  });

  if (isPending) {
    return (
      <HiveFact
        label={t('facts.lastInspection')}
        value={<Skeleton className="h-5 w-24" />}
      />
    );
  }

  // The list only covers the selected apiary; the hive knows its own last date.
  const last = completedInspections(inspections ?? []).at(-1);
  const lastDate = last?.date ?? hive.lastInspectionDate;
  const lastLabel = lastDate
    ? formatRelativeDays(lastDate, i18n.language)
    : '—';
  const isListed = !!last || !hive.lastInspectionDate;
  return (
    <HiveFact
      label={t('facts.lastInspection')}
      value={
        last ? (
          <Link to={`/inspections/${last.id}`} className="hover:underline">
            {lastLabel}
          </Link>
        ) : (
          lastLabel
        )
      }
      detail={
        isListed && (
          <NextInspection inspection={nextInspection(inspections ?? [])} />
        )
      }
    />
  );
};
