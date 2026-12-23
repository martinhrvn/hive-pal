import type { TFunction } from 'i18next';
import {
  type MiteCountMethod,
  treatmentEfficacy,
  type TreatmentActionDetails,
  type VarroaControlActionDetails,
  type VarroaLoad,
} from 'shared-schemas';

export const MITE_COUNT_METHODS: readonly MiteCountMethod[] = [
  'NATURAL_DROP',
  'SUGAR_ROLL',
  'ALCOHOL_WASH',
  'CO2',
  'OTHER',
];

/** Rounds a mite load for display: one decimal, no trailing ".0". */
export const roundVarroaLoad = (value: number): number =>
  Math.round(value * 10) / 10;

/** "2.3% infestation" or "3.1 mites/day", in the user's language. */
export const formatVarroaLoad = (load: VarroaLoad, t: TFunction): string =>
  t(
    load.unit === 'PERCENT' ? 'common:varroa.percent' : 'common:varroa.perDay',
    { value: roundVarroaLoad(load.value) },
  );

export const varroaMethodLabel = (method: string, t: TFunction): string =>
  t(`common:varroa.methods.${method}`, { defaultValue: method });

export const varroaControlMethodLabel = (
  method: string,
  t: TFunction,
): string =>
  t(`common:varroa.control.methods.${method}`, { defaultValue: method });

/** "Drone brood removal · 2 frames": method plus whatever was measured. */
export const varroaControlSummary = (
  { method, frames, days }: Omit<VarroaControlActionDetails, 'type'>,
  t: TFunction,
): string =>
  [
    varroaControlMethodLabel(method, t),
    frames != null && t('common:varroa.control.framesCount', { count: frames }),
    days != null && t('common:varroa.control.daysCount', { count: days }),
  ]
    .filter(Boolean)
    .join(' · ');

/** "85% efficacy", or null when the treatment has no mite counts. */
export const treatmentEfficacyLabel = (
  details: Pick<TreatmentActionDetails, 'miteCountBefore' | 'miteCountAfter'>,
  t: TFunction,
): string | null => {
  const efficacy = treatmentEfficacy(details);
  return efficacy === null
    ? null
    : t('common:varroa.efficacy', { value: efficacy });
};
