import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { PencilIcon, PlusCircle, TrashIcon } from 'lucide-react';
import { toast } from 'sonner';

import {
  ActionSidebarContainer,
  ActionSidebarGroup,
  DataOptionsSection,
  MenuItemButton,
  MenuItemLink,
} from '@/components/sidebar';
import { RefreshButton } from '@/components/sidebar/refresh-button';
import { DeleteConfirmDialog } from '@/components/common/delete-confirm-dialog';
import { useDeleteDialog } from '@/hooks/useDeleteDialog';
import { SidebarMenuItem } from '@/components/ui/sidebar';
import { QuickAddMenu } from '@/components/quick-add-menu';
import { useDeleteApiary } from '@/api/hooks/useApiaries';
import { useApiaryPermission } from '@/hooks/useApiaryPermission';

interface ApiaryActionSidebarProps {
  /** Left out on the apiary list, which has no single apiary to manage. */
  apiaryId?: string;
  onRefreshData: () => void;
}

export const ApiaryActionSidebar = ({
  apiaryId,
  onRefreshData,
}: ApiaryActionSidebarProps) => {
  const { t } = useTranslation(['apiary', 'common']);
  const navigate = useNavigate();
  const { canEdit, isOwner } = useApiaryPermission(apiaryId);
  const deleteApiary = useDeleteApiary();

  const deleteDialog = useDeleteDialog(
    () => {
      if (!apiaryId) throw new Error('Apiary ID is required');
      return deleteApiary.mutateAsync(apiaryId, {
        onError: () => toast.error(t('apiary:manage.deleteFailed')),
      });
    },
    () => navigate('/apiaries'),
  );

  return (
    <ActionSidebarContainer>
      <ActionSidebarGroup title={t('common:actions.actions')}>
        {canEdit && (
          <MenuItemLink
            icon={<PlusCircle />}
            label={t('apiary:create.button')}
            to="/apiaries/create"
          />
        )}
        {canEdit && apiaryId && (
          <SidebarMenuItem>
            <QuickAddMenu apiaryId={apiaryId} variant="sidebar" />
          </SidebarMenuItem>
        )}
        <RefreshButton
          onRefresh={onRefreshData}
          i18nNamespace="apiary"
          label={t('apiary:actions.refreshData')}
        />
      </ActionSidebarGroup>

      {canEdit && apiaryId && (
        <ActionSidebarGroup title={t('apiary:manage.title')}>
          <MenuItemLink
            icon={<PencilIcon />}
            label={t('apiary:edit.title')}
            to={`/apiaries/${apiaryId}/edit`}
          />
          {/* Editors can change a shared apiary; only its owner can delete it. */}
          {isOwner && (
            <MenuItemButton
              icon={<TrashIcon />}
              label={t('apiary:manage.deleteApiary')}
              onClick={deleteDialog.open}
            />
          )}
        </ActionSidebarGroup>
      )}

      <DataOptionsSection i18nNamespace="apiary" />

      <DeleteConfirmDialog
        open={deleteDialog.isOpen}
        onOpenChange={open => !open && deleteDialog.close()}
        onConfirm={deleteDialog.handleDelete}
        isPending={deleteDialog.isPending}
        title={t('apiary:manage.deleteApiary')}
        description={t('apiary:manage.deleteApiaryConfirmation')}
      />
    </ActionSidebarContainer>
  );
};
