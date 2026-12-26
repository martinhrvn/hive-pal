import { useTranslation } from 'react-i18next';
import {
  splitQueenSourceSchema,
  type ApiaryResponse,
  type HiveDetailResponse,
} from 'shared-schemas';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
    return (
      <p className="py-6 text-sm text-muted-foreground">
        {t('hive:split.noBroodBox')}
      </p>
    );
  }
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
        <div className="space-y-1.5">
          <Label htmlFor="split-name">{t('hive:split.nameLabel')}</Label>
          <Input
            id="split-name"
            value={form.name}
            onChange={e => form.setEditedName(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="split-date">{t('hive:split.dateLabel')}</Label>
          <Input
            id="split-date"
            type="date"
            value={form.dateStr}
            max={form.today}
            onChange={e => e.target.value && form.setDateStr(e.target.value)}
          />
        </div>
      </div>
      {apiaries.length > 1 && (
        <div className="space-y-1.5">
          <Label htmlFor="split-apiary">{t('hive:split.apiaryLabel')}</Label>
          <Select value={form.apiaryId} onValueChange={form.setApiaryId}>
            <SelectTrigger id="split-apiary">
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
        </div>
      )}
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
      <div className="space-y-1.5">
        <Label htmlFor="split-queen-source">
          {t('hive:split.queenSourceLabel', { hive: form.queenlessName })}
        </Label>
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
        <p className="text-xs text-muted-foreground">
          {t(`hive:split.queenSourceHint.${form.queenSource}`)}
        </p>
      </div>
      {form.queenSource === 'QUEEN_CELL' && (
        <div className="space-y-1.5">
          <Label htmlFor="split-cell-capped">
            {t('hive:split.cellCappedLabel')}
          </Label>
          <Input
            id="split-cell-capped"
            type="date"
            value={form.cellCappedOn}
            max={form.today}
            onChange={e => form.setCellCappedOn(e.target.value)}
          />
          <p className="text-xs text-muted-foreground">
            {t('queen:form.estimateHint')}
          </p>
        </div>
      )}
      {form.queenSource === 'MATED' && (
        <div className="space-y-1.5">
          <Label htmlFor="split-queen-year">{t('queen:fields.year')}</Label>
          <Input
            id="split-queen-year"
            inputMode="numeric"
            maxLength={4}
            value={form.queenYear}
            onChange={e => form.setQueenYear(e.target.value.replace(/\D/g, ''))}
          />
        </div>
      )}
    </div>
  );
};

export const DetailsStep = ({ form }: { form: SplitForm }) => {
  const { t } = useTranslation('hive');
  const { formatDate } = useDateFormat();
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="split-follow-up">{t('hive:split.followUpLabel')}</Label>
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
        <p className="text-xs text-muted-foreground">
          {form.followUpDays > 0
            ? t('hive:split.followUpHint', {
                date: formatDate(form.followUpDate),
                hive: form.queenlessName,
              })
            : t('hive:split.followUpNoneHint')}
        </p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="split-notes">{t('hive:split.notesLabel')}</Label>
        <Textarea
          id="split-notes"
          value={form.notes}
          onChange={e => form.setNotes(e.target.value)}
          placeholder={t('hive:split.notesPlaceholder')}
          rows={3}
        />
      </div>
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
