import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import NumericInputField from '@/components/common/numeric-input-field.tsx';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { MITE_COUNT_METHODS, varroaMethodLabel } from '@/lib/varroa';
import { OptionalFields } from './optional-fields';

/** Mite counts around a treatment. */
export type TreatmentEfficacy = {
  method: string;
  before: number | null;
  after: number | null;
  sampleSize: number | null;
};

const COUNT_FIELDS = [
  { name: 'before', labelKey: 'miteBefore' },
  { name: 'after', labelKey: 'miteAfter' },
  { name: 'sampleSize', labelKey: 'sampleSize' },
] as const;

/** Mite counts before and after, from which the efficacy is worked out. */
export const TreatmentEfficacyFields = ({
  value,
  onChange,
}: {
  readonly value: TreatmentEfficacy;
  readonly onChange: (value: TreatmentEfficacy) => void;
}) => {
  const { t } = useTranslation(['inspection', 'common']);
  const id = useId();

  return (
    <OptionalFields
      label={t('form.actions.treatment_section.addEfficacy')}
      defaultOpen={value.before !== null || value.after !== null}
    >
      <div className="flex flex-col gap-1 sm:col-span-2">
        <label className="text-sm" htmlFor={`${id}-method`}>
          {t('form.actions.treatment_section.miteMethod')}
        </label>
        <Select
          value={value.method}
          onValueChange={method => onChange({ ...value, method })}
        >
          <SelectTrigger
            id={`${id}-method`}
            className="w-full"
            data-test="mite-method"
          >
            <SelectValue placeholder="—" />
          </SelectTrigger>
          <SelectContent>
            {MITE_COUNT_METHODS.map(method => (
              <SelectItem key={method} value={method}>
                {varroaMethodLabel(method, t)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {COUNT_FIELDS.map(({ name, labelKey }) => (
        <div key={name} className="flex flex-col gap-1">
          <label className="text-sm" htmlFor={`${id}-${name}`}>
            {t(`form.actions.treatment_section.${labelKey}`)}
          </label>
          <NumericInputField
            id={`${id}-${name}`}
            min={0}
            value={value[name]}
            onChange={count => onChange({ ...value, [name]: count })}
          />
        </div>
      ))}
    </OptionalFields>
  );
};
