import type { ReactNode } from 'react';
import { ArrowRight, Minus, Package, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Box } from 'shared-schemas';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { DEFAULT_BOX_COLOR, getBoxHeight } from '@/utils/box-display';
import type { SplitFrames } from './use-split-frames';

// Room for the label and the frame count on one line, whatever the box.
const MIN_BOX_HEIGHT = 36;

interface SplitStacksProps {
  hiveName: string;
  newHiveName: string;
  boxes: Box[];
  frames: SplitFrames;
}

/**
 * The old hive's boxes beside the new hive's one, with a single control: + on
 * the new hive takes a frame out of the selected box of the old one.
 */
export const SplitStacks = ({
  hiveName,
  newHiveName,
  boxes,
  frames,
}: SplitStacksProps) => {
  const { t } = useTranslation('hive');
  const topFirst = [...boxes].sort((a, b) => b.position - a.position);
  const selectable = frames.sources.length > 1;
  const someDoNotFit = frames.sources.some(box => !frames.fits(box));

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-3 rounded-lg border bg-muted/30 p-3">
        <Stack name={hiveName}>
          {topFirst.map(box => {
            const source = frames.sources.find(s => s.id === box.id);
            const taken = frames.takenFrom(box.id);
            const drawing = (
              <BoxDrawing
                box={box}
                frameCount={box.frameCount - taken}
                taken={taken}
              />
            );
            if (!source || !selectable) {
              return (
                <div
                  key={box.id ?? box.position}
                  className={source ? undefined : 'opacity-60'}
                >
                  {drawing}
                </div>
              );
            }
            const selected = frames.selectedId === source.id;
            return (
              <button
                key={source.id}
                type="button"
                aria-pressed={selected}
                aria-label={t('split.takeFromBox', {
                  number: source.position + 1,
                })}
                disabled={!frames.fits(source)}
                onClick={() => frames.select(source.id)}
                className={cn(
                  'block w-full rounded-sm outline-hidden focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50',
                  selected &&
                    'ring-2 ring-primary ring-offset-2 ring-offset-background',
                )}
              >
                {drawing}
              </button>
            );
          })}
        </Stack>
        <ArrowRight className="mb-3 size-4 text-muted-foreground" aria-hidden />
        <Stack name={newHiveName}>
          {frames.template ? (
            <BoxDrawing
              box={{ ...frames.template, color: undefined }}
              frameCount={frames.total}
            />
          ) : null}
        </Stack>
        <p className="self-center text-xs text-muted-foreground">
          {selectable ? t('split.pickBoxHint') : null}
        </p>
        <span />
        <div className="flex items-center justify-between rounded-md border bg-background">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-11 rounded-none"
            aria-label={t('split.fewerFrames')}
            onClick={frames.remove}
            disabled={!frames.remove}
          >
            <Minus className="size-4" />
          </Button>
          <output
            className="text-center font-semibold tabular-nums"
            aria-label={t('split.framesInNewHive')}
          >
            {frames.total}
          </output>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-11 rounded-none"
            aria-label={t('split.moreFrames')}
            onClick={frames.add}
            disabled={!frames.add}
          >
            <Plus className="size-4" />
          </Button>
        </div>
      </div>
      {someDoNotFit ? (
        <p className="text-xs text-muted-foreground">
          {t('split.otherFrameSizeHint')}
        </p>
      ) : null}
    </div>
  );
};

const Stack = ({ name, children }: { name: string; children: ReactNode }) => (
  <div className="flex min-w-0 flex-col gap-1.5 self-end">
    <span className="truncate text-center text-xs font-medium">{name}</span>
    {children}
  </div>
);

const BoxDrawing = ({
  box,
  frameCount,
  taken = 0,
}: {
  box: Box;
  frameCount: number;
  taken?: number;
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
        {taken > 0 ? (
          <span className="rounded-sm bg-black/40 px-1">−{taken}</span>
        ) : null}
        <Package className="hidden size-3 sm:block" aria-hidden />
        {frameCount}/{box.maxFrameCount ?? 10}
      </span>
    </span>
  );
};
