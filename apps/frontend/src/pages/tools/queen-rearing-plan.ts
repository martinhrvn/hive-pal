import { subDays } from 'date-fns';
import type { DayPlanStep } from '@/components/tool-page/day-plan';

/**
 * Days counted from grafting. The larva is about 4 days from the egg then, the
 * cell is sealed around day 8 and the queen emerges around day 16 of her
 * development.
 */
export const QUEEN_REARING_STEPS = [
  { id: 'breeder', from: -4 },
  { id: 'cellBuilder', from: -1 },
  { id: 'graft', from: 0 },
  { id: 'acceptance', from: 1, to: 2 },
  { id: 'capped', from: 4, to: 5 },
  { id: 'nucs', from: 9 },
  { id: 'moveCells', from: 10, to: 11 },
  { id: 'emerge', from: 12 },
  { id: 'mating', from: 17, to: 24 },
  { id: 'eggs', from: 26, to: 33 },
] as const satisfies readonly DayPlanStep[];

export type QueenRearingStepId = (typeof QUEEN_REARING_STEPS)[number]['id'];

/** The step whose date the beekeeper already knows. */
export const QUEEN_REARING_ANCHORS = ['graft', 'emerge', 'eggs'] as const;
export type QueenRearingAnchor = (typeof QUEEN_REARING_ANCHORS)[number];

/** Grafting day that puts the anchor step on the given date. */
export const graftingDay = (anchor: QueenRearingAnchor, date: Date): Date =>
  subDays(date, QUEEN_REARING_STEPS.find(step => step.id === anchor)!.from);
