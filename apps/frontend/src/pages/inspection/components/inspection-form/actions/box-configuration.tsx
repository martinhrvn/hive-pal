import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Layers, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { ActionType, Box } from 'shared-schemas';
import { BoxStack } from '@/pages/hive/hive-detail-page/box-configurator/BoxStack';
import { BoxConfigPanel } from '@/pages/hive/hive-detail-page/box-configurator/BoxConfigPanel';
import { useBoxLayout } from '@/pages/hive/hive-detail-page/box-configurator/use-box-layout';
import { useFrameSizes } from '@/api/hooks';
import type { BoxConfigurationActionData } from '../schema';

// ─── Types ────────────────────────────────────────────────────────────────────

interface BoxConfigurationFormProps {
  initialBoxes: Box[];
  hiveId?: string;
  onSave: (action: BoxConfigurationActionData) => void;
  onCancel: () => void;
}

interface BoxConfigurationViewProps {
  action: BoxConfigurationActionData;
  onRemove: () => void;
}

// ─── Diff helper ──────────────────────────────────────────────────────────────

function diffBoxes(
  before: Box[],
  after: Box[],
): Pick<
  BoxConfigurationActionData,
  | 'boxesAdded'
  | 'boxesRemoved'
  | 'framesAdded'
  | 'framesRemoved'
  | 'totalBoxes'
  | 'totalFrames'
> {
  const beforeCount = before.length;
  const afterCount = after.length;
  const boxesAdded = Math.max(0, afterCount - beforeCount);
  const boxesRemoved = Math.max(0, beforeCount - afterCount);

  const beforeFrames = before.reduce((s, b) => s + b.frameCount, 0);
  const afterFrames = after.reduce((s, b) => s + b.frameCount, 0);
  const framesAdded = Math.max(0, afterFrames - beforeFrames);
  const framesRemoved = Math.max(0, beforeFrames - afterFrames);

  return {
    boxesAdded,
    boxesRemoved,
    framesAdded,
    framesRemoved,
    totalBoxes: afterCount,
    totalFrames: afterFrames,
  };
}

// ─── Form (inside sheet) ──────────────────────────────────────────────────────

export const BoxConfigurationForm = ({
  initialBoxes,
  hiveId,
  onSave,
  onCancel,
}: BoxConfigurationFormProps) => {
  const { t } = useTranslation(['inspection', 'hive', 'common']);
  const { data: frameSizes = [] } = useFrameSizes();
  const layout = useBoxLayout(initialBoxes, frameSizes);
  const { boxes, selectedBox } = layout;

  const handleConfirm = () => {
    const diff = diffBoxes(initialBoxes, boxes);
    onSave({
      type: ActionType.BOX_CONFIGURATION,
      ...diff,
      updatedBoxes: boxes,
    });
  };

  return (
    <div className="flex flex-col gap-4 h-full">
      {/* Instruction */}
      <p className="text-sm text-muted-foreground">
        {t('inspection:boxConfigAction.instruction')}
      </p>

      <div className="flex flex-col lg:flex-row gap-4 flex-1 min-h-0 overflow-auto">
        {/* Box stack visual */}
        <div className="flex-1 min-w-0">
          <BoxStack
            boxes={boxes}
            selectedBoxId={selectedBox?.id}
            onSelectBox={layout.selectBox}
            onMoveBox={layout.moveBox}
            onRemoveBox={layout.removeBox}
            isEditing={true}
            frameSizes={frameSizes}
            hiveId={hiveId}
          />

          <div className="flex justify-center mt-3">
            <Button
              onClick={layout.addBox}
              variant="outline"
              className="w-full max-w-xs"
              type="button"
            >
              <Plus />
              {t('hive:boxConfigurator.addBox')}
            </Button>
          </div>
        </div>

        {/* Config panel for selected box */}
        {selectedBox && (
          <div ref={layout.panelRef} className="shrink-0 scroll-my-4 lg:w-80">
            <BoxConfigPanel
              box={selectedBox}
              onUpdate={layout.updateBox}
              mainBox={layout.mainBox}
              frameSizes={frameSizes}
              hiveId={hiveId}
            />
          </div>
        )}
      </div>

      {/* Footer actions */}
      <div className="flex gap-3 pt-2 border-t">
        <Button
          variant="outline"
          className="flex-1"
          type="button"
          onClick={onCancel}
        >
          {t('common:actions.cancel')}
        </Button>
        <Button className="flex-1" type="button" onClick={handleConfirm}>
          {t('inspection:boxConfigAction.confirmChanges')}
        </Button>
      </div>
    </div>
  );
};

