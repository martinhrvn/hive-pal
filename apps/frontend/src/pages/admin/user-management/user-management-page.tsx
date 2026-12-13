import { useEffect, useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { SearchX, UserPlus } from 'lucide-react';
import { useAuth } from '@/context/auth-context';
import {
  useAdminUserCapabilities,
  useAdminUsers,
  useCreateUser,
} from '@/api/hooks/useAdminUsers';
import {
  ColumnVisibilityMenu,
  DataTable,
  useDataTable,
  type SortingState,
} from '@/components/data-table';
import type { AdminUserSort } from 'shared-schemas';
import { EmptyState } from '@/components/dashboard/empty-state';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { CreateUserDialog } from './create-user-dialog';
import { UsersToolbar } from './users-toolbar';
import { useUserColumns } from './use-user-columns';
import { useUserActions } from './use-user-actions';
import { USERS_PAGE_SIZE, useUserListParams } from './use-user-list-params';

/** Table column id → the API's sort field, and back. */
const SORT_BY_COLUMN: Record<string, AdminUserSort> = {
  user: 'email',
  lastLogin: 'lastLoginAt',
  created: 'createdAt',
  country: 'country',
};
const COLUMN_BY_SORT: Record<AdminUserSort, string> = {
  email: 'user',
  lastLoginAt: 'lastLogin',
  createdAt: 'created',
  country: 'country',
};

export default function UserManagementPage() {
  const { t } = useTranslation('admin');
  const { user: currentUser } = useAuth();
  const { filters, setFilters, hasFilters } = useUserListParams();
  const [createOpen, setCreateOpen] = useState(false);

  const { data, isLoading, isError, isPlaceholderData } = useAdminUsers({
    search: filters.search.trim() || undefined,
    role: filters.role,
    status: filters.status,
    country: filters.country,
    sort: filters.sort,
    order: filters.order,
    page: filters.page,
    pageSize: USERS_PAGE_SIZE,
  });
  const { data: capabilities } = useAdminUserCapabilities();
  const createUser = useCreateUser();

  const { openAction, dialogs } = useUserActions();
  const columns = useUserColumns(currentUser?.id, openAction);
  // The server sorts and paginates: sort and page live in the URL and the
  // table only reflects them.
  const sorting = useMemo<SortingState>(
    () =>
      filters.sort
        ? [{ id: COLUMN_BY_SORT[filters.sort], desc: filters.order !== 'asc' }]
        : [],
    [filters.sort, filters.order],
  );
  const table = useDataTable({
    data: data?.items,
    columns,
    getRowId: user => user.id,
    features: {
      sorting: true,
      pagination: { pageSize: USERS_PAGE_SIZE },
      columnVisibility: 'admin-users',
    },
    manualSorting: true,
    manualPagination: true,
    rowCount: data?.total,
    state: {
      sorting,
      pagination: { pageIndex: filters.page - 1, pageSize: USERS_PAGE_SIZE },
    },
    onSortingChange: ([sort]) =>
      setFilters({
        sort: sort && SORT_BY_COLUMN[sort.id],
        order: sort && (sort.desc ? 'desc' : 'asc'),
      }),
    onPaginationChange: ({ pageIndex }) => setFilters({ page: pageIndex + 1 }),
  });

  const lastPage = data
    ? Math.max(1, Math.ceil(data.total / data.pageSize))
    : 1;

  // A stale ?page= (or deleting the last row of the last page) would otherwise
  // show an empty list with no pager to get back.
  useEffect(() => {
    if (data && filters.page > lastPage) setFilters({ page: lastPage });
  }, [data, filters.page, lastPage, setFilters]);

  return (
    <div className="container mx-auto space-y-8 py-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold">{t('title')}</h1>
          <p className="text-muted-foreground">{t('description')}</p>
          {capabilities && !capabilities.registrationEnabled && (
            <p
              className="text-sm text-muted-foreground"
              data-test="registration-closed-note"
            >
              {t('users.registrationClosed')}
            </p>
          )}
        </div>
        <Button
          onClick={() => setCreateOpen(true)}
          data-test="create-user-open"
        >
          <UserPlus className="size-4" aria-hidden />
          {t('users.createButton')}
        </Button>
      </header>

      <UsersToolbar filters={filters} onFiltersChange={setFilters}>
        <ColumnVisibilityMenu table={table} />
      </UsersToolbar>

      {isError && (
        <Alert variant="destructive">
          <AlertDescription>{t('messages.failedToFetch')}</AlertDescription>
        </Alert>
      )}

      {!isError && (
        <div
          className={cn(
            'transition-opacity',
            isPlaceholderData && 'opacity-60',
          )}
          aria-busy={isPlaceholderData}
          data-test="users-table"
        >
          <DataTable
            table={table}
            showToolbar={false}
            isLoading={isLoading}
            footer={
              data && (
                <p className="text-sm text-muted-foreground tabular-nums">
                  {t('users.count', { count: data.total })}
                </p>
              )
            }
            emptyState={
              <EmptyState
                icon={<SearchX />}
                title={t(hasFilters ? 'users.empty.title' : 'messages.noUsers')}
                description={t(
                  hasFilters
                    ? 'users.empty.description'
                    : 'users.empty.noUsers',
                )}
              >
                {hasFilters && (
                  <Button
                    variant="outline"
                    onClick={() =>
                      setFilters({
                        search: '',
                        role: undefined,
                        status: undefined,
                        country: undefined,
                      })
                    }
                  >
                    {t('users.empty.clear')}
                  </Button>
                )}
              </EmptyState>
            }
          />
        </div>
      )}

      {dialogs}

      <CreateUserDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        mailEnabled={capabilities?.mailEnabled ?? false}
        onCreate={createUser.mutateAsync}
      />
    </div>
  );
}
