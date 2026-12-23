import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle } from 'lucide-react';
import {
  DEFAULT_VARROA_SAMPLE_SIZE,
  type MiteCountMethod,
  isAboveVarroaThreshold,
  varroaLoad,
  varroaThreshold,
} from 'shared-schemas';
import { Pill } from '@/components/common';
import NumericInputField from '@/components/common/numeric-input-field.tsx';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import {
  formatVarroaLoad,
  MITE_COUNT_METHODS,
  varroaMethodLabel,
} from '@/lib/varroa';
import { useVarroaSettings } from '@/hooks/use-varroa-settings';
import { ActionViewRenderer } from './action-view-container';
import { VarroaMethodGuide } from './varroa-method-guide';

/** Natural drop boards are read after 3 days (see the varroa management guide). */
const DEFAULT_BOARD_DAYS = 3;

export type VarroaCountActionType = {
  type: 'VARROA_COUNT';
  method: MiteCountMethod;
  mites: number;
  sampleSize?: number | null;
  days?: number | null;
  notes?: string;
};

type VarroaCountActionProps = {
  action?: VarroaCountActionType;
  onSave: (action: VarroaCountActionType) => void;
  onRemove: (action: 'VARROA_COUNT') => void;
  /** The hive whose apiary sets the alert threshold. */
  hiveId?: string;
};

// OTHER has no typical sample or board, so it gets no prefill.
const defaultSampleSize = (method: MiteCountMethod | null): number | null =>
  method && method !== 'NATURAL_DROP' && method !== 'OTHER'
    ? DEFAULT_VARROA_SAMPLE_SIZE
    : null;

const defaultDays = (method: MiteCountMethod | null): number | null =>
  method === 'NATURAL_DROP' ? DEFAULT_BOARD_DAYS : null;

