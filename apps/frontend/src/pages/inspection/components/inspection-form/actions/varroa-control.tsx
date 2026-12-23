import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  VARROA_CONTROL_FIELDS,
  type VarroaControlMethod,
  varroaControlMethodSchema,
} from 'shared-schemas';
import { Pill } from '@/components/common';
import NumericInputField from '@/components/common/numeric-input-field.tsx';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { varroaControlMethodLabel } from '@/lib/varroa';
import { ActionViewRenderer } from './action-view-container';

export type VarroaControlActionType = {
  type: 'VARROA_CONTROL';
  method: VarroaControlMethod;
  frames?: number | null;
  days?: number | null;
  notes?: string;
};

type VarroaControlActionProps = {
  action?: VarroaControlActionType;
  onSave: (action: VarroaControlActionType) => void;
  onRemove: (action: 'VARROA_CONTROL') => void;
};

/** Whole number of at least 1, or null: what the API accepts. */
const positiveInt = (value: number | null): number | null =>
  value !== null && value >= 1 ? Math.round(value) : null;

export const VarroaControlForm = ({
  action,
  onSave,
}: VarroaControlActionProps) => {
  const { t } = useTranslation(['common', 'inspection']);
  const id = useId();
  const [method, setMethod] = useState<VarroaControlMethod | null>(
    action?.method ?? null,
  );
  const [frames, setFrames] = useState<number | null>(action?.frames ?? null);
  const [days, setDays] = useState<number | null>(action?.days ?? null);
  const [notes, setNotes] = useState(action?.notes ?? '');
  const fields = method ? VARROA_CONTROL_FIELDS[method] : null;

  return (
    <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
      <h3 className="col-span-1 text-lg font-bold md:col-span-2">
        {t('common:varroa.control.title')}
      </h3>

      <fieldset className="min-w-0 md:col-span-2">
        <legend className="mb-3">{t('common:varroa.method')}</legend>
        <div className="flex flex-wrap gap-3" data-test="varroa-control-method">
          {varroaControlMethodSchema.options.map(m => (
            <Pill
              key={m}
              color="blue"
              active={method === m}
              onClick={e => {
                e.preventDefault();
                setMethod(method === m ? null : m);
              }}
            >
              {varroaControlMethodLabel(m, t)}
            </Pill>
          ))}
        </div>
      </fieldset>

      {method && (
        <p className="text-sm text-muted-foreground md:col-span-2">
          {t(`common:varroa.control.hints.${method}`)}
        </p>
      )}

      {fields?.frames && (
        <div className="flex flex-col gap-2">
          <label htmlFor={`${id}-frames`}>
            {t('common:varroa.control.frames')}
          </label>
          <NumericInputField
            id={`${id}-frames`}
            name="varroa-control-frames"
            min={1}
            value={frames}
            onChange={setFrames}
          />
        </div>
      )}

      {fields?.days && (
        <div className="flex flex-col gap-2">
          <label htmlFor={`${id}-days`}>
            {t('common:varroa.control.days')}
          </label>
          <NumericInputField
            id={`${id}-days`}
            name="varroa-control-days"
            min={1}
            value={days}
            onChange={setDays}
          />
          <span className="text-xs text-muted-foreground">
            {t('common:varroa.control.daysHint')}
          </span>
        </div>
      )}

      <div className="flex flex-col gap-2 md:col-span-2">
        <label htmlFor={`${id}-notes`}>
          {t('common:varroa.notesOptional')}
        </label>
        <Textarea
          id={`${id}-notes`}
          placeholder={t('common:varroa.control.notesPlaceholder')}
          value={notes}
          onChange={e => setNotes(e.target.value)}
        />
      </div>

      <div className="flex justify-end md:col-span-2">
        <Button
          type="button"
          disabled={!method}
          onClick={() => {
            if (!method || !fields) return;
            onSave({
              type: 'VARROA_CONTROL',
              method,
              frames: fields.frames ? positiveInt(frames) : null,
              days: fields.days ? positiveInt(days) : null,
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

export const VarroaControlView = ({
  action,
  onSave,
  onRemove,
}: VarroaControlActionProps) => {
  const { t } = useTranslation('common');
  const [isEditing, setIsEditing] = useState(false);

  if (!action) return null;

  if (isEditing) {
    return (
      <VarroaControlForm
        action={action}
        onSave={updated => {
          onSave(updated);
          setIsEditing(false);
        }}
        onRemove={onRemove}
      />
    );
  }

  return (
    <ActionViewRenderer
      title={t('common:varroa.control.title')}
      badges={
        <>
          <Badge>{varroaControlMethodLabel(action.method, t)}</Badge>
          {action.frames != null && (
            <Badge variant="outline">
              {t('common:varroa.control.framesCount', {
                count: action.frames,
              })}
            </Badge>
          )}
          {action.days != null && (
            <Badge variant="outline">
              {t('common:varroa.control.daysCount', { count: action.days })}
            </Badge>
          )}
        </>
      }
      notes={action.notes}
      onEdit={() => setIsEditing(true)}
      onRemove={() => onRemove('VARROA_CONTROL')}
    />
  );
};
