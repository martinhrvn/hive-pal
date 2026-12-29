import { SPLIT_FOLLOW_UP_DAYS, type SplitQueenSource } from 'shared-schemas';
import type { DayPlanStep } from '@/components/tool-page/day-plan';

export const SPLIT_PLAN_SOURCES = [
  'RAISES_OWN',
  'QUEEN_CELL',
  'VIRGIN',
  'MATED',
] as const satisfies readonly SplitQueenSource[];

export type SplitPlanSource = (typeof SPLIT_PLAN_SOURCES)[number];

export type SplitStepId =
  'split' | 'cells' | 'emerge' | 'cellCheck' | 'release' | 'eggs' | 'brood';

/** What to look at before the queen lays. */
const EARLY_STEPS: Record<
  SplitPlanSource,
  readonly DayPlanStep<SplitStepId>[]
> = {
  RAISES_OWN: [
    { id: 'cells', from: 5, to: 7 },
    { id: 'emerge', from: 11, to: 13 },
  ],
  QUEEN_CELL: [{ id: 'cellCheck', from: 2, to: 8 }],
  VIRGIN: [{ id: 'release', from: 3, to: 5 }],
  MATED: [{ id: 'release', from: 3, to: 5 }],
};

/** How many days a normal queen may lag behind the first egg check. */
const EGG_CHECK_WINDOW: Record<SplitPlanSource, number> = {
  RAISES_OWN: 7,
  QUEEN_CELL: 7,
  VIRGIN: 7,
  MATED: 3,
};

/** Worker brood is sealed about 9 days after the egg is laid. */
const EGG_TO_CAPPED_BROOD_DAYS = 10;

/**
 * Checks after a split, in days from the split. The egg check starts on the
 * same day as the reminder the app sets when a split is recorded.
 */
export function splitPlan(
  source: SplitPlanSource,
): readonly DayPlanStep<SplitStepId>[] {
  const eggsFrom = SPLIT_FOLLOW_UP_DAYS[source];
  const eggsTo = eggsFrom + EGG_CHECK_WINDOW[source];
  return [
    { id: 'split', from: 0 },
    ...EARLY_STEPS[source],
    { id: 'eggs', from: eggsFrom, to: eggsTo },
    {
      id: 'brood',
      from: eggsFrom + EGG_TO_CAPPED_BROOD_DAYS,
      to: eggsTo + EGG_TO_CAPPED_BROOD_DAYS,
    },
  ];
}
