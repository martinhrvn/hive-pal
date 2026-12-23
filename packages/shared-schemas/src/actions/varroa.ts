import { z } from 'zod';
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

/**
 * Treatment efficacy (%): how far the mite count dropped from before to after,
 * both counted with the same method. Negative when the count went up; null
 * when either count is missing or there were no mites to begin with.
 */
export const treatmentEfficacy = ({
  miteCountBefore: before,
  miteCountAfter: after,
}: {
  miteCountBefore?: number | null;
  miteCountAfter?: number | null;
}): number | null =>
  before != null && after != null && before > 0
    ? Math.round(((before - after) / before) * 100)
    : null;

/** Non-chemical (biotechnical) varroa control methods. */
export const varroaControlMethodSchema = z.enum([
  'DRONE_BROOD_REMOVAL',
  'BROOD_BREAK', // queen caging or another brood interruption
  'BROOD_REMOVAL', // removal of all capped brood
  'TRAPPING_COMB',
  'HEAT_TREATMENT',
  'OTHER',
]);
export type VarroaControlMethod = z.infer<typeof varroaControlMethodSchema>;

/** The optional measurements that make sense for each control method. */
export const VARROA_CONTROL_FIELDS: Record<
  VarroaControlMethod,
  { frames: boolean; days: boolean }
> = {
  DRONE_BROOD_REMOVAL: { frames: true, days: false },
  BROOD_BREAK: { frames: false, days: true },
  BROOD_REMOVAL: { frames: true, days: false },
  TRAPPING_COMB: { frames: true, days: true },
  HEAT_TREATMENT: { frames: false, days: false },
  OTHER: { frames: true, days: true },
};

/**
 * Natural drop (mites/day) at which treatment is commonly advised in summer.
 * It varies a lot over the season, so apiaries can set their own.
 */
export const VARROA_TREATMENT_THRESHOLD_PER_DAY = 10;

/** Longest reminder interval; also how far back the alert check looks. */
export const MAX_VARROA_REMINDER_DAYS = 365;

/**
 * An apiary's varroa alert settings. A missing key uses the default (see
 * resolveVarroaSettings); null turns that alert off.
 */
export const varroaSettingsSchema = z.object({
  /** Alert at or above this infestation rate (%). */
  thresholdPercent: z.number().positive().max(100).nullish(),
  /** Alert at or above this natural drop (mites/day). */
  thresholdPerDay: z.number().positive().max(10000).nullish(),
  /** Remind when no count was logged for this many days. Off by default. */
  reminderDays: z.int().positive().max(MAX_VARROA_REMINDER_DAYS).nullish(),
});
export type VarroaSettings = z.infer<typeof varroaSettingsSchema>;

export interface ResolvedVarroaSettings {
  thresholdPercent: number | null;
  thresholdPerDay: number | null;
  reminderDays: number | null;
}

/** Fills in the defaults: only `undefined` is replaced, null stays "off". */
export const resolveVarroaSettings = (
  settings?: VarroaSettings | null,
): ResolvedVarroaSettings => {
  const {
    thresholdPercent = VARROA_TREATMENT_THRESHOLD_PERCENT,
    thresholdPerDay = VARROA_TREATMENT_THRESHOLD_PER_DAY,
    reminderDays = null,
  } = settings ?? {};
  return { thresholdPercent, thresholdPerDay, reminderDays };
};

/** The threshold in the load's own unit; null when that alert is off. */
export const varroaThreshold = (
  unit: VarroaLoadUnit,
  settings: ResolvedVarroaSettings,
): number | null =>
  unit === 'PERCENT' ? settings.thresholdPercent : settings.thresholdPerDay;

export const isAboveVarroaThreshold = (
  load: VarroaLoad | null,
  settings: ResolvedVarroaSettings,
): boolean => {
  if (!load) return false;
  const threshold = varroaThreshold(load.unit, settings);
  return threshold !== null && load.value >= threshold;
};

/** An older count no longer describes the colony: it raises no alert. */
export const VARROA_COUNT_RELEVANT_DAYS = 60;

/** How long mites killed by a treatment keep falling onto the board. */
export const TREATMENT_DROP_DAYS = 14;

/**
 * Whether a natural drop was counted while a treatment was killing mites. The
 * drop then shows the treatment working, not how infested the colony is, so it
 * must not be held against the threshold. Bee samples are not affected.
 */
export const isTreatmentDrop = (
  load: VarroaLoad,
  countDate: Date,
  treatmentDate: Date | null | undefined,
): boolean => {
  if (load.unit !== 'MITES_PER_DAY' || !treatmentDate) return false;
  const days = (countDate.getTime() - treatmentDate.getTime()) / 86_400_000;
  return days >= 0 && days <= TREATMENT_DROP_DAYS;
};
