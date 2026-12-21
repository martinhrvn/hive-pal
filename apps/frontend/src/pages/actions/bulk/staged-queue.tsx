import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDateFormat } from '@/hooks/use-date-format';
import { useForm, FormProvider } from 'react-hook-form';
import { Trash2, Edit2, Check, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FeedingForm } from '@/pages/inspection/components/inspection-form/actions/feeding';
import { TreatmentForm } from '@/pages/inspection/components/inspection-form/actions/treatment';
import { FramesForm } from '@/pages/inspection/components/inspection-form/actions/frames';
import { MaintenanceForm } from '@/pages/inspection/components/inspection-form/actions/maintenance';
import { NoteForm } from '@/pages/inspection/components/inspection-form/actions/note';
import { VarroaCountForm } from '@/pages/inspection/components/inspection-form/actions/varroa-count';
import { formatVarroaLoad, varroaMethodLabel } from '@/lib/varroa';
import { getActionMeta, maintenanceComponentLabel } from '@/lib/action-meta';
import { getFeedTypeLabel } from '@/utils/feed-type-label';
import type { ActionData } from '@/pages/inspection/components/inspection-form/schema';
import { ActionType, varroaLoad } from 'shared-schemas';
import type { TFunction } from 'i18next';
import type {
  BulkInspectionPayload,
  BulkQueenPayload,
  StagedItem,
} from './types';

interface StagedQueueProps {
  items: StagedItem[];
  onRemove: (id: string) => void;
  onUpdateAction: (id: string, action: ActionData) => void;
}

const kindBadgeVariant = (kind: StagedItem['kind']) => {
  switch (kind) {
    case 'action':
      return 'secondary' as const;
    case 'inspection':
      return 'default' as const;
    case 'queen':
      return 'outline' as const;
  }
};

const truncate = (text: string, max: number) =>
  text.length > max ? `${text.slice(0, max)}…` : text;

const formatActionDetails = (action: ActionData, t: TFunction): string => {
  const parts: string[] = [];
  switch (action.type) {
    case 'FEEDING':
      if (action.feedType) parts.push(getFeedTypeLabel(action.feedType));
      parts.push(`${action.quantity} ${action.unit}`);
      if (action.concentration) parts.push(`(${action.concentration})`);
      break;
    case 'TREATMENT':
      if (action.treatmentType) parts.push(action.treatmentType);
      if (action.amount != null) parts.push(`${action.amount} ${action.unit}`);
      break;
    case 'FRAME':
      parts.push(
        action.frames < 0
          ? t('common:timeline.actionLabel.removedFrames', {
              count: Math.abs(action.frames),
            })
          : t('common:timeline.actionLabel.addedFrames', {
              count: action.frames,
            }),
      );
      break;
    case 'NOTE':
      parts.push(truncate(action.notes || '', 50));
      break;
    case 'MAINTENANCE':
      parts.push(
        t(
          action.status === 'REPLACED'
            ? 'common:timeline.actionLabel.replaced'
            : 'common:timeline.actionLabel.cleaned',
          { component: maintenanceComponentLabel(action.component, t) },
        ),
      );
      break;
    case 'VARROA_COUNT': {
      const load = varroaLoad(action);
      parts.push(varroaMethodLabel(action.method, t));
      parts.push(
        load
          ? formatVarroaLoad(load, t)
          : t('common:varroa.mitesCount', { count: action.mites }),
      );
      break;
    }
  }
  return parts.filter(Boolean).join(' · ');
};

const formatInspectionSummary = (
  p: BulkInspectionPayload,
  t: TFunction,
): string => {
  const parts: string[] = [];
  const obs = p.observations;
  if (obs?.strength != null)
    parts.push(t('common:bulkAdd.summary.strength', { value: obs.strength }));
  if (obs?.queenSeen) parts.push(t('common:bulkAdd.summary.queenSeen'));
  if (p.actions?.length)
    parts.push(
      t('common:bulkAdd.summary.actions', { count: p.actions.length }),
    );
  if (p.notes) parts.push(`"${truncate(p.notes, 30)}"`);
  return parts.length
    ? parts.join(' · ')
    : t('common:bulkAdd.summary.inspection');
};

const formatQueenSummary = (q: BulkQueenPayload, t: TFunction): string => {
  const parts: string[] = [t('common:bulkAdd.summary.year', { year: q.year })];
  if (q.color)
    parts.push(
      t(`queen:colors.${q.color.toLowerCase()}`, { defaultValue: q.color }),
    );
  if (q.marking)
    parts.push(t('common:bulkAdd.summary.marking', { marking: q.marking }));
  parts.push(
    t(`queen:status.${q.status.toLowerCase()}`, { defaultValue: q.status }),
  );
  return parts.join(' · ');
};

const itemSummary = (item: StagedItem, t: TFunction): string => {
  if (item.kind === 'action') return formatActionDetails(item.action, t);
  if (item.kind === 'inspection')
    return formatInspectionSummary(item.inspection, t);
  return formatQueenSummary(item.queen, t);
};

/** Action types the queue can edit in place. */
const EDITABLE_TYPES = new Set<string>([
  ActionType.FEEDING,
  ActionType.TREATMENT,
  ActionType.VARROA_COUNT,
  ActionType.FRAME,
  ActionType.MAINTENANCE,
  ActionType.NOTE,
]);

const noOpRemove = () => {
  /* the queue has its own remove button */
};

/**
 * The action's own form, seeded with the staged action. Edits are merged
 * over the original, so fields a form does not show are kept.
 */
