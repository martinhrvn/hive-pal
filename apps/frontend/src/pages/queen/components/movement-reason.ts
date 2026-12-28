import type { TFunction } from 'i18next';

export const NOT_RECORDED = 'Current hive (move was not recorded)';

// Reasons the app itself writes are stored in English
const APP_REASONS = {
  'Initial installation': 'installation',
  'Colony split': 'split',
  'Undo colony split': 'splitUndone',
  'Colony combine': 'combine',
  'Hive deleted': 'hiveDeleted',
  [NOT_RECORDED]: 'notRecorded',
} as const;

const isAppReason = (reason: string): reason is keyof typeof APP_REASONS =>
  Object.hasOwn(APP_REASONS, reason);

/** The reason of a move, translated when the app wrote it. */
export const movementReason = (t: TFunction<'queen'>, reason: string) =>
  isAppReason(reason) ? t(`timeline.reasons.${APP_REASONS[reason]}`) : reason;