// ─── Trigger button + sheet wrapper ──────────────────────────────────────────

interface BoxConfigurationActionProps {
  initialBoxes: Box[];
  hiveId?: string;
  onSave: (action: BoxConfigurationActionData) => void;
  onRemove: () => void;
  existingAction?: BoxConfigurationActionData;
}

export const BoxConfigurationAction = ({
  initialBoxes,
  hiveId,
  onSave,
  onRemove,
  existingAction,
}: BoxConfigurationActionProps) => {
  const { t } = useTranslation('hive');
  const [open, setOpen] = useState(false);

  const handleSave = (action: BoxConfigurationActionData) => {
    onSave(action);
    setOpen(false);
  };

  // Reopening the sheet continues from the layout confirmed in this session.
  // A box change saved earlier is already applied to the hive, so the hive's
  // current boxes are the starting point otherwise.
  const sheetInitialBoxes = existingAction?.updatedBoxes ?? initialBoxes;

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        type="button"
        onClick={() => setOpen(true)}
      >
        <Layers />
        {t('boxConfigurator.title')}
      </Button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="bottom"
          className="h-[90dvh] flex flex-col sm:h-[80dvh]"
        >
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <Layers className="size-5" />
              {t('boxConfigurator.title')}
            </SheetTitle>
          </SheetHeader>

          <div className="flex-1 min-h-0 overflow-auto py-2">
            <BoxConfigurationForm
              initialBoxes={sheetInitialBoxes}
              hiveId={hiveId}
              onSave={handleSave}
              onCancel={() => setOpen(false)}
            />
          </div>
        </SheetContent>
      </Sheet>

      {/* If action already recorded, show a summary view inline */}
      {existingAction && (
        <BoxConfigurationView action={existingAction} onRemove={onRemove} />
      )}
    </>
  );
};

// ─── View (summary card shown in the actions list) ────────────────────────────

export const BoxConfigurationView = ({
  action,
  onRemove,
}: BoxConfigurationViewProps) => {
  const { t } = useTranslation(['inspection', 'hive', 'common']);
  return (
    <div className="flex items-start justify-between py-3">
      <div className="flex items-center gap-3">
        <Layers className="size-5 text-muted-foreground shrink-0" />
        <div>
          <div className="font-medium text-sm">
            {t('hive:boxConfigurator.title')}
          </div>
          <div className="text-xs text-muted-foreground space-y-0.5">
            {action.boxesAdded > 0 && (
              <div>
                {t('inspection:boxConfigAction.boxesAdded', {
                  count: action.boxesAdded,
                })}
              </div>
            )}
            {action.boxesRemoved > 0 && (
              <div>
                {t('inspection:boxConfigAction.boxesRemoved', {
                  count: action.boxesRemoved,
                })}
              </div>
            )}
            {action.framesAdded > 0 && (
              <div>
                {t('inspection:boxConfigAction.framesAdded', {
                  count: action.framesAdded,
                })}
              </div>
            )}
            {action.framesRemoved > 0 && (
              <div>
                {t('inspection:boxConfigAction.framesRemoved', {
                  count: action.framesRemoved,
                })}
              </div>
            )}
            <div>
              {t('inspection:boxConfigAction.total', {
                boxes: t('inspection:boxConfigAction.boxCount', {
                  count: action.totalBoxes,
                }),
                frames: t('inspection:boxConfigAction.frameCount', {
                  count: action.totalFrames,
                }),
              })}
            </div>
          </div>
        </div>
      </div>
      <Button
        variant="ghost"
        size="sm"
        type="button"
        className="text-muted-foreground hover:text-destructive"
        onClick={onRemove}
      >
        {t('common:actions.remove')}
      </Button>
    </div>
  );
};