const StagedActionEditor = ({
  action,
  onChange,
}: {
  action: ActionData;
  onChange: (action: ActionData) => void;
}) => {
  switch (action.type) {
    case 'FEEDING':
      return (
        <FeedingForm
          action={action}
          onSave={updated =>
            onChange({ ...action, ...updated, type: action.type })
          }
          onRemove={noOpRemove}
        />
      );
    case 'TREATMENT':
      return (
        <TreatmentForm
          action={action}
          onSave={updated =>
            onChange({ ...action, ...updated, type: action.type })
          }
          onRemove={noOpRemove}
        />
      );
    case 'FRAME':
      return (
        <FramesForm
          action={action}
          onSave={updated =>
            onChange({ ...action, ...updated, type: action.type })
          }
          onRemove={noOpRemove}
        />
      );
    case 'MAINTENANCE':
      return (
        <MaintenanceForm
          action={action}
          onSave={updated =>
            onChange({ ...action, ...updated, type: action.type })
          }
          onRemove={noOpRemove}
        />
      );
    case 'VARROA_COUNT':
      return (
        <VarroaCountForm
          action={action}
          onSave={updated =>
            onChange({ ...action, ...updated, type: action.type })
          }
          onRemove={noOpRemove}
        />
      );
    case 'NOTE':
      // NoteForm reads the staged note from the form context.
      return (
        <NoteForm
          onSave={updated =>
            onChange({ ...action, ...updated, type: action.type })
          }
          onRemove={noOpRemove}
        />
      );
    default:
      return null;
  }
};

export const StagedQueue: React.FC<StagedQueueProps> = ({
  items,
  onRemove,
  onUpdateAction,
}) => {
  const { t } = useTranslation('common');
  const { formatDate } = useDateFormat();
  const [editingId, setEditingId] = useState<string | null>(null);
  const editingItem = items.find(i => i.id === editingId);
  const kindLabel = (kind: StagedItem['kind']) => t(`bulkAdd.kind.${kind}`);

  const editMethods = useForm<{ actions: ActionData[] }>({
    defaultValues: { actions: [] },
  });

  const handleStartEdit = (item: StagedItem) => {
    if (item.kind !== 'action') return;
    editMethods.setValue('actions', [item.action]);
    setEditingId(item.id);
  };

  const handleSaveEdit = () => {
    if (!editingItem || editingItem.kind !== 'action') return;
    const edited = editMethods.getValues('actions');
    if (edited.length > 0) {
      onUpdateAction(editingItem.id, edited[0]);
    }
    setEditingId(null);
  };

  return (
    <>
      <div className="divide-y rounded-md border bg-card">
        {items.map(item => (
          <div
            key={item.id}
            className="flex items-start justify-between gap-2 px-3 py-2.5 hover:bg-accent/40 transition-colors first:rounded-t-md last:rounded-b-md"
          >
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center gap-2">
                <span className="truncate font-medium text-sm">
                  {item.hiveName}
                </span>
                <Badge
                  variant={kindBadgeVariant(item.kind)}
                  className="shrink-0 text-xs"
                >
                  {kindLabel(item.kind)}
                  {item.kind === 'action' &&
                    ` · ${t(getActionMeta(item.action.type).labelKey)}`}
                </Badge>
              </div>
              <div className="truncate text-xs text-muted-foreground">
                {itemSummary(item, t)}
              </div>
              {item.kind === 'action' &&
                'notes' in item.action &&
                item.action.notes && (
                  <div className="truncate text-xs italic text-muted-foreground">
                    {item.action.notes}
                  </div>
                )}
              <div className="text-xs text-muted-foreground">
                {formatDate(item.date)}
              </div>
            </div>
            <div className="flex shrink-0 gap-0.5">
              {item.kind === 'action' &&
                EDITABLE_TYPES.has(item.action.type) && (
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="size-7"
                    onClick={() => handleStartEdit(item)}
                    aria-label={t('actions.edit')}
                  >
                    <Edit2 className="size-3.5" />
                  </Button>
                )}
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="size-7"
                onClick={() => onRemove(item.id)}
                aria-label={t('actions.remove')}
              >
                <Trash2 className="size-3.5 text-destructive" />
              </Button>
            </div>
          </div>
        ))}
      </div>

      <Dialog
        open={!!editingItem}
        onOpenChange={open => !open && setEditingId(null)}
      >
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t('bulkAdd.edit.title')}</DialogTitle>
          </DialogHeader>
          {editingItem && editingItem.kind === 'action' && (
            <FormProvider {...editMethods}>
              <form
                onSubmit={e => {
                  e.preventDefault();
                  handleSaveEdit();
                }}
              >
                <div className="space-y-6">
                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <Label>{t('bulkAdd.edit.hive')}</Label>
                      <Input value={editingItem.hiveName} disabled />
                    </div>
                    <div>
                      <Label>{t('bulkAdd.edit.type')}</Label>
                      <Input
                        value={t(
                          getActionMeta(editingItem.action.type).labelKey,
                        )}
                        disabled
                      />
                    </div>
                    <div>
                      <Label>{t('bulkAdd.edit.date')}</Label>
                      <Input value={formatDate(editingItem.date)} disabled />
                    </div>
                  </div>
                  <StagedActionEditor
                    action={editingItem.action}
                    onChange={updated =>
                      editMethods.setValue('actions', [updated])
                    }
                  />
                  <DialogFooter>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setEditingId(null)}
                    >
                      <X className="size-4" />
                      {t('bulkAdd.edit.cancel')}
                    </Button>
                    <Button type="submit">
                      <Check className="size-4" />
                      {t('bulkAdd.edit.save')}
                    </Button>
                  </DialogFooter>
                </div>
              </form>
            </FormProvider>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};
