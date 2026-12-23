import type { TFunction } from 'i18next';
import {
  ArrowLeftRight,
  Box,
  Bug,
  ClipboardCheck,
  Droplet,
  Grid,
  type LucideIcon,
  Merge,
  Package,
  Pill,
  ShieldCheck,
  Split,
  StickyNote,
  Wrench,
} from 'lucide-react';
import {
  ActionType,
  type MaintenanceComponent,
  type MaintenanceStatus,
} from 'shared-schemas';

/**
 * Colour family of an action type. Semantic families use theme tokens; the
 * categorical ones (orange, rose, yellow, teal) carry their own dark twins
 * here, the only place they are defined.
 */
export type ActionTone =
  'orange' | 'rose' | 'yellow' | 'teal' | 'success' | 'info' | 'neutral';

const TONE_CLASSES: Record<ActionTone, { chip: string; text: string }> = {
  orange: {
    chip: 'bg-orange-50 text-orange-800 dark:bg-orange-950/40 dark:text-orange-300',
    text: 'text-orange-600 dark:text-orange-400',
  },
  rose: {
    chip: 'bg-rose-50 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300',
    text: 'text-rose-600 dark:text-rose-400',
  },
  yellow: {
    chip: 'bg-yellow-50 text-yellow-800 dark:bg-yellow-950/40 dark:text-yellow-300',
    text: 'text-yellow-700 dark:text-yellow-400',
  },
  teal: {
    chip: 'bg-teal-50 text-teal-800 dark:bg-teal-950/40 dark:text-teal-300',
    text: 'text-teal-600 dark:text-teal-400',
  },
  success: {
    chip: 'bg-success-muted text-success-foreground',
    text: 'text-success-foreground',
  },
  info: {
    chip: 'bg-info-muted text-info-foreground',
    text: 'text-info-foreground',
  },
  neutral: {
    chip: 'bg-muted text-muted-foreground',
    text: 'text-muted-foreground',
  },
};

interface ActionMeta {
  Icon: LucideIcon;
  /** Short label, a `common:actionTypes.*` key. */
  labelKey: string;
  tone: ActionTone;
}

/** Icon, label and colour of each action type, shared by every action surface. */
export const ACTION_META: Record<ActionType, ActionMeta> = {
  [ActionType.FEEDING]: {
    Icon: Droplet,
    labelKey: 'common:actionTypes.feeding',
    tone: 'orange',
  },
  [ActionType.TREATMENT]: {
    Icon: Pill,
    labelKey: 'common:actionTypes.treatment',
    tone: 'rose',
  },
  [ActionType.VARROA_COUNT]: {
    Icon: Bug,
    labelKey: 'common:actionTypes.varroaCount',
    tone: 'rose',
  },
  [ActionType.VARROA_CONTROL]: {
    Icon: ShieldCheck,
    labelKey: 'common:actionTypes.varroaControl',
    tone: 'rose',
  },
  [ActionType.FRAME]: {
    Icon: Grid,
    labelKey: 'common:actionTypes.frame',
    tone: 'neutral',
  },
  [ActionType.HARVEST]: {
    Icon: Package,
    labelKey: 'common:actionTypes.harvest',
    tone: 'yellow',
  },
  [ActionType.BOX_CONFIGURATION]: {
    Icon: Box,
    labelKey: 'common:actionTypes.boxConfiguration',
    tone: 'neutral',
  },
  [ActionType.MAINTENANCE]: {
    Icon: Wrench,
    labelKey: 'common:actionTypes.maintenance',
    tone: 'success',
  },
  [ActionType.NOTE]: {
    Icon: StickyNote,
    labelKey: 'common:actionTypes.note',
    tone: 'neutral',
  },
  [ActionType.STATUS_CHANGE]: {
    Icon: ArrowLeftRight,
    labelKey: 'common:actionTypes.statusChange',
    tone: 'info',
  },
  [ActionType.SPLIT]: {
    Icon: Split,
    labelKey: 'common:actionTypes.split',
    tone: 'teal',
  },
  [ActionType.COMBINE]: {
    Icon: Merge,
    labelKey: 'common:actionTypes.combine',
    tone: 'teal',
  },
  [ActionType.OTHER]: {
    Icon: ClipboardCheck,
    labelKey: 'common:actionTypes.other',
    tone: 'neutral',
  },
};

export const getActionMeta = (type: ActionType | string): ActionMeta =>
  ACTION_META[type as ActionType] ?? ACTION_META[ActionType.OTHER];

/** Tinted background + text classes for an action type's chip or icon circle. */
export const actionChipClass = (type: ActionType | string): string =>
  TONE_CLASSES[getActionMeta(type).tone].chip;

/** Text colour for an action type's bare icon. */
export const actionTextClass = (type: ActionType | string): string =>
  TONE_CLASSES[getActionMeta(type).tone].text;

/** The tone's chip classes, for chips that are not an action (e.g. weighing). */
export const toneChipClass = (tone: ActionTone): string =>
  TONE_CLASSES[tone].chip;

const MAINTENANCE_COMPONENT_KEYS: Record<MaintenanceComponent, string> = {
  BOX: 'inspection:form.actions.maintenance_section.box',
  BOTTOM_BOARD: 'inspection:form.actions.maintenance_section.bottomBoard',
  COVER: 'inspection:form.actions.maintenance_section.cover',
};

const MAINTENANCE_STATUS_KEYS: Record<MaintenanceStatus, string> = {
  CLEANED: 'inspection:form.actions.maintenance_section.cleaned',
  REPLACED: 'inspection:form.actions.maintenance_section.replaced',
};

export const maintenanceComponentLabel = (
  component: string,
  t: TFunction,
): string =>
  t(MAINTENANCE_COMPONENT_KEYS[component as MaintenanceComponent] ?? '', {
    defaultValue: component,
  });

export const maintenanceStatusLabel = (status: string, t: TFunction): string =>
  t(MAINTENANCE_STATUS_KEYS[status as MaintenanceStatus] ?? '', {
    defaultValue: status,
  });
