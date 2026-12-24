import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/input';
import { OptionalFields } from './optional-fields';

/** Optional veterinary record details of a treatment, as typed. */
export type TreatmentRecord = {
  batchNumber: string;
  supplier: string;
  prescriptionNumber: string;
  prescribingVet: string;
};

// Max lengths match treatmentActionDetailsSchema.
const FIELDS = [
  { name: 'batchNumber', maxLength: 100 },
  { name: 'supplier', maxLength: 200 },
  { name: 'prescriptionNumber', maxLength: 100 },
  { name: 'prescribingVet', maxLength: 200 },
] as const satisfies readonly {
  name: keyof TreatmentRecord;
  maxLength: number;
}[];

/** Batch, supplier and prescription inputs. */
export const TreatmentRecordFields = ({
  value,
  onChange,
}: {
  readonly value: TreatmentRecord;
  readonly onChange: (value: TreatmentRecord) => void;
}) => {
  const { t } = useTranslation('inspection');
  const id = useId();

  return (
    <OptionalFields
      label={t('form.actions.treatment_section.addRecord')}
      defaultOpen={Object.values(value).some(Boolean)}
    >
      {FIELDS.map(({ name, maxLength }) => (
        <div key={name} className="flex flex-col gap-1">
          <label className="text-sm" htmlFor={`${id}-${name}`}>
            {t(`form.actions.treatment_section.${name}`)}
          </label>
          <Input
            id={`${id}-${name}`}
            maxLength={maxLength}
            value={value[name]}
            onChange={e => onChange({ ...value, [name]: e.target.value })}
          />
        </div>
      ))}
    </OptionalFields>
  );
};
