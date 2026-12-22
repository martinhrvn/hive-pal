import type { TFunction } from 'i18next';
import type { MiteCountMethod, VarroaLoad } from 'shared-schemas';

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

/**
 * Reads a treatment's free-text duration ("14 days", "2 weeks", "21") as a
 * number of days. Returns null when there is no number in it.
 */
export const parseDurationDays = (
  duration: string | null | undefined,
): number | null => {
  const match = duration?.match(/(\d+(?:[.,]\d+)?)\s*([a-zA-Zá-ž]*)/);
  if (!match) return null;
  const amount = Number(match[1].replace(',', '.'));
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const unit = match[2].toLowerCase();
  const isWeeks = unit.startsWith('w') || unit.startsWith('t');
  return isWeeks ? amount * 7 : amount;
};
