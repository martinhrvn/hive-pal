import { useId, useState } from 'react';
import { Crown, ListChecks } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { DatePickerPopover } from '@/components/common/date-picker-popover';
import { Pill } from '@/components/common/pill';
import {
  OptionPills,
  PlanTimeline,
  ToolPage,
  ToolSection,
  datePlan,
  useToolDateFormat,
} from '@/components/tool-page';
import { Label } from '@/components/ui/label';
import {
  SPLIT_PLAN_SOURCES,
  splitPlan,
  type SplitPlanSource,
  type SplitStepId,
} from './split-plan';

const NS = 'tools.splitPlanner';

/** Steps whose instructions depend on where the new queen comes from. */
const SOURCE_SPECIFIC = new Set<SplitStepId>(['split', 'release']);

export function SplitPlannerPage() {
  const { t } = useTranslation(['common', 'hive']);
  const formatDate = useToolDateFormat();
  const dateId = useId();
  const [source, setSource] = useState<SplitPlanSource>('RAISES_OWN');
  const [date, setDate] = useState<Date>();

  const items = datePlan(splitPlan(source), date).map(step => ({
    ...step,
    title: t(`${NS}.steps.${step.id}.title`),
    text: SOURCE_SPECIFIC.has(step.id)
      ? t(`${NS}.steps.${step.id}.text.${source}`)
      : t(`${NS}.steps.${step.id}.text`),
  }));

  return (
    <ToolPage ns={NS} path="/tools/split-planner" kind="reference">
      <ToolSection
        icon={<Crown className="h-5 w-5" />}
        title={t(`${NS}.source.title`)}
        description={t(`${NS}.source.description`)}
      >
        <div className="space-y-4">
          <OptionPills label={t(`${NS}.source.title`)}>
            {SPLIT_PLAN_SOURCES.map(id => (
              <Pill
                key={id}
                active={source === id}
                onClick={() => setSource(id)}
              >
                {t(`hive:split.queenSource.${id}`)}
              </Pill>
            ))}
          </OptionPills>
          <div className="max-w-60 space-y-1.5">
            <Label htmlFor={dateId}>{t('hive:split.dateLabel')}</Label>
            <DatePickerPopover
              id={dateId}
              date={date}
              onDateChange={setDate}
              formatLabel={formatDate}
              placeholder={t('tools.shared.pickDate')}
            />
          </div>
        </div>
      </ToolSection>

      <ToolSection
        icon={<ListChecks className="h-5 w-5" />}
        title={t(`${NS}.planTitle`)}
        description={t(`${NS}.planDescription`)}
      >
        <PlanTimeline items={items} />
      </ToolSection>
    </ToolPage>
  );
}
