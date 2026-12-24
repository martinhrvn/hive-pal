import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { CalendarIcon, ChevronRight, Inbox, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { useHives } from '@/api/hooks/useHives';
import { useCreateAction } from '@/api/hooks/useActions';
import { useCreateQueen } from '@/api/hooks/useQueens';
import { useDateFormat } from '@/hooks/use-date-format';
import {
  type ActionData,
  hasTreatmentEndingBeforeStart,
} from '@/pages/inspection/components/inspection-form/schema';
import { trackEvent } from '@/lib/analytics';
import { ActionBuilder, type BuilderHandle } from './action-builder';
import { HivePicker } from './hive-picker';
import { QueenBuilder } from './queen-builder';
import { StagedQueue } from './staged-queue';
import { submitStagedItems } from './submit-staged-items';
import type { QueueTab, StagedItem } from './types';

interface QueueWorkspaceProps {
  tab: QueueTab;
}

/**
 * Actions and queens: pick a date and hives, build one entry, stage a copy of
 * it per hive in the queue, then submit the queue in one go.
 */
export const QueueWorkspace = ({ tab }: QueueWorkspaceProps) => {
  const { t } = useTranslation(['common', 'inspection']);
  const { formatDate, weekStartsOn } = useDateFormat();
  const [selectedHives, setSelectedHives] = useState<Set<string>>(
    () => new Set(),
  );
  const [date, setDate] = useState<Date>(() => new Date());
  const [stagedItems, setStagedItems] = useState<StagedItem[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const builderRef = useRef<BuilderHandle>(null);

  const { data: hives = [], isLoading: hivesLoading } = useHives();
  const { mutateAsync: createAction } = useCreateAction();
  const { mutateAsync: createQueen } = useCreateQueen();

  const selectedCount = hives.filter(h => selectedHives.has(h.id)).length;

  const handleAddToQueue = () => {
    const selected = hives
      .filter(h => selectedHives.has(h.id))
      .map(h => ({ id: h.id, name: h.name }));
    if (selected.length === 0) {
      toast.error(t('bulkAdd.errors.noHives'));
      return;
    }

    const built = builderRef.current?.buildItems(selected, date) ?? [];
    if (built.length === 0) {
      toast.error(
        tab === 'action'
          ? t('bulkAdd.errors.emptyAction')
          : t('bulkAdd.errors.emptyQueen'),
      );
      return;
    }
    const actions = built.flatMap(item =>
      item.kind === 'action' ? [item.action] : [],
    );
    if (hasTreatmentEndingBeforeStart(actions, date)) {
      toast.error(
        t('inspection:form.actions.treatment_section.endBeforeStart'),
      );
      return;
    }
    setStagedItems(prev => [...prev, ...built]);
    builderRef.current?.reset();
    toast.success(
      t(
        built.length === 1
          ? 'bulkAdd.toast.addedOne'
          : 'bulkAdd.toast.addedMany',
        { count: built.length },
      ),
    );
  };

  const handleRemoveItem = (id: string) => {
    setStagedItems(prev => prev.filter(i => i.id !== id));
  };

  const handleUpdateAction = (id: string, action: ActionData) => {
    setStagedItems(prev =>
      prev.map(item =>
        item.id === id && item.kind === 'action' ? { ...item, action } : item,
      ),
    );
    toast.success(t('bulkAdd.toast.actionUpdated'));
  };

  const successMessage = (
    counts: { action: number; queen: number },
    created: number,
  ) => {
    const parts: string[] = [];
    if (counts.action) {
      parts.push(
        t(
          counts.action === 1
            ? 'bulkAdd.toast.breakdown.actionOne'
            : 'bulkAdd.toast.breakdown.actionMany',
          { count: counts.action },
        ),
      );
    }
    if (counts.queen) {
      parts.push(
        t(
          counts.queen === 1
            ? 'bulkAdd.toast.breakdown.queenOne'
            : 'bulkAdd.toast.breakdown.queenMany',
          { count: counts.queen },
        ),
      );
    }
    return t(
      created === 1 ? 'bulkAdd.toast.createdOne' : 'bulkAdd.toast.createdMany',
      { count: created, breakdown: parts.join(', ') },
    );
  };

  const handleSubmit = async () => {
    if (stagedItems.length === 0) {
      toast.error(t('bulkAdd.errors.noItems'));
      return;
    }
    setIsSubmitting(true);
    try {
      const { counts, failedIds, succeededIds } = await submitStagedItems(
        stagedItems,
        { createAction, createQueen },
      );
      if (failedIds.length === 0) {
        toast.success(successMessage(counts, succeededIds.length));
        setStagedItems([]);
      } else {
        toast.error(
          t('bulkAdd.toast.partial', {
            success: succeededIds.length,
            failed: failedIds.length,
          }),
        );
        const failed = new Set(failedIds);
        setStagedItems(prev => prev.filter(i => failed.has(i.id)));
      }

      trackEvent('Bulk Add Submitted', {
        total: stagedItems.length,
        created: succeededIds.length,
        failed: failedIds.length,
        actions: counts.action,
        queens: counts.queen,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const submitLabel = () => {
    if (isSubmitting) return t('bulkAdd.queue.submitting');
    if (stagedItems.length === 0) return t('bulkAdd.queue.submit');
    return t(
      stagedItems.length === 1
        ? 'bulkAdd.queue.submitOne'
        : 'bulkAdd.queue.submitMany',
      { count: stagedItems.length },
    );
  };

  if (hivesLoading) {
    return (
      <div className="py-10 text-sm text-muted-foreground">
        {t('bulkAdd.loading')}
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)_380px]">
      {/* When + Who */}
      <aside className="space-y-6 lg:sticky lg:top-6 lg:self-start">
        <section>
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {t('bulkAdd.sections.when')}
          </h2>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                className="w-full justify-start text-left font-normal"
              >
                <CalendarIcon className="size-4" />
                {formatDate(date)}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={date}
                onSelect={d => d && setDate(d)}
                weekStartsOn={weekStartsOn}
                autoFocus
              />
            </PopoverContent>
          </Popover>
        </section>

        <HivePicker
          hives={hives}
          selected={selectedHives}
          onSelectedChange={setSelectedHives}
        />
      </aside>

      {/* What — builder */}
      <main className="min-w-0 space-y-4">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {t('bulkAdd.sections.what')}
        </h2>
        <div className="rounded-md border bg-card p-4 sm:p-6">
          {tab === 'action' ? (
            <ActionBuilder key="action" ref={builderRef} date={date} />
          ) : (
            <QueenBuilder key="queen" ref={builderRef} defaultDate={date} />
          )}
        </div>

        <div className="sticky bottom-4 z-10 flex items-center justify-between gap-3 rounded-md border bg-background/95 p-3 shadow-sm backdrop-blur supports-[backdrop-filter]:bg-background/80">
          <div className="min-w-0 text-xs text-muted-foreground">
            {selectedCount === 0
              ? t('bulkAdd.selectHivesHint')
              : t(
                  selectedCount === 1
                    ? 'bulkAdd.applyHint'
                    : 'bulkAdd.applyHintPlural',
                  { count: selectedCount, date: formatDate(date) },
                )}
          </div>
          <Button
            onClick={handleAddToQueue}
            disabled={selectedCount === 0}
            data-umami-event="Bulk Add Queue"
            data-umami-event-tab={tab}
          >
            {t(`bulkAdd.addToQueue.${tab}`)}
            <ChevronRight className="size-4" />
          </Button>
        </div>
      </main>

      {/* Queue */}
      <aside className="lg:sticky lg:top-6 lg:self-start">
        <div className="flex max-h-[calc(100vh-3rem)] flex-col rounded-md border bg-card">
          <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold">
                {t('bulkAdd.sections.queue')}
              </h2>
              <span className="rounded-full bg-muted px-2 py-0.5 text-xs tabular-nums text-muted-foreground">
                {stagedItems.length}
              </span>
            </div>
            {stagedItems.length > 0 && (
              <button
                type="button"
                className="rounded-sm text-xs text-muted-foreground outline-none hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                onClick={() => setStagedItems([])}
                disabled={isSubmitting}
              >
                {t('bulkAdd.queue.clear')}
              </button>
            )}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-3">
            {stagedItems.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center px-4 py-10 text-center">
                <Inbox className="mb-3 size-8 text-muted-foreground/50" />
                <p className="text-sm font-medium">
                  {t('bulkAdd.queue.emptyTitle')}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t('bulkAdd.queue.emptyBody')}
                </p>
              </div>
            ) : (
              <StagedQueue
                items={stagedItems}
                onRemove={handleRemoveItem}
                onUpdateAction={handleUpdateAction}
              />
            )}
          </div>

          <div className="border-t p-3">
            <Button
              onClick={handleSubmit}
              disabled={isSubmitting || stagedItems.length === 0}
              className="w-full"
            >
              <Send className="size-4" />
              {submitLabel()}
            </Button>
          </div>
        </div>
      </aside>
    </div>
  );
};
