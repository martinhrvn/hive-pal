import React, { useState } from 'react';
import { useNavigate } from 'react-router';
import {
  EditIcon,
  Icon,
  PlusCircle,
  TrashIcon,
  CalendarPlus,
  Smartphone,
  Mic,
  Split,
  Merge,
  Scale,
  Bug,
} from 'lucide-react';
import { bee } from '@lucide/lab';
import { ActionType } from 'shared-schemas';
import { useTranslation } from 'react-i18next';

import { SidebarMenuItem, SidebarMenuButton } from '@/components/ui/sidebar';
import { useHive, useDeleteHive } from '@/api/hooks/useHives';
import { QRCodeDialog } from './qr-code-dialog';
import { LlmPromptDialog } from './llm-prompt-dialog';
import {
  ActionSidebarContainer,
  ActionSidebarGroup,
  MenuItemButton,
  MenuItemLink,
  WeatherForecastSection,
} from '@/components/sidebar';
import { RefreshButton } from '@/components/sidebar/refresh-button';
import { DeleteConfirmDialog } from '@/components/common/delete-confirm-dialog';
import { useDeleteDialog } from '@/hooks/useDeleteDialog';
import { useApiaryPermission } from '@/hooks/useApiaryPermission';
import { SplitWizard } from './split/split-wizard';
import { CombineWizard } from './combine/combine-wizard';
import { DeleteHivePermanently } from './delete-hive-permanently';
import { RecordWeighingDialog } from './record-weighing-dialog';
import { AddActionDialog } from './actions/add-action-dialog';

type ActionSideBarProps = {
  hiveId: string;
  onRefreshData?: () => void;
};

