import { useMemo } from 'react';
import { Box, FrameSize, ActionResponse } from 'shared-schemas';
import { BoxItem } from './BoxItem';
import { QueenExcluder } from './QueenExcluder';
import { MaintenancePopover } from './MaintenancePopover';
import { cn } from '@/lib/utils';
import { useTranslation } from 'react-i18next';

interface BoxStackProps {
  boxes: Box[];
  selectedBoxId?: string;
  onSelectBox: (boxId: string) => void;
  onMoveBox: (boxId: string, by: 1 | -1) => void;
  onRemoveBox: (boxId: string) => void;
  isEditing: boolean;
  frameSizes?: FrameSize[];
  hiveId?: string;
  maintenanceActions?: ActionResponse[];
}

export const BoxStack = ({
  boxes,
  selectedBoxId,
  onSelectBox,
  onMoveBox,
  onRemoveBox,
  isEditing,
  frameSizes = [],
  hiveId,
  maintenanceActions = [],
}: BoxStackProps) => {
  const { t } = useTranslation(['inspection', 'hive']);

  // Sort boxes by position (bottom to top)
  const sortedBoxes = [...boxes].sort((a, b) => b.position - a.position);

  // Find the most recent maintenance action per component
  const lastMaintenanceByComponent = useMemo(() => {
    const map: Record<string, ActionResponse> = {};
    // Actions are already sorted by date desc from the API
    for (const action of maintenanceActions) {
      if (action.details?.type === 'MAINTENANCE') {
        const comp = action.details.component;
        if (!map[comp]) {
          map[comp] = action;
        }
      }
    }
    return map;
  }, [maintenanceActions]);

  if (boxes.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 border-2 border-dashed rounded-md">
        <p className="text-muted-foreground">
          {isEditing
            ? t('hive:boxConfigurator.clickToAdd')
            : t('hive:boxConfigurator.noBoxes')}
        </p>
      </div>
    );
  }

  return (
    <div className="@container py-4">
      {/* Each box's buttons sit to its right while editing. Where there is no
          room for them next to a full-width box, make some. */}
      <div
        className={cn(
          'mx-auto space-y-1',
          isEditing
            ? 'w-48 -translate-x-12 @md:w-64 @md:translate-x-0'
            : 'w-64',
        )}
      >
        {/* Cover */}
        <div className="w-full h-6 rounded-t-lg border bg-muted flex items-center justify-between px-3">
          <span className="text-xs font-medium text-muted-foreground">
            {t('inspection:form.actions.maintenance_section.cover')}
          </span>
          {hiveId && (
            <MaintenancePopover
              hiveId={hiveId}
              component="COVER"
              lastMaintenance={lastMaintenanceByComponent['COVER']}
            />
          )}
        </div>

        {sortedBoxes.map(box => (
          <div key={box.id}>
            {box.hasExcluder && <QueenExcluder />}
            <BoxItem
              box={box}
              isSelected={selectedBoxId === box.id}
              onSelect={() => onSelectBox(box.id!)}
              onRemove={() => onRemoveBox(box.id!)}
              onMoveUp={() => onMoveBox(box.id!, 1)}
              onMoveDown={() => onMoveBox(box.id!, -1)}
              canMoveUp={box.position < boxes.length - 1}
              canMoveDown={box.position > 0}
              isEditing={isEditing}
              frameSizeName={
                box.frameSizeId
                  ? frameSizes.find(fs => fs.id === box.frameSizeId)?.name
                  : undefined
              }
            />
          </div>
        ))}

        {/* Bottom Board */}
        <div className="w-full h-6 rounded-b-lg border bg-muted flex items-center justify-between px-3">
          <span className="text-xs font-medium text-muted-foreground">
            {t('inspection:form.actions.maintenance_section.bottomBoard')}
          </span>
          {hiveId && (
            <MaintenancePopover
              hiveId={hiveId}
              component="BOTTOM_BOARD"
              lastMaintenance={lastMaintenanceByComponent['BOTTOM_BOARD']}
            />
          )}
        </div>
      </div>
    </div>
  );
};
