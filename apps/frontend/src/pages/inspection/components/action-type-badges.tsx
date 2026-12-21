// Renders an inspection's beekeeping actions (feeding, treatment, frames, …) as
// compact chips in the shared action colours (lib/action-meta), one per
// distinct action type with a ×count. Used in the inspections table.
import { Scale } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ActionResponse, ActionType } from 'shared-schemas';
import { cn } from '@/lib/utils';
import {
  actionChipClass,
  getActionMeta,
  toneChipClass,
} from '@/lib/action-meta';

const CHIP_CLASS =
  'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs whitespace-nowrap';

/**
 * Renders the actions recorded in an inspection as compact chips, one per
 * distinct action type (with a ×count when a type occurs more than once).
 * When the inspection also has weight readings, an extra "Weighing" chip is
 * appended. Shows a muted dash when there is nothing to show.
 */
export const ActionTypeBadges = ({
  actions,
  weightCount = 0,
}: {
  actions: ActionResponse[];
  weightCount?: number;
}) => {
  const { t } = useTranslation('common');

  const hasActions = Boolean(actions && actions.length > 0);
  if (!hasActions && weightCount <= 0) {
    return <span className="text-muted-foreground">—</span>;
  }

  // Count occurrences per type, preserving first-seen order.
  const counts = new Map<ActionType, number>();
  for (const action of actions ?? []) {
    counts.set(action.type, (counts.get(action.type) ?? 0) + 1);
  }

  return (
    <div className="flex flex-wrap gap-1">
      {[...counts.entries()].map(([type, count]) => {
        const { Icon, labelKey } = getActionMeta(type);
        return (
          <span key={type} className={cn(CHIP_CLASS, actionChipClass(type))}>
            <Icon className="size-3 shrink-0" aria-hidden />
            {t(labelKey)}
            {count > 1 && <span className="tabular-nums">×{count}</span>}
          </span>
        );
      })}
      {weightCount > 0 && (
        <span className={cn(CHIP_CLASS, toneChipClass('neutral'))}>
          <Scale className="size-3 shrink-0" aria-hidden />
          {t('actionTypes.weighing')}
          {weightCount > 1 && (
            <span className="tabular-nums">×{weightCount}</span>
          )}
        </span>
      )}
    </div>
  );
};
