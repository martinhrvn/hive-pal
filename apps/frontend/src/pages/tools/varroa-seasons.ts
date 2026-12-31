import {
  VARROA_TREATMENT_THRESHOLD_PER_DAY,
  VARROA_TREATMENT_THRESHOLD_PERCENT,
} from 'shared-schemas';

/**
 * Treatment thresholds by time of year. A small colony in early spring and the
 * winter bees raised in late summer tolerate fewer mites.
 *
 * `percent`: 1% in February and 3% from May on are Mississippi State University
 * Extension's figures; 2% in late summer is what many programs use to protect
 * winter bees. `perDay`: production colonies in the varroa management plan.
 */
export const VARROA_SEASONS = [
  { id: 'earlySpring', percent: 1, perDay: 1 },
  {
    id: 'summer',
    percent: VARROA_TREATMENT_THRESHOLD_PERCENT,
    perDay: VARROA_TREATMENT_THRESHOLD_PER_DAY,
  },
  { id: 'lateSummer', percent: 2, perDay: 5 },
] as const;
