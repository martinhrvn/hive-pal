import {
  type ActionResponse,
  ActionType,
  isTreatmentDrop,
  type ResolvedVarroaSettings,
  resolveVarroaSettings,
  VARROA_COUNT_RELEVANT_DAYS,
  type VarroaLoad,
  varroaLoad,
  type VarroaLoadUnit,
  varroaThreshold,
} from 'shared-schemas';

const DAY_MS = 24 * 60 * 60 * 1000;

/** From this share of the threshold on, a hive is worth watching. */
const WATCH_RATIO = 0.5;

/** How a mite load compares to a threshold in the same unit. */
export const varroaLevel = (
  value: number,
  threshold: number,
): 'high' | 'watch' | 'low' => {
  if (value >= threshold) return 'high';
  return value >= threshold * WATCH_RATIO ? 'watch' : 'low';
};

/** A change below 10% is within the noise of a mite count. */
const FLAT_CHANGE = 0.1;

/**
 * - `afterTreatment`: a natural drop caused by a treatment, not comparable
 * - `handled`: was high, and something was done on or after the count
 * - `outdated`: too old to describe the colony
 */
export type VarroaStatus =
  'high' | 'watch' | 'low' | 'handled' | 'afterTreatment' | 'outdated';

export interface VarroaCountPoint extends VarroaLoad {
  t: number;
}

export interface HiveVarroaSummary {
  hiveId: string;
  latest: VarroaCountPoint;
  status: VarroaStatus;
  /**
   * Against the previous count in the same unit, treatment drops left out;
   * null when there is nothing to compare.
   */
  trend: 'up' | 'down' | 'flat' | null;
  /** Counts in the latest count's unit, oldest first. */
  points: VarroaCountPoint[];
  /**
   * This year's average in the same unit, weighted by days or bees sampled.
   * Drops caused by a treatment are left out.
   */
  yearAverage: { value: number; counts: number } | null;
}

interface Count extends VarroaCountPoint {
  mites: number;
  /** Days on the board, or bees in the sample. */
  size: number;
  afterTreatment: boolean;
}

const sizeOf = (
  unit: VarroaLoadUnit,
  details: { days?: number | null; sampleSize?: number | null },
): number => (unit === 'PERCENT' ? details.sampleSize : details.days) ?? 0;

const averageLoad = (
  counts: Count[],
  unit: VarroaLoadUnit,
): HiveVarroaSummary['yearAverage'] => {
  if (counts.length === 0) return null;
  const mites = counts.reduce((sum, c) => sum + c.mites, 0);
  const size = counts.reduce((sum, c) => sum + c.size, 0);
  if (size <= 0) return null;
  const perUnit = mites / size;
  return {
    value: unit === 'PERCENT' ? perUnit * 100 : perUnit,
    counts: counts.length,
  };
};

const trendOf = (
  latest: number,
  previous: number | undefined,
): HiveVarroaSummary['trend'] => {
  if (previous === undefined) return null;
  const change = latest - previous;
  if (Math.abs(change) <= previous * FLAT_CHANGE) return 'flat';
  return change > 0 ? 'up' : 'down';
};

/** Varroa state of one hive from its actions; null without a usable count. */
export const summarizeHiveVarroa = (
  hiveId: string,
  actions: ActionResponse[],
  settings: ResolvedVarroaSettings,
  now: Date,
): HiveVarroaSummary | null => {
  const timeOf = (a: ActionResponse) => new Date(a.date).getTime();
  const treatments = actions
    .filter(a => a.type === ActionType.TREATMENT)
    .map(timeOf)
    .sort((a, b) => b - a);
  const controls = actions
    .filter(a => a.type === ActionType.VARROA_CONTROL)
    .map(timeOf);

  const counts: Count[] = [];
  for (const action of actions) {
    if (action.details.type !== ActionType.VARROA_COUNT) continue;
    const load = varroaLoad(action.details);
    if (!load) continue;
    const t = timeOf(action);
    const treatedAt = treatments.find(tr => tr <= t);
    counts.push({
      ...load,
      t,
      mites: action.details.mites,
      size: sizeOf(load.unit, action.details),
      afterTreatment: isTreatmentDrop(
        load,
        new Date(t),
        treatedAt === undefined ? null : new Date(treatedAt),
      ),
    });
  }
  counts.sort((a, b) => a.t - b.t);
  const latest = counts.at(-1);
  if (!latest) return null;

  const sameUnit = counts.filter(c => c.unit === latest.unit);
  const year = now.getFullYear();
  const threshold = varroaThreshold(latest.unit, settings);

  const status = (): VarroaStatus => {
    if (now.getTime() - latest.t > VARROA_COUNT_RELEVANT_DAYS * DAY_MS)
      return 'outdated';
    if (latest.afterTreatment) return 'afterTreatment';
    if (threshold === null) return 'low';
    const level = varroaLevel(latest.value, threshold);
    return level === 'high' &&
      [...treatments, ...controls].some(t => t >= latest.t)
      ? 'handled'
      : level;
  };

  return {
    hiveId,
    latest: { t: latest.t, value: latest.value, unit: latest.unit },
    status: status(),
    trend: latest.afterTreatment
      ? null
      : trendOf(
          latest.value,
          sameUnit.filter(c => !c.afterTreatment).at(-2)?.value,
        ),
    points: sameUnit.map(({ t, value, unit }) => ({ t, value, unit })),
    yearAverage: averageLoad(
      sameUnit.filter(
        c => !c.afterTreatment && new Date(c.t).getFullYear() === year,
      ),
      latest.unit,
    ),
  };
};

const STATUS_ORDER: Record<VarroaStatus, number> = {
  high: 0,
  watch: 1,
  handled: 2,
  afterTreatment: 3,
  low: 4,
  outdated: 5,
};

/**
 * Hives that need attention first. Within a status, by load as a share of its
 * threshold, which makes % infestation and mites/day comparable.
 */
export const sortByVarroaUrgency = (
  summaries: HiveVarroaSummary[],
  settings: ResolvedVarroaSettings,
): HiveVarroaSummary[] => {
  const defaults = resolveVarroaSettings();
  const ratio = ({ latest }: HiveVarroaSummary) =>
    latest.value /
    (varroaThreshold(latest.unit, settings) ??
      varroaThreshold(latest.unit, defaults) ??
      1);
  return [...summaries].sort(
    (a, b) =>
      STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || ratio(b) - ratio(a),
  );
};
