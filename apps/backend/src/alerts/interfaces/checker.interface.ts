import { AlertSeverity, type VarroaCountInput } from 'shared-schemas';

export interface AlertIssue {
  type: string;
  message: string;
  severity: AlertSeverity;
  metadata?: Record<string, any>;
  /**
   * Identifies what the issue is about (e.g. one varroa count). When set, a
   * dismissed alert stays dismissed for the same occurrence, and a new
   * occurrence replaces the active alert even at the same severity.
   */
  occurrence?: string;
}

export interface HiveContext {
  hiveId: string;
  name: string;
  settings: any;
  /** Apiary-level settings (season templates) this hive inherits from. */
  apiarySettings?: any;
  lastInspectionDate?: Date;
  status: string;
  apiaryId?: string;
  createdAt?: Date;
  /** Recent varroa records; see the varroa checkers. */
  varroa?: {
    latestCount: (VarroaCountInput & { actionId: string; date: Date }) | null;
    /** Last count of any kind, including those around a treatment. */
    lastCountDate: Date | null;
    /** Last treatment or non-chemical measure. */
    lastControlDate: Date | null;
    /** Last treatment only. */
    lastTreatmentDate: Date | null;
  };
  // The hive's current (active or virgin) queen, if any
  currentQueen?: {
    id: string;
    name: string | null;
    marking: string | null;
    year: number | null;
    status: string;
    statusChangedAt: Date;
    cellCappedAt: Date | null;
    emergedAt: Date | null;
  } | null;
}

export interface CheckerContext {
  userId: string;
  apiaryId: string;
  currentTime: Date;
}

export abstract class HiveChecker {
  abstract getCheckerType(): string;
  abstract checkHive(hive: HiveContext, context: CheckerContext): AlertIssue[];

  protected abstract getDisplayName(): string;
}
