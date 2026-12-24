const DAY_MS = 24 * 60 * 60 * 1000;

/** What is known about when a treatment ran. */
export interface TreatmentPeriod {
  /** First administration (the action's date). */
  date: Date | string | number;
  /** Last administration, when recorded. */
  endDate?: Date | string | null;
  /** Free-text duration of records without an end date ("14 days"). */
  duration?: string | null;
}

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
  // "weeks", "Wochen", "týždne" — but not the German "Tage" (days)
  const isWeeks = /^(w|t[yý])/.test(unit);
  return isWeeks ? amount * 7 : amount;
};

/** Whether the recorded end is earlier than the start, which is not allowed. */
export const endsBeforeStart = ({
  date,
  endDate,
}: Pick<TreatmentPeriod, 'date' | 'endDate'>): boolean =>
  endDate != null && new Date(endDate).getTime() < new Date(date).getTime();

/**
 * When the treatment ended: its end date, else its start plus the free-text
 * duration. Null when neither is known. Never earlier than the start.
 */
export const treatmentEnd = ({
  date,
  endDate,
  duration,
}: TreatmentPeriod): Date | null => {
  const start = new Date(date).getTime();
  if (endDate) return new Date(Math.max(start, new Date(endDate).getTime()));
  const days = parseDurationDays(duration);
  return days === null ? null : new Date(start + days * DAY_MS);
};

/**
 * When honey may be harvested again. The withdrawal period runs from the last
 * administration (Regulation (EU) 2019/6), or from the treatment date when the
 * end is unknown. Products with a zero-day period never block a harvest, not
 * even during the treatment.
 */
export const treatmentWithdrawalUntil = (
  period: TreatmentPeriod,
  withdrawalPeriodDays: number,
): Date => {
  const start = new Date(period.date);
  if (withdrawalPeriodDays <= 0) return start;
  const end = treatmentEnd(period) ?? start;
  return new Date(end.getTime() + withdrawalPeriodDays * DAY_MS);
};

/** A hive whose honey may not be harvested before `until`. */
export interface HiveWithdrawal {
  hiveId: string;
  until: string;
  product: { id: string; name: string };
}
