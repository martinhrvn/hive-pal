import type { ReactNode } from 'react';
import { ArrowRight, Package } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Box } from 'shared-schemas';
import { cn } from '@/lib/utils';
import { DEFAULT_BOX_COLOR, getBoxHeight } from '@/utils/box-display';

// Room for the label and the frame count on one line, whatever the box.
const MIN_BOX_HEIGHT = 36;

/** Two `HiveStack`s side by side, with a `StackArrow` between them. */
export const StackPair = ({ children }: { children: ReactNode }) => (
  <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-3 rounded-lg border bg-muted/30 p-3">
    {children}
  </div>
);

export const StackArrow = ({ className }: { className?: string }) => (
  <ArrowRight
    className={cn('mb-3 size-4 text-muted-foreground', className)}
    aria-hidden
  />
);

/** A hive's name above its boxes, top box first. */
export const HiveStack = ({
  name,
  children,
}: {
  name: string;
  children: ReactNode;
}) => (
  <div
    role="group"
    aria-label={name}
    className="flex min-w-0 flex-col gap-1.5 self-end"
  >
    <span className="truncate text-center text-xs font-medium">{name}</span>
    {children}
  </div>
);

export const BoxDrawing = ({
  box,
  badge,
}: {
  box: Box;
  /** What changes about the box, e.g. "−3" frames. */
  badge?: string;
}) => {
  const { t } = useTranslation('hive');
  return (
    <span
      className="flex items-center justify-between gap-1 rounded-sm border border-black/30 px-2 text-xs text-white"
      style={{
        backgroundColor: box.color || DEFAULT_BOX_COLOR,
        height: Math.max(
          MIN_BOX_HEIGHT,
          getBoxHeight(box.variant, 'hive-card', box.type),
        ),
      }}
    >
      <span className="truncate">
        {t(`layout.boxTypeLong.${box.type.toLowerCase()}`)}
      </span>
      <span className="flex shrink-0 items-center gap-1 font-semibold tabular-nums">
        {badge ? (
          <span className="rounded-sm bg-black/40 px-1">{badge}</span>
        ) : null}
        <Package className="hidden size-3 sm:block" aria-hidden />
        {box.frameCount}/{box.maxFrameCount ?? 10}
      </span>
    </span>
  );
};

/** Stands in for the boxes of a hive that has none. */
export const NoBoxes = () => {
  const { t } = useTranslation('hive');
  return (
    <span className="flex h-12 items-center justify-center rounded-sm border-2 border-dashed text-xs text-muted-foreground">
      {t('layout.noBoxes')}
    </span>
  );
};
