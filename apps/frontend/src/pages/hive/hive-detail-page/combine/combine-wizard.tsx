import { useState } from 'react';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { Merge } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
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
import { getQueenDisplayName } from '@/lib/queen-utils';
import { useDateFormat } from '@/hooks/use-date-format';
import { useCombineHives, useHivesWithBoxes } from '@/api/hooks';
import type {
  ActiveQueen,
  HiveDetailResponse,
  OtherQueenFate,
} from 'shared-schemas';
import {
  ChoiceOption,
  ColonyWizard,
  ColonyWizardDialog,
  SummaryRow,
  WizardQuestion,
  WizardSummary,
} from '../colony-wizard/colony-wizard';
import { eventDate, middayOf, toDateInput } from '../colony-wizard/event-date';
import { CombineStacks } from './combine-stacks';

const COMBINABLE_STATUSES = new Set(['ACTIVE', 'INACTIVE']);

interface CombineWizardProps {
  hive: HiveDetailResponse;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface QueenChoice {
  queen: ActiveQueen;
  hiveName: string;
}

export const CombineWizard = ({
  hive,
  open,
  onOpenChange,
}: CombineWizardProps) => (
  <ColonyWizardDialog open={open} onOpenChange={onOpenChange}>
    <CombineWizardForm hive={hive} onClose={() => onOpenChange(false)} />
  </ColonyWizardDialog>
);

const CombineWizardForm = ({
  hive,
  onClose,
}: {
  hive: HiveDetailResponse;
  onClose: () => void;
}) => {
  const { t } = useTranslation(['hive', 'queen', 'common']);
  const { formatDate } = useDateFormat();
  const navigate = useNavigate();
  const combine = useCombineHives();

  const steps = [
    t('hive:combine.stepHives'),
    t('hive:combine.stepQueen'),
    t('hive:combine.stepDetails'),
    t('hive:combine.stepConfirm'),
  ];

  const today = toDateInput(new Date());
  const [step, setStep] = useState(0);
  const [otherHiveId, setOtherHiveId] = useState('');
  const [thisSurvives, setThisSurvives] = useState(true);
  // undefined = not chosen yet: fall back to the surviving hive's queen.
  const [queenChoice, setQueenChoice] = useState<string>();
  const [otherQueenFate, setOtherQueenFate] = useState<OtherQueenFate>('DEAD');
  const [moveBoxes, setMoveBoxes] = useState(true);
  const [dateStr, setDateStr] = useState(today);
  const [notes, setNotes] = useState('');

  const { data: apiaryHives } = useHivesWithBoxes(
    { apiaryId: hive.apiaryId ?? undefined, includeInactive: true },
    { enabled: Boolean(hive.apiaryId) },
  );
  const candidates = (apiaryHives ?? []).filter(
    h => h.id !== hive.id && COMBINABLE_STATUSES.has(h.status),
  );
  const otherHive = candidates.find(h => h.id === otherHiveId);

  const survivor = thisSurvives ? hive : otherHive;
  const absorbed = thisSurvives ? otherHive : hive;

  const queens: QueenChoice[] = [survivor, absorbed].flatMap(h =>
    h?.activeQueen ? [{ queen: h.activeQueen, hiveName: h.name }] : [],
  );
  const keptQueenId =
    queens.find(q => q.queen.id === queenChoice)?.queen.id ??
    queens[0]?.queen.id ??
    null;
  const keptQueen = queens.find(q => q.queen.id === keptQueenId);
  const hasOtherQueen = queens.length > 1;
  const queenName = (q: ActiveQueen) =>
    getQueenDisplayName((key, opts) => t(key, opts), q);

  const handleConfirm = async () => {
    if (!survivor || !absorbed) return;
    try {
      await combine.mutateAsync({
        id: survivor.id,
        data: {
          date: eventDate(dateStr).toISOString(),
          absorbedHiveId: absorbed.id,
          keptQueenId,
          otherQueenFate,
          moveBoxes,
          notes: notes.trim() || undefined,
        },
      });
      onClose();
      toast.success(
        t('hive:combine.toastDone', {
          absorbed: absorbed.name,
          survivor: survivor.name,
        }),
      );
      if (!thisSurvives) navigate(`/hives/${survivor.id}`);
    } catch {
      toast.error(t('hive:combine.toastError'));
    }
  };

  const canNext = step !== 0 || Boolean(otherHive);
  const fateLabel =
    otherQueenFate === 'DEAD'
      ? t('hive:combine.fateDeadShort')
      : t('hive:combine.fateReplacedShort');

  return (
    <ColonyWizard
      title={
        <>
          <Merge className="h-4 w-4" /> {t('hive:combine.title')} — {hive.name}
        </>
      }
      steps={steps}
      step={step}
      onStepChange={setStep}
      canNext={canNext}
      onCancel={onClose}
      confirmButton={
        <Button
          onClick={handleConfirm}
          disabled={combine.isPending || !otherHive}
        >
          <Merge className="mr-1.5 h-4 w-4" />
          {combine.isPending
            ? t('hive:combine.combining')
            : t('hive:combine.confirm')}
        </Button>
      }
    >
      {step === 0 && (
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="combine-other-hive">
              {t('hive:combine.otherHiveLabel')}
            </Label>
            {candidates.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t('hive:combine.noCandidates')}
              </p>
            ) : (
              <Select value={otherHiveId} onValueChange={setOtherHiveId}>
                <SelectTrigger id="combine-other-hive">
                  <SelectValue
                    placeholder={t('hive:combine.otherHivePlaceholder')}
                  />
                </SelectTrigger>
                <SelectContent>
                  {candidates.map(h => (
                    <SelectItem key={h.id} value={h.id}>
                      {h.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
          {otherHive && (
            <div className="space-y-2">
              <WizardQuestion title={t('hive:combine.survivorQuestion')} />
              <ChoiceOption
                selected={thisSurvives}
                onSelect={() => setThisSurvives(true)}
                title={hive.name}
                desc={t('hive:combine.survivorDesc', {
                  absorbed: otherHive.name,
                })}
              />
              <ChoiceOption
                selected={!thisSurvives}
                onSelect={() => setThisSurvives(false)}
                title={otherHive.name}
                desc={t('hive:combine.survivorDesc', {
                  absorbed: hive.name,
                })}
              />
            </div>
          )}
        </div>
      )}

      {step === 1 && (
        <div className="space-y-3">
          <WizardQuestion
            title={t('hive:combine.queenQuestion')}
            hint={t('hive:combine.queenHint')}
          />
          {queens.length === 0 ? (
            <p className="rounded-md border border-dashed p-3 text-sm text-muted-foreground">
              {t('hive:combine.noQueens')}
            </p>
          ) : (
            queens.map(({ queen, hiveName }) => (
              <ChoiceOption
                key={queen.id}
                selected={queen.id === keptQueenId}
                onSelect={() => setQueenChoice(queen.id)}
                title={queenName(queen)}
                desc={t('hive:combine.queenFrom', { hive: hiveName })}
              />
            ))
          )}
          {hasOtherQueen && (
            <div className="space-y-2 pt-2">
              <WizardQuestion title={t('hive:combine.fateQuestion')} />
              <ChoiceOption
                selected={otherQueenFate === 'DEAD'}
                onSelect={() => setOtherQueenFate('DEAD')}
                title={t('hive:combine.fateDeadTitle')}
                desc={t('hive:combine.fateDeadDesc')}
              />
              <ChoiceOption
                selected={otherQueenFate === 'REPLACED'}
                onSelect={() => setOtherQueenFate('REPLACED')}
                title={t('hive:combine.fateReplacedTitle')}
                desc={t('hive:combine.fateReplacedDesc')}
              />
            </div>
          )}
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="combine-date">{t('hive:combine.dateLabel')}</Label>
            <Input
              id="combine-date"
              type="date"
              value={dateStr}
              max={today}
              onChange={e => e.target.value && setDateStr(e.target.value)}
            />
          </div>
          <div className="flex items-start gap-2.5 rounded-md border p-3">
            <Checkbox
              id="combine-move-boxes"
              checked={moveBoxes}
              onCheckedChange={checked => setMoveBoxes(checked === true)}
              className="mt-0.5"
            />
            <div className="space-y-0.5">
              <Label htmlFor="combine-move-boxes">
                {t('hive:combine.moveBoxesLabel')}
              </Label>
              <p className="text-xs text-muted-foreground">
                {t('hive:combine.moveBoxesHint', {
                  absorbed: absorbed?.name,
                  survivor: survivor?.name,
                })}
              </p>
            </div>
          </div>
          {survivor && absorbed ? (
            <CombineStacks
              absorbed={absorbed}
              survivor={survivor}
              moveBoxes={moveBoxes}
            />
          ) : null}
          <div className="space-y-1.5">
            <Label htmlFor="combine-notes">
              {t('hive:combine.notesLabel')}
            </Label>
            <Textarea
              id="combine-notes"
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder={t('hive:combine.notesPlaceholder')}
              rows={2}
            />
          </div>
        </div>
      )}

      {step === 3 && survivor && absorbed && (
        <WizardSummary title={t('hive:combine.summary')}>
          <SummaryRow
            k={t('hive:combine.dateLabel')}
            v={formatDate(middayOf(dateStr))}
          />
          <SummaryRow k={t('hive:combine.survivorRow')} v={survivor.name} />
          <SummaryRow
            k={t('hive:combine.absorbedRow')}
            v={t('hive:combine.absorbedValue', { name: absorbed.name })}
          />
          <SummaryRow
            k={t('hive:combine.queenRow')}
            v={
              keptQueen
                ? queenName(keptQueen.queen)
                : t('hive:combine.queenNone')
            }
          />
          {hasOtherQueen && (
            <SummaryRow k={t('hive:combine.otherQueenRow')} v={fateLabel} />
          )}
          <SummaryRow
            k={t('hive:combine.boxesRow')}
            v={
              moveBoxes
                ? t('hive:combine.boxesMoved', {
                    survivor: survivor.name,
                  })
                : t('hive:combine.boxesKept')
            }
          />
        </WizardSummary>
      )}
    </ColonyWizard>
  );
};
