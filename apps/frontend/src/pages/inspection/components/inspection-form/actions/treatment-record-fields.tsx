import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/input';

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

/** Batch, supplier and prescription inputs, collapsed until they're needed. */
export const TreatmentRecordFields = ({
  value,
  onChange,
}: {
  readonly value: TreatmentRecord;
  readonly onChange: (value: TreatmentRecord) => void;
}) => {
  const { t } = useTranslation('inspection');
  const [isOpen, setIsOpen] = useState(() =>
    Object.values(value).some(Boolean),
  );

  if (!isOpen) {
    return (
      <button
        type="button"
        className="text-xs text-muted-foreground underline"
        onClick={() => setIsOpen(true)}
      >
        {t('form.actions.treatment_section.addRecord')}
      </button>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-3 rounded border p-3 sm:grid-cols-2">
      {FIELDS.map(({ name, maxLength }) => (
        <div key={name} className="flex flex-col gap-1">
          <label className="text-sm" htmlFor={`treatment-${name}`}>
            {t(`form.actions.treatment_section.${name}`)}
          </label>
          <Input
            id={`treatment-${name}`}
            maxLength={maxLength}
            value={value[name]}
            onChange={e => onChange({ ...value, [name]: e.target.value })}
          />
        </div>
      ))}
    </div>
  );
};
