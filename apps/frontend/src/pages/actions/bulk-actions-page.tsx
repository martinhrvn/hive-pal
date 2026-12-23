import { Activity, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { BulkInspectionWorkspace } from '@/pages/inspection/bulk-sheet/bulk-inspection-workspace';
import { QueueWorkspace } from './bulk/queue-workspace';
import type { BulkTab, QueueTab } from './bulk/types';

const TABS: readonly BulkTab[] = ['action', 'inspection', 'queen'];

const isBulkTab = (value: string | null): value is BulkTab =>
  TABS.includes(value as BulkTab);

export const BulkActionsPage = () => {
  const { t } = useTranslation('common');
  const [searchParams, setSearchParams] = useSearchParams();

  // The tab lives in the URL so other pages can link straight to the sheet.
  const tabParam = searchParams.get('tab');
  const tab: BulkTab = isBulkTab(tabParam) ? tabParam : 'action';
  const isInspection = tab === 'inspection';

  // While the sheet is open, the queue stays on the builder it was showing.
  const [lastQueueTab, setLastQueueTab] = useState<QueueTab>(
    isInspection ? 'action' : tab,
  );
  const queueTab: QueueTab = isInspection ? lastQueueTab : tab;

  const handleTabChange = (next: string) => {
    if (!isBulkTab(next)) return;
    if (next !== 'inspection') setLastQueueTab(next);
    setSearchParams(
      prev => {
        const params = new URLSearchParams(prev);
        params.set('tab', next);
        return params;
      },
      { replace: true },
    );
  };

  return (
    <div className="w-full min-w-0 px-4 py-6 lg:px-8">
      <Tabs value={tab} onValueChange={handleTabChange}>
        <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              {t('bulkAdd.title')}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {isInspection
                ? t('bulkAdd.subtitleInspection')
                : t('bulkAdd.subtitle')}
            </p>
          </div>
          <TabsList className="grid grid-cols-3">
            <TabsTrigger value="action">
              {t('bulkAdd.tabs.actions')}
            </TabsTrigger>
            <TabsTrigger value="inspection">
              {t('bulkAdd.tabs.inspections')}
            </TabsTrigger>
            <TabsTrigger value="queen">{t('bulkAdd.tabs.queens')}</TabsTrigger>
          </TabsList>
        </header>

        {/* Hidden, not unmounted: the queue and hive selection survive a
            visit to the inspection sheet. */}
        <Activity mode={isInspection ? 'hidden' : 'visible'}>
          <TabsContent value={queueTab} forceMount className="mt-0">
            <QueueWorkspace tab={queueTab} />
          </TabsContent>
        </Activity>
        <TabsContent value="inspection" className="mt-0">
          <BulkInspectionWorkspace />
        </TabsContent>
      </Tabs>
    </div>
  );
};
