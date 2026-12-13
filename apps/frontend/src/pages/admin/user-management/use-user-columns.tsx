import { useMemo } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import type { AdminUserWithStats } from 'shared-schemas';
import type { DataTableColumn } from '@/components/data-table';
import { StatusPill } from '@/components/common/status-pill';
import { CountryLabel } from '@/components/common/country-label';
import { RolePill, UserStatusPill } from './user-pills';
import { UserApiariesHoverCard } from './user-apiaries-hover-card';
import { Eye } from 'lucide-react';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import {
  UserActionsMenu,
  type UserAction,
  type UserMenuTarget,
} from './user-actions-menu';
import { DateCell } from './date-cell';

/** Column definitions for the admin users table. */
export function useUserColumns(
  currentUserId: string | undefined,
  onAction: (action: UserAction, user: UserMenuTarget) => void,
): DataTableColumn<AdminUserWithStats>[] {
  const { t } = useTranslation('admin');
  return useMemo(
    () => [
      {
        id: 'user',
        header: t('users.table.user'),
        enableHiding: false,
        // Sorted by the server; see SORT_BY_COLUMN in the page.
        enableSorting: true,
        cell: ({ row: user }) => (
          <div className="flex min-w-0 flex-col">
            <Link
              to={`/admin/users/${user.id}`}
              className="truncate font-medium hover:underline"
            >
              {user.name || user.email}
            </Link>
            <span className="truncate text-sm text-muted-foreground">
              {user.email}
            </span>
          </div>
        ),
      },
      {
        id: 'role',
        header: t('table.role'),
        cell: ({ row: user }) => (
          <div className="flex items-center gap-1.5">
            <RolePill role={user.role} />
            {user.id === currentUserId && (
              <StatusPill size="sm">{t('users.you')}</StatusPill>
            )}
          </div>
        ),
      },
      {
        id: 'status',
        header: t('table.status'),
        cell: ({ row: user }) => <UserStatusPill user={user} />,
      },
      {
        id: 'country',
        header: t('table.country'),
        // Sorted by the server; see SORT_BY_COLUMN in the page.
        enableSorting: true,
        meta: { cellClassName: 'whitespace-nowrap text-muted-foreground' },
        cell: ({ row: user }) =>
          user.country ? (
            <CountryLabel code={user.country} />
          ) : (
            t('status.dash')
          ),
      },
      {
        id: 'apiaries',
        header: t('table.apiaries'),
        meta: { align: 'right' },
        cell: ({ row: user }) =>
          user.stats.apiariesCount > 0 ? (
            <UserApiariesHoverCard user={user} />
          ) : (
            0
          ),
      },
      {
        id: 'hives',
        header: t('table.hives'),
        meta: { align: 'right' },
        cell: ({ row: user }) => user.stats.hivesCount,
      },
      {
        id: 'inspections',
        header: t('table.inspections'),
        meta: { align: 'right' },
        cell: ({ row: user }) => user.stats.inspectionsCount,
      },
      {
        id: 'lastLogin',
        header: t('users.table.lastLogin'),
        enableSorting: true,
        sortDescFirst: true,
        meta: { cellClassName: 'whitespace-nowrap text-muted-foreground' },
        cell: ({ row: user }) => (
          <DateCell
            value={user.lastLoginAt}
            withTime
            fallback={t('users.table.never')}
          />
        ),
      },
      {
        id: 'lastActivity',
        header: t('table.lastActivity'),
        meta: {
          defaultHidden: true,
          cellClassName: 'whitespace-nowrap text-muted-foreground',
        },
        cell: ({ row: user }) => (
          <DateCell value={user.stats.lastActivityDate} />
        ),
      },
      {
        id: 'created',
        header: t('table.created'),
        enableSorting: true,
        sortDescFirst: true,
        meta: { cellClassName: 'whitespace-nowrap text-muted-foreground' },
        cell: ({ row: user }) => <DateCell value={user.createdAt} />,
      },
      {
        id: 'actions',
        header: <span className="sr-only">{t('table.actions')}</span>,
        enableHiding: false,
        meta: {
          menuLabel: t('table.actions'),
          cellClassName: 'w-10 text-right',
        },
        cell: ({ row: user }) => (
          <UserActionsMenu
            user={user}
            isSelf={user.id === currentUserId}
            onSelect={onAction}
          >
            <DropdownMenuItem asChild>
              <Link to={`/admin/users/${user.id}`}>
                <Eye aria-hidden />
                {t('users.actions.view')}
              </Link>
            </DropdownMenuItem>
          </UserActionsMenu>
        ),
      },
    ],
    [t, currentUserId, onAction],
  );
}
