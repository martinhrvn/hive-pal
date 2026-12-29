import { useTranslation } from 'react-i18next';
import type { DatedPlanStep } from './day-plan';
import { useToolDateFormat } from './use-tool-date-format';

export interface PlanTimelineItem extends DatedPlanStep {
  readonly title: string;
  readonly text: string;
}

/** A plan as a vertical list: which day, on which date, and what to do. */
export function PlanTimeline({
  items,
}: Readonly<{ items: readonly PlanTimelineItem[] }>) {
  const { t } = useTranslation('common');
  const formatDate = useToolDateFormat();

  const dayLabel = ({ from, to }: PlanTimelineItem) => {
    if (from < 0) return t('tools.shared.daysBefore', { count: -from });
    return to === undefined
      ? t('tools.shared.day', { day: from })
      : t('tools.shared.dayRange', { from, to });
  };

  return (
    <ol className="space-y-6 border-l pl-6">
      {items.map(item => (
        <li key={item.id} className="relative">
          <span
            aria-hidden
            className="absolute top-1.5 -left-6 size-2.5 -translate-x-1/2 rounded-full bg-primary"
          />
          <div className="flex flex-wrap items-baseline gap-x-2 text-sm">
            <span className="font-medium text-muted-foreground">
              {dayLabel(item)}
            </span>
            {item.startsOn && (
              <span className="font-semibold">
                {formatDate(item.startsOn)}
                {item.endsOn && ` – ${formatDate(item.endsOn)}`}
              </span>
            )}
          </div>
          <h3 className="mt-0.5 font-semibold">{item.title}</h3>
          <p className="mt-1 text-sm text-muted-foreground">{item.text}</p>
        </li>
      ))}
    </ol>
  );
}
