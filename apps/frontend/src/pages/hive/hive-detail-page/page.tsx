import { useEffect, useState } from 'react';
import { useParams, useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { BoxConfigurator } from './box-configurator';
import { ActionSideBar } from '@/pages/hive/hive-detail-page/action-sidebar.tsx';
import { HiveTimeline } from './hive-timeline';
import { HiveSettings } from './hive-settings';
import { HiveCharts } from './charts';
import { useHive } from '@/api/hooks/useHives';
import { useFeatures } from '@/api/hooks/useFeatures';
import { AssistantChat } from '@/components/assistant/assistant-chat';
import { useBreadcrumbStore } from '@/stores/breadcrumb-store';
import { QueenHistoryTab } from './queen-history-tab';
import { HiveTodos } from './hive-todos';
import {
  DetailAside,
  DetailGrid,
  DetailMain,
} from '@/components/layout/page-grid-layout';
import { Card } from '@/components/ui/card';
import { HiveAttention } from './hive-attention';
import { HiveHeader, HiveHeaderSkeleton } from './hive-header';
import { Button } from '@/components/ui/button';
import { HiveHubHiveCard } from './hivehub-hive-card';

export const HiveDetailPage = () => {
  const { t } = useTranslation(['hive', 'common']);
  const { id: hiveId } = useParams<{ id: string }>();
  const location = useLocation();
  const { data: hive, error, refetch } = useHive(hiveId as string);
  const { data: features } = useFeatures();
  const { setHiveContext, clearContext } = useBreadcrumbStore();
  const [activeTab, setActiveTab] = useState('overview');
  const [assistantInit, setAssistantInit] = useState<{
    threadId?: string;
    prompt?: string;
  }>();

  // Handle a hand-off from the LLM prompt dialog: open the Assistant tab and
  // auto-send the generated prompt into a freshly created thread.
  useEffect(() => {
    const state = location.state as {
      assistantTab?: boolean;
      assistantThreadId?: string;
      assistantPrompt?: string;
    } | null;
    if (state?.assistantTab) {
      setActiveTab('assistant');
      setAssistantInit({
        threadId: state.assistantThreadId,
        prompt: state.assistantPrompt,
      });
      // Clear router state so it doesn't re-trigger on re-render/back nav.
      globalThis.history.replaceState({}, '');
    }
  }, [location.state]);

  // Set breadcrumb context when hive data is loaded
  useEffect(() => {
    if (hive) {
      setHiveContext({
        id: hive.id,
        name: hive.name,
      });
      // Clear any child contexts when navigating to a hive
      clearContext('inspection');
      clearContext('queen');
      clearContext('harvest');
    }

    // Clear hive context on unmount
    return () => {
      setHiveContext(undefined);
    };
  }, [hive, setHiveContext, clearContext]);

  if (!hiveId) return null;

  if (error && !hive) {
    return (
      <Card className="m-4 items-center gap-4 px-6 text-center" role="alert">
        <p className="text-sm text-muted-foreground">{t('detail.error')}</p>
        <Button type="button" variant="outline" onClick={() => refetch()}>
          {t('common:actions.tryAgain')}
        </Button>
      </Card>
    );
  }

  return (
    <DetailGrid>
      <DetailMain>
        <div className="space-y-4 sm:space-y-6">
          {hive ? (
            <>
              <HiveHeader hive={hive} onHiveUpdated={() => refetch()} />
              <HiveAttention hive={hive} />
            </>
          ) : (
            <HiveHeaderSkeleton />
          )}

          <Tabs
            value={activeTab}
            onValueChange={setActiveTab}
            className="gap-4"
          >
            {/* Scrolls sideways on narrow screens instead of wrapping. */}
            <div className="overflow-x-auto">
              <TabsList>
                <TabsTrigger value="overview">
                  {t('detail.tabs.overview')}
                </TabsTrigger>
                <TabsTrigger value="analytics">
                  {t('detail.tabs.analytics')}
                </TabsTrigger>
                <TabsTrigger value="boxes">
                  {t('detail.tabs.boxes')}
                </TabsTrigger>
                <TabsTrigger value="settings">
                  {t('detail.tabs.settings')}
                </TabsTrigger>
                <TabsTrigger value="queens">
                  {t('detail.tabs.queens')}
                </TabsTrigger>
                {features?.aiEnabled && (
                  <TabsTrigger value="assistant">
                    {t('detail.tabs.assistant')}
                  </TabsTrigger>
                )}
              </TabsList>
            </div>

            <TabsContent value="overview">
              <HiveTimeline hiveId={hiveId} apiaryId={hive?.apiaryId} />
            </TabsContent>

            <TabsContent value="analytics">
              <HiveCharts
                hiveId={hiveId}
                inspectionType={hive?.inspectionType ?? 'data_driven'}
                hiveScore={hive?.hiveScore}
              />
            </TabsContent>

            <TabsContent value="boxes">
              <BoxConfigurator hive={hive} />
            </TabsContent>

            <TabsContent value="settings">
              <HiveSettings hive={hive} onHiveUpdated={refetch} />
            </TabsContent>

            <TabsContent value="queens">
              {hive && (
                <QueenHistoryTab
                  hiveId={hive.id}
                  activeQueen={hive.activeQueen}
                />
              )}
            </TabsContent>

            {features?.aiEnabled && (
              <TabsContent value="assistant">
                {hive?.apiaryId && hive?.id && (
                  <AssistantChat
                    key={assistantInit?.threadId ?? 'default'}
                    apiaryId={hive.apiaryId}
                    hiveId={hive.id}
                    threadId={assistantInit?.threadId}
                    initialMessage={assistantInit?.prompt}
                  />
                )}
              </TabsContent>
            )}
          </Tabs>
        </div>
      </DetailMain>

      <DetailAside>
        <HiveTodos hiveId={hiveId} apiaryId={hive?.apiaryId} />
        <ActionSideBar hiveId={hiveId} onRefreshData={refetch} />
        <HiveHubHiveCard hiveId={hiveId} />
      </DetailAside>
    </DetailGrid>
  );
};
