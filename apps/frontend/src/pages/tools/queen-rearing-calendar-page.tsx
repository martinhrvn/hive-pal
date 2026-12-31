import { useId, useState } from 'react';
import { CalendarIcon, ListChecks } from 'lucide-react';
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
  QUEEN_REARING_ANCHORS,
  QUEEN_REARING_STEPS,
  graftingDay,
  type QueenRearingAnchor,
} from './queen-rearing-plan';

const NS = 'tools.queenRearing';

export function QueenRearingCalendarPage() {
  const { t } = useTranslation('common');
  const formatDate = useToolDateFormat();
  const dateId = useId();
  const [anchor, setAnchor] = useState<QueenRearingAnchor>('graft');
  const [date, setDate] = useState<Date>();

  const items = datePlan(
    QUEEN_REARING_STEPS,
    date && graftingDay(anchor, date),
  ).map(step => ({
    ...step,
    title: t(`${NS}.steps.${step.id}.title`),
    text: t(`${NS}.steps.${step.id}.text`),
  }));

  return (
    <ToolPage ns={NS} path="/tools/queen-rearing-calendar" kind="reference">
      <ToolSection
        icon={<CalendarIcon className="h-5 w-5" />}
        title={t(`${NS}.date.title`)}
        description={t(`${NS}.date.description`)}
      >
        <div className="space-y-4">
          <OptionPills label={t(`${NS}.date.title`)}>
            {QUEEN_REARING_ANCHORS.map(id => (
              <Pill
                key={id}
                active={anchor === id}
                onClick={() => setAnchor(id)}
              >
                {t(`${NS}.anchors.${id}`)}
              </Pill>
            ))}
          </OptionPills>
          <div className="max-w-60 space-y-1.5">
            <Label htmlFor={dateId}>{t(`${NS}.anchors.${anchor}`)}</Label>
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
