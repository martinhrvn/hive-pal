import { useTranslation } from 'react-i18next';
import type { HiveDetailResponse } from 'shared-schemas';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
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
import { CombineStacks } from './combine-stacks';
import type { CombineForm, CombinePair } from './use-combine-form';

interface StepProps {
  form: CombineForm;
}

/** For the steps that come after both hives are known. */
interface PairStepProps extends StepProps {
  pair: CombinePair;
}

export const HivesStep = ({
  hive,
  form,
}: StepProps & { hive: HiveDetailResponse }) => {
  const { t } = useTranslation('hive');
  const { otherHive } = form;
  return (
    <div className="space-y-4">
      <WizardField id="combine-other-hive" label={t('combine.otherHiveLabel')}>
        <OtherHiveSelect form={form} />
      </WizardField>
      {otherHive ? (
        <div className="space-y-2">
          <WizardQuestion title={t('combine.survivorQuestion')} />
          <ChoiceOption
            selected={form.thisSurvives}
            onSelect={() => form.setThisSurvives(true)}
            title={hive.name}
            desc={t('combine.survivorDesc', { absorbed: otherHive.name })}
          />
          <ChoiceOption
            selected={!form.thisSurvives}
            onSelect={() => form.setThisSurvives(false)}
            title={otherHive.name}
            desc={t('combine.survivorDesc', { absorbed: hive.name })}
          />
        </div>
      ) : null}
    </div>
  );
};

const OtherHiveSelect = ({ form }: StepProps) => {
  const { t } = useTranslation(['hive', 'common']);
  const { candidates, candidatesQuery } = form;

  if (candidatesQuery.isLoading) {
    return (
      <Skeleton
        role="status"
        aria-label={t('common:status.loading')}
        className="h-9 w-full"
      />
    );
  }
  if (candidatesQuery.isError && !candidatesQuery.data) {
    return (
      <WizardNotice>
        <p>{t('hive:combine.hivesLoadError')}</p>
        <Button
          variant="outline"
          size="sm"
          className="mt-2"
          onClick={() => void candidatesQuery.refetch()}
        >
          {t('common:actions.tryAgain')}
        </Button>
      </WizardNotice>
    );
  }
  if (candidates.length === 0) {
    return <WizardNotice>{t('hive:combine.noCandidates')}</WizardNotice>;
  }
  return (
    <Select
      value={form.otherHive?.id ?? ''}
      onValueChange={form.setOtherHiveId}
    >
      <SelectTrigger id="combine-other-hive" className="w-full">
        <SelectValue placeholder={t('hive:combine.otherHivePlaceholder')} />
      </SelectTrigger>
      <SelectContent>
        {candidates.map(h => (
          <SelectItem key={h.id} value={h.id}>
            {h.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};

export const QueenStep = ({ form }: StepProps) => {
  const { t } = useTranslation('hive');
  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <WizardQuestion
          title={t('combine.queenQuestion')}
          hint={t('combine.queenHint')}
        />
        {form.queens.length === 0 ? (
          <WizardNotice>{t('combine.noQueens')}</WizardNotice>
        ) : (
          form.queens.map(queen => (
            <ChoiceOption
              key={queen.id}
              selected={queen.id === form.keptQueen?.id}
              onSelect={() => form.setQueenChoice(queen.id)}
              title={queen.name}
              desc={t('combine.queenFrom', { hive: queen.hiveName })}
            />
          ))
        )}
      </div>
      {form.hasOtherQueen ? (
        <div className="space-y-3">
          <WizardQuestion title={t('combine.fateQuestion')} />
          <ChoiceOption
            selected={form.otherQueenFate === 'DEAD'}
            onSelect={() => form.setOtherQueenFate('DEAD')}
            title={t('combine.fateDeadTitle')}
            desc={t('combine.fateDeadDesc')}
          />
          <ChoiceOption
            selected={form.otherQueenFate === 'REPLACED'}
            onSelect={() => form.setOtherQueenFate('REPLACED')}
            title={t('combine.fateReplacedTitle')}
            desc={t('combine.fateReplacedDesc')}
          />
        </div>
      ) : null}
    </div>
  );
};

export const DetailsStep = ({ form, pair }: PairStepProps) => {
  const { t } = useTranslation('hive');
  const { absorbed, survivor } = pair;
  return (
    <div className="space-y-4">
      <WizardField id="combine-date" label={t('combine.dateLabel')}>
        <Input
          id="combine-date"
          type="date"
          value={form.dateStr}
          max={form.today}
          onChange={e => e.target.value && form.setDateStr(e.target.value)}
        />
      </WizardField>
      <div className="flex items-start gap-3 rounded-md border p-3">
        <Checkbox
          id="combine-move-boxes"
          checked={form.moveBoxes}
          onCheckedChange={checked => form.setMoveBoxes(checked === true)}
          className="mt-0.5"
        />
        <div className="space-y-0.5">
          <Label htmlFor="combine-move-boxes" className="leading-snug">
            {t('combine.moveBoxesLabel')}
          </Label>
          <p className="text-xs text-muted-foreground">
            {t('combine.moveBoxesHint', {
              absorbed: absorbed.name,
              survivor: survivor.name,
            })}
          </p>
        </div>
      </div>
      <CombineStacks
        absorbed={absorbed}
        survivor={survivor}
        moveBoxes={form.moveBoxes}
      />
      <WizardField id="combine-notes" label={t('combine.notesLabel')}>
        <Textarea
          id="combine-notes"
          value={form.notes}
          onChange={e => form.setNotes(e.target.value)}
          placeholder={t('combine.notesPlaceholder')}
          rows={2}
        />
      </WizardField>
    </div>
  );
};

export const SummaryStep = ({ form, pair }: PairStepProps) => {
  const { t } = useTranslation('hive');
  const { formatDate } = useDateFormat();
  const { absorbed, survivor } = pair;
  const notes = form.notes.trim();
  return (
    <WizardSummary title={t('combine.summary')}>
      <SummaryRow
        k={t('combine.dateLabel')}
        v={formatDate(middayOf(form.dateStr))}
      />
      <SummaryRow k={t('combine.survivorRow')} v={survivor.name} />
      <SummaryRow
        k={t('combine.absorbedRow')}
        v={t('combine.absorbedValue', { name: absorbed.name })}
      />
      <SummaryRow
        k={t('combine.queenRow')}
        v={form.keptQueen?.name ?? t('combine.queenNone')}
      />
      {form.hasOtherQueen ? (
        <SummaryRow
          k={t('combine.otherQueenRow')}
          v={
            form.otherQueenFate === 'DEAD'
              ? t('combine.fateDeadShort')
              : t('combine.fateReplacedShort')
          }
        />
      ) : null}
      <SummaryRow
        k={t('combine.boxesRow')}
        v={
          form.moveBoxes
            ? t('combine.boxesMoved', { survivor: survivor.name })
            : t('combine.boxesKept')
        }
      />
      {notes ? <SummaryRow k={t('combine.notesLabel')} v={notes} /> : null}
    </WizardSummary>
  );
};