export const VarroaCountForm: React.FC<VarroaCountActionProps> = ({
  action,
  onSave,
  hiveId,
}) => {
  const { t } = useTranslation(['common', 'inspection']);
  const id = useId();
  const settings = useVarroaSettings(hiveId);
  const [method, setMethod] = useState<MiteCountMethod | null>(
    action?.method ?? null,
  );
  const [mites, setMites] = useState<number | null>(action?.mites ?? null);
  // undefined = not touched yet, so the method's default applies; null = the
  // user cleared the field.
  const [sampleSize, setSampleSize] = useState<number | null | undefined>(
    action?.sampleSize ?? undefined,
  );
  const [days, setDays] = useState<number | null | undefined>(
    action?.days ?? undefined,
  );
  const [notes, setNotes] = useState<string>(action?.notes ?? '');

  const isOther = method === 'OTHER';
  const usesSample = method !== null && method !== 'NATURAL_DROP';
  const usesDays = method === 'NATURAL_DROP' || isOther;
  const effectiveSample =
    sampleSize === undefined ? defaultSampleSize(method) : sampleSize;
  const effectiveDays = days === undefined ? defaultDays(method) : days;
  // OTHER uses the sample size when given, else the days; only the one the
  // count is normalised by is sent.
  const payloadSampleSize = usesSample ? effectiveSample : null;
  const payloadDays =
    method === 'NATURAL_DROP' || (isOther && !effectiveSample)
      ? effectiveDays
      : null;

  const load =
    method && mites !== null
      ? varroaLoad({
          method,
          mites,
          sampleSize: payloadSampleSize,
          days: payloadDays,
        })
      : null;
  const isHigh = isAboveVarroaThreshold(load, settings);

  return (
    <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
      <h3 className="col-span-1 text-lg font-bold md:col-span-2">
        {t('common:varroa.title')}
      </h3>

      <fieldset className="min-w-0 md:col-span-2">
        <legend className="mb-3">{t('common:varroa.method')}</legend>
        <div className="flex flex-wrap gap-3" data-test="varroa-method">
          {MITE_COUNT_METHODS.map(m => (
            <Pill
              key={m}
              color="blue"
              active={method === m}
              onClick={e => {
                e.preventDefault();
                setMethod(method === m ? null : m);
              }}
            >
              {varroaMethodLabel(m, t)}
            </Pill>
          ))}
        </div>
      </fieldset>

      {method && (
        <>
          <VarroaMethodGuide method={method} />

          <div className="flex flex-col gap-2">
            <label htmlFor={`${id}-mites`}>{t('common:varroa.mites')}</label>
            <NumericInputField
              id={`${id}-mites`}
              name="varroa-mites"
              min={0}
              value={mites}
              onChange={setMites}
            />
          </div>

          {usesSample && (
            <div className="flex flex-col gap-2">
              <label htmlFor={`${id}-sample`}>
                {t('common:varroa.sampleSize')}
              </label>
              <NumericInputField
                id={`${id}-sample`}
                name="varroa-sample-size"
                min={1}
                value={effectiveSample}
                onChange={setSampleSize}
              />
              <span className="text-xs text-muted-foreground">
                {isOther
                  ? t('common:varroa.otherHint')
                  : t('common:varroa.sampleSizeHint')}
              </span>
            </div>
          )}

          {usesDays && (
            <div className="flex flex-col gap-2">
              <label htmlFor={`${id}-days`}>{t('common:varroa.days')}</label>
              <NumericInputField
                id={`${id}-days`}
                name="varroa-days"
                min={1}
                value={effectiveDays}
                onChange={setDays}
              />
              {!isOther && (
                <span className="text-xs text-muted-foreground">
                  {t('common:varroa.daysHint')}
                </span>
              )}
            </div>
          )}

          {load && (
            <div
              data-test="varroa-load"
              className={cn(
                'flex items-start gap-2 rounded-md border px-3 py-2 text-sm md:col-span-2',
                isHigh
                  ? 'border-destructive/40 bg-destructive/10 text-destructive-foreground'
                  : 'bg-muted/40',
              )}
            >
              {isHigh && (
                <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
              )}
              <span>
                <span className="font-medium">{formatVarroaLoad(load, t)}</span>
                {isHigh && (
                  <span className="ml-2">
                    {t(
                      load.unit === 'PERCENT'
                        ? 'common:varroa.aboveThreshold'
                        : 'common:varroa.aboveThresholdPerDay',
                      { threshold: varroaThreshold(load.unit, settings) },
                    )}
                  </span>
                )}
              </span>
            </div>
          )}
        </>
      )}

      <div className="flex flex-col gap-2 md:col-span-2">
        <label htmlFor={`${id}-notes`}>
          {t('common:varroa.notesOptional')}
        </label>
        <Textarea
          id={`${id}-notes`}
          placeholder={t('common:varroa.notesPlaceholder')}
          value={notes}
          onChange={e => setNotes(e.target.value)}
        />
      </div>

      <div className="flex justify-end md:col-span-2">
        <Button
          type="button"
          disabled={!method || mites === null || !load}
          onClick={() => {
            if (!method || mites === null || !load) return;
            onSave({
              type: 'VARROA_COUNT',
              method,
              mites,
              sampleSize: payloadSampleSize,
              days: payloadDays,
              notes: notes.trim() || undefined,
            });
          }}
        >
          {t('inspection:form.actions.save')}
        </Button>
      </div>
    </div>
  );
};

export const VarroaCountView: React.FC<VarroaCountActionProps> = ({
  action,
  onSave,
  onRemove,
  hiveId,
}) => {
  const { t } = useTranslation('common');
  const [isEditing, setIsEditing] = useState(false);
  const settings = useVarroaSettings(hiveId);

  if (!action) return null;

  if (isEditing) {
    return (
      <VarroaCountForm
        action={action}
        onSave={updated => {
          onSave(updated);
          setIsEditing(false);
        }}
        onRemove={onRemove}
        hiveId={hiveId}
      />
    );
  }

  const load = varroaLoad(action);

  return (
    <ActionViewRenderer
      title={t('common:varroa.title')}
      badges={
        <>
          <Badge>{varroaMethodLabel(action.method, t)}</Badge>
          <Badge variant="outline">
            {t('common:varroa.mitesCount', { count: action.mites })}
          </Badge>
          {load && (
            <Badge
              variant={
                isAboveVarroaThreshold(load, settings)
                  ? 'destructive'
                  : 'secondary'
              }
              data-test="varroa-load"
            >
              {formatVarroaLoad(load, t)}
            </Badge>
          )}
        </>
      }
      notes={action.notes}
      onEdit={() => setIsEditing(true)}
      onRemove={() => onRemove('VARROA_COUNT')}
    />
  );
};
