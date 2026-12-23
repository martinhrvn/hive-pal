import { Injectable } from '@nestjs/common';
import {
  getEffectiveSchedule,
  isAboveVarroaThreshold,
  isInspectionPausedOn,
  isTreatmentDrop,
  resolveVarroaSettings,
  varroaLoad,
  varroaSettingsSchema,
  varroaThreshold,
  VARROA_COUNT_RELEVANT_DAYS,
  type ApiarySeasonSettings,
  type HiveSeasonSettings,
  type ResolvedVarroaSettings,
} from 'shared-schemas';
import {
  AlertIssue,
  CheckerContext,
  HiveChecker,
  HiveContext,
} from '../interfaces';

const DAY_MS = 24 * 60 * 60 * 1000;

const daysBetween = (from: Date, to: Date): number =>
  Math.floor((to.getTime() - from.getTime()) / DAY_MS);

const varroaSettings = (hive: HiveContext): ResolvedVarroaSettings => {
  const raw = (hive.apiarySettings as { varroa?: unknown } | null | undefined)
    ?.varroa;
  return resolveVarroaSettings(varroaSettingsSchema.safeParse(raw).data);
};

/**
 * The latest varroa count reached the apiary's threshold and nothing was done
 * about it yet. A treatment or a non-chemical measure on or after the count
 * clears the alert, as does a newer, lower count. A natural drop right after a
 * treatment is the treatment at work and raises none.
 */
@Injectable()
export class VarroaThresholdChecker extends HiveChecker {
  getCheckerType(): string {
    return 'varroa_high';
  }

  protected getDisplayName(): string {
    return 'High Varroa Count';
  }

  checkHive(hive: HiveContext, context: CheckerContext): AlertIssue[] {
    const count = hive.varroa?.latestCount;
    if (hive.status !== 'ACTIVE' || !count) return [];
    if (
      daysBetween(count.date, context.currentTime) > VARROA_COUNT_RELEVANT_DAYS
    ) {
      return [];
    }
    const controlledAt = hive.varroa?.lastControlDate;
    if (controlledAt && controlledAt >= count.date) return [];

    const settings = varroaSettings(hive);
    const load = varroaLoad(count);
    if (!load || !isAboveVarroaThreshold(load, settings)) return [];
    if (isTreatmentDrop(load, count.date, hive.varroa?.lastTreatmentDate)) {
      return [];
    }

    const threshold = varroaThreshold(load.unit, settings);
    const value = Math.round(load.value * 10) / 10;
    const [result, limit] =
      load.unit === 'PERCENT'
        ? [`${value}% infestation`, `${threshold}%`]
        : [`${value} mites/day`, `${threshold} mites/day`];
    return [
      {
        type: this.getCheckerType(),
        message: `High varroa count in hive "${hive.name}": ${result} (threshold ${limit})`,
        severity: 'HIGH',
        occurrence: `${count.actionId}:${value}:${threshold}`,
        metadata: {
          hiveName: hive.name,
          value,
          unit: load.unit,
          threshold,
          countDate: count.date.toISOString(),
        },
      },
    ];
  }
}

/**
 * No varroa count was logged within the apiary's reminder interval. Off until
 * the apiary sets an interval, and quiet in seasons without inspections.
 */
@Injectable()
export class VarroaCountOverdueChecker extends HiveChecker {
  getCheckerType(): string {
    return 'varroa_count_overdue';
  }

  protected getDisplayName(): string {
    return 'Varroa Count Overdue';
  }

  checkHive(hive: HiveContext, context: CheckerContext): AlertIssue[] {
    const { reminderDays } = varroaSettings(hive);
    if (hive.status !== 'ACTIVE' || reminderDays === null) return [];

    const { seasons } = getEffectiveSchedule(
      hive.settings as HiveSeasonSettings | null | undefined,
      hive.apiarySettings as ApiarySeasonSettings | null | undefined,
    );
    if (isInspectionPausedOn(seasons, context.currentTime)) return [];

    // A hive that was never counted is due an interval after it was added.
    const lastCountDate = hive.varroa?.lastCountDate;
    const since = lastCountDate ?? hive.createdAt;
    if (since && daysBetween(since, context.currentTime) < reminderDays) {
      return [];
    }

    return [
      {
        type: this.getCheckerType(),
        // No day count: the alert stays as written while the days go by.
        message: `Varroa count due in hive "${hive.name}": none logged in the last ${reminderDays} days`,
        severity: 'LOW',
        occurrence: `${lastCountDate?.toISOString() ?? 'never'}:${reminderDays}`,
        metadata: {
          hiveName: hive.name,
          reminderDays,
          lastCountDate: lastCountDate?.toISOString() ?? null,
        },
      },
    ];
  }
}
