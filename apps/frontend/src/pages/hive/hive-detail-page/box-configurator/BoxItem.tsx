import { Box, BoxTypeEnum } from 'shared-schemas';
import { StatusPill, type StatusTone } from '@/components/common/status-pill';
import { Package, Snowflake } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  DEFAULT_BOX_COLOR,
  getBoxHeight,
  getBoxTypeLabel,
  isLightBoxColor,
} from '@/utils/box-display';
import { useTranslation } from 'react-i18next';
import { useBoxLabel } from './use-box-label';

const TYPE_TONE: Record<BoxTypeEnum, StatusTone> = {
  [BoxTypeEnum.BROOD]: 'success',
  [BoxTypeEnum.HONEY]: 'warning',
  [BoxTypeEnum.FEEDER]: 'info',
};

interface BoxItemProps {
  box: Box;
  isSelected?: boolean;
  /** Another box is selected: steps back so that one stands out. */
  isDimmed?: boolean;
  frameSizeName?: string;
  /** Laid over the drawing, e.g. `BoxItemControls`. */
  children?: React.ReactNode;
}

/** One box of the stack, drawn to scale in its own colour. */
export const BoxItem = ({
  box,
  isSelected = false,
  isDimmed = false,
  frameSizeName,
  children,
}: BoxItemProps) => {
  const { t } = useTranslation('hive');
  const height = getBoxHeight(box.variant, 'detail', box.type);
  const color = box.color || DEFAULT_BOX_COLOR;
  const textClass = isLightBoxColor(color) ? 'text-black' : 'text-white';
  const boxTypeLabel = t(`layout.boxTypeLong.${box.type.toLowerCase()}`, {
    defaultValue: getBoxTypeLabel(box.type, 'long'),
  });

  const boxLabel = useBoxLabel(box);

  return (
    // Not a <fieldset> (Sonar's suggestion): its contents are laid out in an
    // anonymous box, which collapses everything absolutely positioned here.
    <div
      role="group"
      aria-label={boxLabel}
      className={cn(
        'relative rounded-sm border-2 border-black/20 transition',
        isSelected && 'z-10 ring-4 ring-honey ring-offset-2 ring-offset-card',
      )}
      style={{ height, backgroundColor: color }}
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

      {/* Wood grain */}
      <div className="absolute inset-0 bg-[repeating-linear-gradient(90deg,transparent_0,transparent_2px,black_2px,black_4px)] opacity-2" />

      {/* Fades the drawing only: its buttons would look disabled. */}
      {isDimmed ? (
        <div className="absolute -inset-0.5 rounded-sm bg-card/35" />
      ) : null}

      {children}
    </div>
  );
};
