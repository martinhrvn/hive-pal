import { apiClient } from '@/api/client';
import { useApiaryStatistics, useApiaryTrends } from '@/api/hooks/useReports';
import {
  MainContent,
  PageAside,
  PageGrid,
} from '@/components/layout/page-grid-layout';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useApiary } from '@/hooks/use-apiary';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ReportPeriod } from 'shared-schemas';
import { toast } from 'sonner';
import { TreatmentTotalsCard } from './components/treatment-totals-card';
import { FeedingTrendChart } from './components/charts/feeding-trend-chart';
import { HealthTrendChart } from './components/charts/health-trend-chart';
import { HiveScoreTrendChart } from './components/charts/hive-score-trend-chart';
import { HiveBarChart } from './components/charts/hive-bar-chart';
import { ReportsHeader } from './components/reports-header';
import { ReportsSidebar } from './components/reports-sidebar';
import { StatisticsCards } from './components/statistics-cards';
import { HarvestTable } from './components/tables/harvest-table';
import { HiveComparisonTable } from './components/tables/hive-comparison-table';

/** Exports show harvest dates as calendar days, which depend on the zone. */
const getTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

export const ReportsPage = () => {
  const { t } = useTranslation('common');
  const [period, setPeriod] = useState<ReportPeriod>('ytd');
  const [isExporting, setIsExporting] = useState(false);
  const { activeApiaryId, activeApiary } = useApiary();
  const {
    data: statistics,
    isLoading,
    refetch,
  } = useApiaryStatistics(activeApiaryId || undefined, period);
  const { data: trends, isLoading: isTrendsLoading } = useApiaryTrends(
    activeApiaryId || undefined,
    period,
  );

  const handleExportCsv = async () => {
    if (!activeApiaryId) return;

    setIsExporting(true);
    try {
      const response = await apiClient.get(`/api/reports/export/csv`, {
        params: { period, timeZone: getTimeZone() },
        responseType: 'blob',
      });

      const blob = new Blob([response.data], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `apiary-report-${period}-${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);

      toast.success(t('reports.export.success'));
    } catch (error) {
      console.error('CSV export error:', error);
      toast.error(t('reports.export.error'));
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportPdf = async () => {
    if (!activeApiaryId) return;

    setIsExporting(true);
    try {
      const response = await apiClient.get(`/api/reports/export/pdf`, {
        params: { period, timeZone: getTimeZone() },
        responseType: 'blob',
      });

      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `apiary-report-${period}-${new Date().toISOString().split('T')[0]}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);

      toast.success(t('reports.export.success'));
    } catch (error) {
      console.error('PDF export error:', error);
      toast.error(t('reports.export.error'));
    } finally {
      setIsExporting(false);
    }
  };

  const handleRefresh = () => {
    refetch();
  };

  if (!activeApiaryId) {
    return (
      <PageGrid>
        <MainContent>
          <Card>
            <CardContent className="py-8 text-center text-muted-foreground">
              {t('reports.selectApiary')}
            </CardContent>
          </Card>
        </MainContent>
      </PageGrid>
    );
  }

  return (
    <PageGrid>
      <MainContent>
        <div className="space-y-6">
          <ReportsHeader
            period={period}
            onPeriodChange={setPeriod}
            apiaryName={activeApiary?.name}
          />

          <StatisticsCards statistics={statistics} isLoading={isLoading} />

          <Tabs defaultValue="overview">
            <TabsList>
              <TabsTrigger value="overview">
                {t('reports.tabs.overview')}
              </TabsTrigger>
              <TabsTrigger value="charts">
                {t('reports.tabs.charts')}
              </TabsTrigger>
              <TabsTrigger value="trends">
                {t('reports.tabs.trends')}
              </TabsTrigger>
            </TabsList>
            <TabsContent value="overview" className="space-y-6 pt-4">
              <HiveComparisonTable
                statistics={statistics}
                isLoading={isLoading}
              />
              <HarvestTable
                harvests={statistics?.harvests}
                isLoading={isLoading}
              />
            </TabsContent>
            <TabsContent value="charts" className="space-y-6 pt-4">
              <HiveBarChart
                title={t('reports.honeyProduction')}
                description={t('reports.honeyProductionDescription')}
                data={statistics?.honeyProduction.byHive}
                isLoading={isLoading}
                dataKey="amount"
                seriesLabel={t('reports.charts.honeyKg')}
                color="var(--honey)"
              />
              <HiveBarChart
                title={t('reports.feedingTotals')}
                description={t('reports.feedingTotalsDescription')}
                data={statistics?.feedingTotals.byHive}
                isLoading={isLoading}
                dataKey="sugarKg"
                seriesLabel={t('reports.charts.sugarKg')}
                color="var(--chart-1)"
              />
              <TreatmentTotalsCard
                apiaryId={activeApiaryId || undefined}
                period={period}
              />
            </TabsContent>
            <TabsContent value="trends" className="space-y-6 pt-4">
              <Card>
                <CardContent className="pt-6">
                  <h3 className="text-lg font-semibold mb-4">
                    {t('reports.charts.hiveScoreTrends')}
                  </h3>
                  <HiveScoreTrendChart
                    data={trends?.hiveHealthTrends}
                    isLoading={isTrendsLoading}
                  />
                </CardContent>
              </Card>
              <HealthTrendChart
                data={trends?.healthTrends}
                isLoading={isTrendsLoading}
              />
              <FeedingTrendChart
                data={trends?.feedingTrends}
                isLoading={isTrendsLoading}
              />
            </TabsContent>
          </Tabs>
        </div>
      </MainContent>
      <PageAside>
        <ReportsSidebar
          period={period}
          onPeriodChange={setPeriod}
          onExportCsv={handleExportCsv}
          onExportPdf={handleExportPdf}
          onRefresh={handleRefresh}
          isExporting={isExporting}
        />
      </PageAside>
    </PageGrid>
  );
};
