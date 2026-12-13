import { useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Crown, Plus } from 'lucide-react';
import { useHives, useQueens } from '@/api/hooks';
import { EmptyState } from '@/components/dashboard/empty-state';
import {
  MainContent,
  PageAside,
  PageGrid,
} from '@/components/layout/page-grid-layout';
import {
  ActionSidebarContainer,
  ActionSidebarGroup,
  MenuItemLink,
} from '@/components/sidebar';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useApiaryPermission } from '@/hooks/useApiaryPermission';
import { QUEEN_STATUSES, queenStatusLabelKey } from '@/lib/queen-utils';
import { QueenTable } from './components/queen-table';

const ALL = 'all';

const QueenListEmptyState = ({
  isFiltered,
  onClearFilters,
}: {
  isFiltered: boolean;
  onClearFilters: () => void;
}) => {
  const { t } = useTranslation('queen');
  return isFiltered ? (
    <EmptyState
      icon={<Crown />}
      title={t('list.noMatches.title')}
      description={t('list.noMatches.description')}
    >
      <Button variant="outline" onClick={onClearFilters}>
        {t('list.noMatches.cta')}
      </Button>
    </EmptyState>
  ) : (
    <EmptyState
      icon={<Crown />}
      title={t('list.empty.title')}
      description={t('list.empty.description')}
    >
      <Button asChild>
        <Link to="/queens/create">{t('list.empty.cta')}</Link>
      </Button>
    </EmptyState>
  );
};

const QueenListSidebar = () => {
  const { t } = useTranslation(['queen', 'common']);
  const { canEdit } = useApiaryPermission();
  if (!canEdit) return null;

  return (
    <ActionSidebarContainer>
      <ActionSidebarGroup title={t('common:actions.actions')}>
        <MenuItemLink
          to="/queens/create"
          icon={<Plus />}
          label={t('actions.addQueen')}
        />
      </ActionSidebarGroup>
    </ActionSidebarContainer>
  );
};

export const QueenListPage = () => {
  const { t } = useTranslation('queen');
  const [statusFilter, setStatusFilter] = useState<string>(ALL);
  const [hiveFilter, setHiveFilter] = useState<string>(ALL);

  const { data: hives } = useHives();
  const { data: queens = [], isPending } = useQueens({
    status: statusFilter === ALL ? undefined : statusFilter,
    hiveId: hiveFilter === ALL ? undefined : hiveFilter,
  });

  const clearFilters = () => {
    setStatusFilter(ALL);
    setHiveFilter(ALL);
  };

  return (
    <PageGrid>
      <MainContent>
        <h1 className="mb-4 text-2xl font-semibold">{t('title')}</h1>

        <QueenTable
          queens={queens}
          showHive
          tableId="queens"
          isLoading={isPending}
          emptyState={
            <QueenListEmptyState
              isFiltered={statusFilter !== ALL || hiveFilter !== ALL}
              onClearFilters={clearFilters}
            />
          }
          toolbar={
            <>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger
                  className="w-full sm:w-40"
                  aria-label={t('list.statusFilter')}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>{t('list.allStatuses')}</SelectItem>
                  {QUEEN_STATUSES.map(status => (
                    <SelectItem key={status} value={status}>
                      {t(queenStatusLabelKey(status))}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={hiveFilter} onValueChange={setHiveFilter}>
                <SelectTrigger
                  className="w-full sm:w-48"
                  aria-label={t('list.hiveFilter')}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>{t('list.allHives')}</SelectItem>
                  {hives?.map(hive => (
                    <SelectItem key={hive.id} value={hive.id}>
                      {hive.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </>
          }
        />
      </MainContent>
      <PageAside>
        <QueenListSidebar />
      </PageAside>
    </PageGrid>
  );
};
