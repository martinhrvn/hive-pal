import { Box, BoxTypeEnum } from 'shared-schemas';
import { Button } from '@/components/ui/button';
import { StatusPill, type StatusTone } from '@/components/common/status-pill';
import { ChevronUp, ChevronDown, X, Package, Snowflake } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  DEFAULT_BOX_COLOR,
  getBoxHeight,
  getBoxTypeLabel,
  isLightBoxColor,
} from '@/utils/box-display';
import { useTranslation } from 'react-i18next';

const TYPE_TONE: Record<BoxTypeEnum, StatusTone> = {
  [BoxTypeEnum.BROOD]: 'success',
  [BoxTypeEnum.HONEY]: 'warning',
  [BoxTypeEnum.FEEDER]: 'info',
};

interface BoxItemProps {
  box: Box;
  isSelected: boolean;
  onSelect: () => void;
  onRemove: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  canMoveUp: boolean;
  canMoveDown: boolean;
  isEditing: boolean;
  frameSizeName?: string;
}

export const BoxItem = ({
  box,
  isSelected,
  onSelect,
  onRemove,
  onMoveUp,
  onMoveDown,
  canMoveUp,
  canMoveDown,
  isEditing,
  frameSizeName,
}: BoxItemProps) => {
  const { t } = useTranslation('hive');
  const height = getBoxHeight(box.variant, 'detail', box.type);
  const color = box.color || DEFAULT_BOX_COLOR;
  const textClass = isLightBoxColor(color) ? 'text-black' : 'text-white';
  const boxTypeLabel = t(`layout.boxTypeLong.${box.type.toLowerCase()}`, {
    defaultValue: getBoxTypeLabel(box.type, 'long'),
  });

  const boxLabel = t('boxConfigurator.boxLabel', {
    number: box.position + 1,
    type: boxTypeLabel,
  });

  return (
    // Not a <fieldset> (Sonar's suggestion): its contents are laid out in an
    // anonymous box, which collapses everything absolutely positioned here.
    <div
      role="group"
      aria-label={boxLabel}
      className={cn(
        'relative w-full rounded border-2 transition-all',
        isSelected && isEditing ? 'ring-2 ring-primary ring-offset-2' : '',
        isEditing ? 'hover:shadow-lg' : '',
      )}
      style={{
        height: `${height}px`,
        backgroundColor: color,
        borderColor: 'rgba(0, 0, 0, 0.2)',
      }}
    >
      {/* Winterized indicator in upper left */}
      {box.winterized && (
        <div className="absolute top-2 left-2">
          <Snowflake className="size-5 text-info [filter:drop-shadow(0_0_2px_white)_drop-shadow(0_0_1px_white)]" />
        </div>
      )}

      {/* Type badge in upper right */}
      <div className="absolute top-1.5 right-2">
        {/* On a solid card: the pill's own tint is see-through in dark mode. */}
        <div className="flex rounded-full bg-card">
          <StatusPill tone={TYPE_TONE[box.type]} size="sm">
            {boxTypeLabel}
          </StatusPill>
        </div>
      </div>

      {/* Frame and partition counts in bottom left */}
      <div
        className={cn(
          'absolute bottom-1.5 left-2 flex items-center gap-1 text-sm font-semibold',
          textClass,
        )}
      >
        <Package className="size-4" />
        <span>
          {box.frameCount}/{box.maxFrameCount || 10}
          {box.partitionCount > 0 &&
            ` · ${t('boxConfigurator.partitionCount', { count: box.partitionCount })}`}
        </span>
      </div>

      {/* Frame size name (hidden on short boxes to avoid overlapping badge/counts) */}
      {frameSizeName && height >= (box.partitionCount > 0 ? 80 : 56) && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
          <span
            className={cn('text-xs font-medium', textClass)}
            title={frameSizeName}
          >
            {frameSizeName}
          </span>
        </div>
      )}

      {/* Controls when editing: in a row, so they fit next to the shortest
          box (a feeder) instead of spilling over the neighbouring boxes'. */}
      {isEditing && (
        <div className="absolute left-full ml-2 top-1/2 -translate-y-1/2 flex gap-0.5">
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="size-7"
            aria-label={t('boxConfigurator.moveUp')}
            onClick={e => {
              e.stopPropagation();
              onMoveUp();
            }}
            disabled={!canMoveUp}
          >
            <ChevronUp />
          </Button>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="size-7"
            aria-label={t('boxConfigurator.moveDown')}
            onClick={e => {
              e.stopPropagation();
              onMoveDown();
            }}
            disabled={!canMoveDown}
          >
            <ChevronDown />
          </Button>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="size-7 text-destructive"
            aria-label={t('boxConfigurator.removeBox')}
            onClick={e => {
              e.stopPropagation();
              onRemove();
            }}
          >
            <X />
          </Button>
        </div>
      )}

      {/* Wood texture overlay for visual effect */}
      <div
        className="absolute inset-0 rounded-md opacity-20"
        style={{
          backgroundImage:
            'repeating-linear-gradient(90deg, transparent, transparent 2px, rgba(0,0,0,0.1) 2px, rgba(0,0,0,0.1) 4px)',
        }}
      />

      {/* Transparent button over the whole box: selects it for editing */}
      {isEditing && (
        <button
          type="button"
          className="absolute inset-0 cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={t('boxConfigurator.selectBox', { box: boxLabel })}
          aria-pressed={isSelected}
          onClick={onSelect}
        />
      )}
    </div>
  );
};
