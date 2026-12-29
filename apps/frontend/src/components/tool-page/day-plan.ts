import { addDays } from 'date-fns';

/** A step of a plan, in days from day 0; `to` is set when it spans days. */
export interface DayPlanStep<Id extends string = string> {
  readonly id: Id;
  readonly from: number;
  readonly to?: number;
}

export interface DatedPlanStep<
  Id extends string = string,
> extends DayPlanStep<Id> {
  /** Missing until a date is picked. */
  readonly startsOn?: Date;
  readonly endsOn?: Date;
}

/** Puts dates on a plan, given the calendar date of day 0. */
export const datePlan = <Id extends string>(
  steps: readonly DayPlanStep<Id>[],
  dayZero: Date | undefined,
): DatedPlanStep<Id>[] =>
  steps.map(step => ({
    ...step,
    startsOn: dayZero && addDays(dayZero, step.from),
    endsOn:
      dayZero && step.to !== undefined ? addDays(dayZero, step.to) : undefined,
  }));
