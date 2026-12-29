import { useTranslation } from 'react-i18next';
import { Box, FrameSize } from 'shared-schemas';
import { cn } from '@/lib/utils';
import { BoxItem } from './BoxItem';
import { BoxButton, BoxItemControls } from './BoxItemControls';
import { MaintenancePopover } from './Maintenance';
import { QueenExcluder } from './QueenExcluder';
import { useBoxLabel } from './use-box-label';
import type { BoxLayout } from './use-box-layout';

interface BoxStackProps {
  boxes: Box[];
  /** Makes the boxes selectable, movable and removable. */
  editor?: BoxLayout;
  /** Without an `editor`: makes each box a button that opens it. */
  onOpenBox?: (boxId: string) => void;
  frameSizes?: FrameSize[];
  /** Shows cover and bottom board maintenance for this hive. */
  hiveId?: string;
}

/** The hive drawn from its cover down to the bottom board. */
export const BoxStack = ({
  boxes,
  editor,
  onOpenBox,
  frameSizes = [],
  hiveId,
}: BoxStackProps) => {
  const { t } = useTranslation(['hive', 'inspection']);

  if (boxes.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center rounded-md border-2 border-dashed px-4 text-center">
        <p className="text-muted-foreground">
          {t('hive:boxConfigurator.clickToAdd')}
        </p>
      </div>
    );
  }

  const selectedId = editor?.selectedBox?.id;
  const topFirst = [...boxes].sort((a, b) => b.position - a.position);
  const frameSizeNames = new Map(frameSizes.map(fs => [fs.id, fs.name]));

  return (
    <div className="@container py-4">
      {/* Each box's buttons sit to its right while editing. Where there is no
          room for them next to a full-width box, make some. */}
      <div
        className={cn(
          'mx-auto space-y-1',
          editor ? 'w-48 -translate-x-12 @md:w-64 @md:translate-x-0' : 'w-64',
        )}
      >
        <HiveBoard
          className="rounded-t-md"
          label={t('inspection:form.actions.maintenance_section.cover')}
        >
          {hiveId ? (
            <MaintenancePopover hiveId={hiveId} component="COVER" />
          ) : null}
        </HiveBoard>

        {topFirst.map(box => (
          <div key={box.id}>
            {box.hasExcluder ? (
              // Clear of the outline around a selected box.
              <div className="pb-1.5">
                <QueenExcluder />
              </div>
            ) : null}
            <BoxItem
              box={box}
              isSelected={selectedId !== undefined && selectedId === box.id}
              isDimmed={selectedId !== undefined && selectedId !== box.id}
              frameSizeName={frameSizeNames.get(box.frameSizeId ?? '')}
            >
              {editor ? <BoxItemControls box={box} editor={editor} /> : null}
              {!editor && onOpenBox && box.id ? (
                <OpenBoxButton box={box} boxId={box.id} onOpen={onOpenBox} />
              ) : null}
            </BoxItem>
          </div>
        ))}

        <HiveBoard
          className="rounded-b-md"
          label={t('inspection:form.actions.maintenance_section.bottomBoard')}
        >
          {hiveId ? (
            <MaintenancePopover hiveId={hiveId} component="BOTTOM_BOARD" />
          ) : null}
        </HiveBoard>
      </div>
    </div>
  );
};

const OpenBoxButton = ({
  box,
  boxId,
  onOpen,
}: {
  box: Box;
  boxId: string;
  onOpen: (boxId: string) => void;
}) => {
  const { t } = useTranslation('hive');
  const boxLabel = useBoxLabel(box);
  return (
    <BoxButton
      aria-label={t('boxConfigurator.editBox', { box: boxLabel })}
      onClick={() => onOpen(boxId)}
    />
  );
};

/** The cover or the bottom board. */
const HiveBoard = ({
  label,
  className,
  children,
}: {
  label: string;
  className: string;
  children: React.ReactNode;
}) => (
  <div
    className={cn(
      'flex h-6 items-center justify-between border bg-muted px-3',
      className,
    )}
  >
    <span className="text-xs font-medium text-muted-foreground">{label}</span>
    {children}
  </div>
);
