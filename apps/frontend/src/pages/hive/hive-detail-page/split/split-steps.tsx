import { useTranslation } from 'react-i18next';
import {
  splitQueenSourceSchema,
  type ApiaryResponse,
  type HiveDetailResponse,
} from 'shared-schemas';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useDateFormat } from '@/hooks/use-date-format';
import {
  ChoiceOption,
  SummaryRow,
  WizardField,
  WizardNotice,
  WizardQuestion,
  WizardSummary,
} from '../colony-wizard/colony-wizard';
import { middayOf } from '../colony-wizard/event-date';
import { SplitStacks } from './split-stacks';
import type { SplitForm } from './use-split-form';

interface StepProps {
  hive: HiveDetailResponse;
  form: SplitForm;
}

interface StepWithApiariesProps extends StepProps {
  apiaries: Pick<ApiaryResponse, 'id' | 'name'>[];
}

export const HivesStep = ({ hive, form, apiaries }: StepWithApiariesProps) => {
  const { t } = useTranslation('hive');
  const { frames } = form;

  if (frames.framesBefore === 0) {
    return <WizardNotice>{t('hive:split.noBroodBox')}</WizardNotice>;
  }
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
        <WizardField id="split-name" label={t('hive:split.nameLabel')}>
          <Input
            id="split-name"
            value={form.name}
            onChange={e => form.setEditedName(e.target.value)}
          />
        </WizardField>
        <WizardField id="split-date" label={t('hive:split.dateLabel')}>
          <Input
            id="split-date"
            type="date"
            value={form.dateStr}
            max={form.today}
            onChange={e => e.target.value && form.setDateStr(e.target.value)}
          />
        </WizardField>
      </div>
      {apiaries.length > 1 ? (
        <WizardField id="split-apiary" label={t('hive:split.apiaryLabel')}>
          <Select value={form.apiaryId} onValueChange={form.setApiaryId}>
            <SelectTrigger id="split-apiary" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {apiaries.map(a => (
                <SelectItem key={a.id} value={a.id}>
                  {a.id === hive.apiaryId
                    ? t('hive:split.currentApiary', { name: a.name })
                    : a.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </WizardField>
      ) : null}
      <WizardQuestion title={t('hive:split.framesQuestion')} />
      <SplitStacks
        hiveName={hive.name}
        newHiveName={t('hive:split.newHive')}
        boxes={hive.boxes}
        frames={frames}
      />
    </div>
  );
};

export const QueenStep = ({ hive, form }: StepProps) => {
  const { t } = useTranslation(['hive', 'queen']);
  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <WizardQuestion
          title={t('hive:split.queenQuestion')}
          hint={form.oldQueenName ?? t('hive:split.queenMovesDescNo')}
        />
        <ChoiceOption
          selected={!form.queenMoves}
          onSelect={() => form.setQueenMoves(false)}
          title={t('hive:split.queenStays', { hive: hive.name })}
          desc={t('hive:split.queenStaysDesc')}
        />
        <ChoiceOption
          selected={form.queenMoves}
          onSelect={() => form.setQueenMoves(true)}
          disabled={!hive.activeQueen}
          title={t('hive:split.queenMoves')}
          desc={t('hive:split.queenMovesDesc', { hive: hive.name })}
        />
      </div>
      <WizardField
        id="split-queen-source"
        label={t('hive:split.queenSourceLabel', { hive: form.queenlessName })}
        hint={t(`hive:split.queenSourceHint.${form.queenSource}`)}
      >
        <Select
          value={form.queenSource}
          onValueChange={value =>
            form.setQueenSource(splitQueenSourceSchema.parse(value))
          }
        >
          <SelectTrigger id="split-queen-source" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {splitQueenSourceSchema.options.map(source => (
              <SelectItem key={source} value={source}>
                {t(`hive:split.queenSource.${source}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </WizardField>
      {form.queenSource === 'QUEEN_CELL' ? (
        <WizardField
          id="split-cell-capped"
          label={t('hive:split.cellCappedLabel')}
          hint={t('queen:form.estimateHint')}
        >
          <Input
            id="split-cell-capped"
            type="date"
            value={form.cellCappedOn}
            max={form.today}
            onChange={e => form.setCellCappedOn(e.target.value)}
          />
        </WizardField>
      ) : null}
      {form.queenSource === 'MATED' ? (
        <WizardField id="split-queen-year" label={t('queen:fields.year')}>
          <Input
            id="split-queen-year"
            inputMode="numeric"
            maxLength={4}
            value={form.queenYear}
            onChange={e => form.setQueenYear(e.target.value.replace(/\D/g, ''))}
          />
        </WizardField>
      ) : null}
    </div>
  );
};

export const DetailsStep = ({ form }: { form: SplitForm }) => {
  const { t } = useTranslation('hive');
  const { formatDate } = useDateFormat();
  return (
    <div className="space-y-4">
      <WizardField
        id="split-follow-up"
        label={t('hive:split.followUpLabel')}
        hint={
          form.followUpDays > 0
            ? t('hive:split.followUpHint', {
                date: formatDate(form.followUpDate),
                hive: form.queenlessName,
              })
            : t('hive:split.followUpNoneHint')
        }
      >
        <Input
          id="split-follow-up"
          type="number"
          min={0}
          value={form.followUpDays}
          onChange={e =>
            form.setEditedFollowUp(Math.max(0, Number(e.target.value) || 0))
          }
          className="w-24 tabular-nums"
        />
      </WizardField>
      <WizardField id="split-notes" label={t('hive:split.notesLabel')}>
        <Textarea
          id="split-notes"
          value={form.notes}
          onChange={e => form.setNotes(e.target.value)}
          placeholder={t('hive:split.notesPlaceholder')}
          rows={3}
        />
      </WizardField>
    </div>
  );
};

export const SummaryStep = ({
  hive,
  form,
  apiaries,
}: StepWithApiariesProps) => {
  const { t } = useTranslation('hive');
  const { formatDate } = useDateFormat();
  const { frames } = form;
  const apiaryName = apiaries.find(a => a.id === form.apiaryId)?.name;
  const notes = form.notes.trim();
  return (
    <WizardSummary title={t('hive:split.summary')}>
      <SummaryRow
        k={t('hive:split.dateLabel')}
        v={formatDate(middayOf(form.dateStr))}
      />
      <SummaryRow
        k={hive.name}
        v={t('hive:split.framesBeforeAfter', {
          before: frames.framesBefore,
          count: frames.framesBefore - frames.total,
        })}
      />
      <SummaryRow
        k={form.newHiveName}
        v={t('hive:split.framesCount', { count: frames.total })}
      />
      {apiaryName ? (
        <SummaryRow k={t('hive:split.apiaryLabel')} v={apiaryName} />
      ) : null}
      {form.oldQueenName ? (
        <SummaryRow
          k={form.oldQueenName}
          v={
            form.queenMoves
              ? t('hive:split.queenMoves')
              : t('hive:split.queenStays', { hive: hive.name })
          }
        />
      ) : null}
      <SummaryRow
        k={t('hive:split.newQueenRow')}
        v={t(`hive:split.queenSource.${form.queenSource}`)}
      />
      <SummaryRow
        k={t('hive:split.reminderRow')}
        v={
          form.followUpDays > 0
            ? formatDate(form.followUpDate)
            : t('hive:split.reminderNone')
        }
      />
      {notes ? <SummaryRow k={t('hive:split.notesLabel')} v={notes} /> : null}
    </WizardSummary>
  );
};
