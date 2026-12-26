import { useEffect, useMemo } from 'react';
import { isAxiosError } from 'axios';
import { Home, MapPin } from 'lucide-react';
import { type ApiaryResponse, resolveVarroaSettings } from 'shared-schemas';
import { Link, useParams, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useApiary } from '@/api/hooks';
import {
  EmptyState,
  InlineEmptyState,
} from '@/components/dashboard/empty-state';
import { LoadErrorState } from '@/components/dashboard/load-error-state';
import {
  MainContent,
  PageAside,
  PageGrid,
} from '@/components/layout/page-grid-layout';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useApiaryStore } from '@/hooks/use-apiary';
import { useApiaryPermission } from '@/hooks/useApiaryPermission';
import { ApiaryActionSidebar, HivesLayout } from './components';
import { ApiaryDetailSkeleton } from './components/apiary-detail-skeleton';
import { ApiaryMap } from './components/apiary-map';
import { ApiaryOverview } from './components/apiary-overview';
import { ApiarySeasons } from './components/apiary-seasons';
import { ApiaryVarroaOverview } from './components/apiary-varroa-overview';
import { ApiaryVarroaSettings } from './components/apiary-varroa-settings';
import { SharingTab } from './components/sharing-tab';

const TABS = ['overview', 'hives', 'location', 'varroa'];
const OWNER_TABS = [...TABS, 'seasons', 'sharing'];

const ApiaryNotFound = () => {
  const { t } = useTranslation('apiary');
  return (
    <EmptyState
      icon={<Home />}
      title={t('detail.notFound')}
      description={t('detail.notFoundDescription')}
    >
      <Button asChild>
        <Link to="/apiaries">{t('detail.backToList')}</Link>
      </Button>
    </EmptyState>
  );
};

const LocationTab = ({
  apiary,
  canEdit,
}: {
  apiary: ApiaryResponse;
  canEdit: boolean;
}) => {
  const { t } = useTranslation('apiary');
  if (apiary.latitude != null && apiary.longitude != null) {
    return (
      <ApiaryMap latitude={apiary.latitude} longitude={apiary.longitude} />
    );
  }
  return (
    <InlineEmptyState icon={<MapPin />} message={t('detail.noCoordinates')}>
      {canEdit && (
        <Button asChild>
          <Link to={`/apiaries/${apiary.id}/edit`}>
            {t('detail.addLocation')}
          </Link>
        </Button>
      )}
    </InlineEmptyState>
  );
};

const ApiaryTabs = ({ apiary }: { apiary: ApiaryResponse }) => {
  const { t } = useTranslation('apiary');
  const [searchParams, setSearchParams] = useSearchParams();
  const { isOwner, canEdit } = useApiaryPermission(apiary.id);

  const tabs = isOwner ? OWNER_TABS : TABS;
  const tabParam = searchParams.get('tab') ?? '';
  const currentTab = tabs.includes(tabParam) ? tabParam : 'overview';

  const varroaSettings = useMemo(
    () => resolveVarroaSettings(apiary.settings?.varroa),
    [apiary.settings?.varroa],
  );

  const handleTabChange = (newTab: string) => {
    const next = new URLSearchParams(searchParams);
    next.set('tab', newTab);
    setSearchParams(next);
  };

  return (
    <Tabs value={currentTab} onValueChange={handleTabChange} className="gap-4">
      {/* Six tabs do not fit a phone: scroll them instead of the page. */}
      <div className="overflow-x-auto">
        <TabsList>
          {tabs.map(tab => (
            <TabsTrigger key={tab} value={tab}>
              {t(`detail.tabs.${tab}`)}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>

      <TabsContent value="overview">
        <ApiaryOverview apiary={apiary} />
      </TabsContent>
      <TabsContent value="hives">
        <HivesLayout
          apiaryId={apiary.id}
          inspectionType={apiary.settings?.inspectionType ?? 'data_driven'}
        />
      </TabsContent>
      <TabsContent value="location">
        <LocationTab apiary={apiary} canEdit={canEdit} />
      </TabsContent>
      <TabsContent value="varroa" className="space-y-6">
        <ApiaryVarroaOverview apiaryId={apiary.id} settings={varroaSettings} />
        {isOwner && <ApiaryVarroaSettings apiary={apiary} />}
      </TabsContent>
      {isOwner && (
        <>
          <TabsContent value="seasons">
            <ApiarySeasons apiary={apiary} />
          </TabsContent>
          <TabsContent value="sharing">
            <SharingTab apiaryId={apiary.id} />
          </TabsContent>
        </>
      )}
    </Tabs>
  );
};

export const ApiaryDetailPage = () => {
  const { t } = useTranslation('apiary');
  const { id = '' } = useParams<{ id: string }>();
  const setActiveApiaryId = useApiaryStore(state => state.setActiveApiaryId);
  const { data: apiary, isPending, error, refetch } = useApiary(id);

  useEffect(() => {
    if (id) setActiveApiaryId(id);
  }, [id, setActiveApiaryId]);

  if (isPending) return <ApiaryDetailSkeleton />;

  if (!apiary) {
    const isMissing = isAxiosError(error) && error.response?.status === 404;
    return isMissing ? (
      <ApiaryNotFound />
    ) : (
      <LoadErrorState
        title={t('detail.loadFailed')}
        onRetry={() => void refetch()}
      />
    );
  }

  return (
    <PageGrid>
      <MainContent>
        <div className="space-y-6">
          <div className="space-y-2">
            <h1 className="text-2xl font-bold">{apiary.name}</h1>
            <p className="text-muted-foreground">
              {apiary.location || t('detail.noLocationSpecified')}
            </p>
          </div>
          <ApiaryTabs apiary={apiary} />
        </div>
      </MainContent>
      <PageAside>
        <ApiaryActionSidebar
          apiaryId={apiary.id}
          onRefreshData={() => void refetch()}
        />
      </PageAside>
    </PageGrid>
  );
};
