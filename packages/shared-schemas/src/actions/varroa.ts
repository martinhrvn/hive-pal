import type { MiteCountMethod } from '../treatments/treatment-product.schema';

/**
 * Methods that count the mites in a sample of adult bees. Their result is the
 * phoretic infestation rate: mites per 100 bees (%).
 */
export const VARROA_SAMPLE_METHODS: readonly MiteCountMethod[] = [
  'SUGAR_ROLL',
  'ALCOHOL_WASH',
  'CO2',
];

/** Bees in a standard ½ cup sample, the usual default for a wash or roll. */
export const DEFAULT_VARROA_SAMPLE_SIZE = 300;

/**
 * Infestation rate (%) at which treatment is commonly advised in summer
 * (Honey Bee Health Coalition guidance). Shown as a reference on charts.
 */
export const VARROA_TREATMENT_THRESHOLD_PERCENT = 3;

export type VarroaLoadUnit = 'PERCENT' | 'MITES_PER_DAY';

export interface VarroaLoad {
  value: number;
  unit: VarroaLoadUnit;
}

export interface VarroaCountInput {
  method: MiteCountMethod;
  mites: number;
  sampleSize?: number | null;
  days?: number | null;
}

export const isVarroaSampleMethod = (method: MiteCountMethod): boolean =>
  VARROA_SAMPLE_METHODS.includes(method);

/**
 * Normalises a raw count to a comparable mite load: % infestation for a bee
 * sample, mites/day for a natural drop board. OTHER uses whichever of sample
 * size or days was given. Returns null when the count cannot be normalised.
 */
export const varroaLoad = ({
  method,
  mites,
  sampleSize,
  days,
}: VarroaCountInput): VarroaLoad | null => {
  if (!Number.isFinite(mites) || mites < 0) return null;
  const perSample =
    sampleSize != null && sampleSize > 0
      ? { value: (mites / sampleSize) * 100, unit: 'PERCENT' as const }
      : null;
  const perDay =
    days != null && days > 0
      ? { value: mites / days, unit: 'MITES_PER_DAY' as const }
      : null;

  if (method === 'NATURAL_DROP') return perDay;
  if (isVarroaSampleMethod(method)) return perSample;
  return perSample ?? perDay;
};