export const ActionSideBar: React.FC<ActionSideBarProps> = ({
  hiveId,
  onRefreshData,
}) => {
  const navigate = useNavigate();
  const { t } = useTranslation(['hive', 'inspection', 'common']);
  const { data: hive } = useHive(hiveId);
  // Permissions follow the hive's own apiary, not the selected one.
  const { canEdit } = useApiaryPermission(hive?.apiaryId);
  const deleteHive = useDeleteHive();
  const [splitOpen, setSplitOpen] = useState(false);
  const [combineOpen, setCombineOpen] = useState(false);
  const canCombine = hive?.status === 'ACTIVE' || hive?.status === 'INACTIVE';
  const [weighingOpen, setWeighingOpen] = useState(false);
  const [varroaOpen, setVarroaOpen] = useState(false);

  const deleteDialog = useDeleteDialog(
    () => {
      // Pass the hive's own apiary so the delete targets the right apiary even
      // in cross-apiary "view all" mode (where the selected apiary may differ).
      return deleteHive.mutateAsync({ id: hiveId, apiaryId: hive?.apiaryId });
    },
    () => navigate(`/apiaries/${hive?.apiaryId}`),
  );

  return (
    <div className="space-y-4">
      <WeatherForecastSection apiaryId={hive?.apiaryId} compact />

      <ActionSidebarContainer>
        <ActionSidebarGroup
          title={t('hive:actions.title', { defaultValue: 'Hive Actions' })}
        >
          {canEdit && (
            <MenuItemLink
              to={`/hives/${hiveId}/inspections/create`}
              icon={<PlusCircle className="size-4" />}
              label={t('inspection:actions.addInspection', {
                defaultValue: 'Add Inspection',
              })}
            />
          )}
          {canEdit && (
            <MenuItemButton
              icon={<Scale className="size-4" />}
              label={t('hive:actions.recordWeighing')}
              onClick={() => setWeighingOpen(true)}
              tooltip={t('hive:actions.recordWeighing')}
              disabled={!hive}
            />
          )}
          {canEdit && (
            <MenuItemButton
              icon={<Bug className="size-4" />}
              label={t('hive:actions.recordVarroaCount')}
              onClick={() => setVarroaOpen(true)}
              tooltip={t('hive:actions.recordVarroaCount')}
              disabled={!hive}
            />
          )}
          {canEdit && (
            <MenuItemLink
              to={`/hives/${hiveId}/inspect/mobile`}
              icon={<Smartphone className="size-4" />}
              label={t('inspection:actions.mobileInspection', {
                defaultValue: 'Mobile Inspection',
              })}
            />
          )}
          {canEdit && (
            <MenuItemLink
              to={`/hives/${hiveId}/inspect/audio`}
              icon={<Mic className="size-4" />}
              label={t('inspection:actions.audioInspection', {
                defaultValue: 'Audio Inspection',
              })}
            />
          )}
          {canEdit && (
            <MenuItemLink
              to="/inspections/schedule"
              icon={<CalendarPlus className="size-4" />}
              label={t('inspection:actions.scheduleInspection', {
                defaultValue: 'Schedule Inspection',
              })}
            />
          )}
          {canEdit && (
            <MenuItemLink
              to={`/hives/${hiveId}/queens/create`}
              icon={<Icon iconNode={bee} className="size-4" />}
              label={t('hive:actions.addQueen', {
                defaultValue: 'Add Queen',
              })}
            />
          )}
          {canEdit && (
            <MenuItemButton
              icon={<Split className="size-4" />}
              label={t('hive:actions.splitColony', {
                defaultValue: 'Split colony',
              })}
              onClick={() => setSplitOpen(true)}
              tooltip={t('hive:actions.splitColony', {
                defaultValue: 'Split colony',
              })}
              disabled={!hive}
            />
          )}
          {canEdit && (
            <MenuItemButton
              icon={<Merge className="size-4" />}
              label={t('hive:actions.combineColony')}
              onClick={() => setCombineOpen(true)}
              tooltip={t('hive:actions.combineColony')}
              disabled={!canCombine}
            />
          )}
          <RefreshButton
            onRefresh={onRefreshData}
            i18nNamespace="hive"
            label={t('hive:actions.refreshData', {
              defaultValue: 'Refresh Data',
            })}
          />
        </ActionSidebarGroup>

        {canEdit && (
          <ActionSidebarGroup
            title={t('hive:manage.title', { defaultValue: 'Manage Hive' })}
          >
            <MenuItemLink
              to={`/hives/${hiveId}/edit`}
              icon={<EditIcon className="size-4" />}
              label={t('hive:edit.title', { defaultValue: 'Edit Hive' })}
            />
            <SidebarMenuItem>
              {hive ? (
                <QRCodeDialog hiveId={hiveId} hiveName={hive.name} />
              ) : (
                <SidebarMenuButton
                  disabled
                  tooltip={t('hive:actions.qr', { defaultValue: 'QR Code' })}
                >
                  <span>
                    {t('hive:actions.qr', { defaultValue: 'QR Code' })}
                  </span>
                </SidebarMenuButton>
              )}
            </SidebarMenuItem>
            <SidebarMenuItem>
              {hive ? (
                <LlmPromptDialog hiveId={hiveId} hiveName={hive.name} />
              ) : (
                <SidebarMenuButton
                  disabled
                  tooltip={t('hive:manage.llmPrompt', {
                    defaultValue: 'LLM Prompt',
                  })}
                >
                  <span>
                    {t('hive:manage.llmPrompt', { defaultValue: 'LLM Prompt' })}
                  </span>
                </SidebarMenuButton>
              )}
            </SidebarMenuItem>
            <MenuItemButton
              icon={<TrashIcon className="size-4" />}
              label={t('hive:manage.removeHive', {
                defaultValue: 'Remove Hive',
              })}
              onClick={deleteDialog.open}
              tooltip={t('hive:manage.removeHive', {
                defaultValue: 'Remove Hive',
              })}
              disabled={!hive}
            />
            {hive && (
              <DeleteHivePermanently
                hiveId={hiveId}
                hiveName={hive.name}
                apiaryId={hive.apiaryId}
              />
            )}
          </ActionSidebarGroup>
        )}

        <DeleteConfirmDialog
          open={deleteDialog.isOpen}
          onOpenChange={open => !open && deleteDialog.close()}
          onConfirm={deleteDialog.handleDelete}
          isPending={deleteDialog.isPending}
          title={t('hive:manage.removeHive', { defaultValue: 'Remove Hive' })}
          description={t('hive:manage.removeHiveConfirmation', {
            defaultValue:
              'Are you sure you want to remove this hive? The hive will be archived and its data removed from active view.',
          })}
          confirmLabel={t('hive:manage.archiveButton')}
          pendingLabel={t('hive:manage.archiving')}
        />
      </ActionSidebarContainer>

      {hive && (
        <SplitWizard hive={hive} open={splitOpen} onOpenChange={setSplitOpen} />
      )}
      {hive && (
        <CombineWizard
          hive={hive}
          open={combineOpen}
          onOpenChange={setCombineOpen}
        />
      )}
      {hive && (
        <RecordWeighingDialog
          hiveId={hiveId}
          apiaryId={hive.apiaryId}
          hiveBoxes={hive.boxes ?? []}
          open={weighingOpen}
          onOpenChange={setWeighingOpen}
        />
      )}
      <AddActionDialog
        hiveId={hiveId}
        open={varroaOpen}
        onOpenChange={setVarroaOpen}
        initialActionType={ActionType.VARROA_COUNT}
      />
    </div>
  );
};
