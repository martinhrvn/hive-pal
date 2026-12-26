import { Minus, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Box } from 'shared-schemas';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  BoxDrawing,
  HiveStack,
  StackArrow,
  StackPair,
} from '../colony-wizard/hive-stack';
import type { SplitFrames } from './use-split-frames';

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
      <StackPair>
        <HiveStack name={hiveName}>
          {topFirst.map(box => {
            const source = frames.sources.find(s => s.id === box.id);
            const taken = frames.takenFrom(box.id);
            const drawing = (
              <BoxDrawing
                box={{ ...box, frameCount: box.frameCount - taken }}
                badge={taken > 0 ? `−${taken}` : undefined}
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
        </HiveStack>
        <StackArrow />
        <HiveStack name={newHiveName}>
          {frames.template ? (
            <BoxDrawing
              box={{
                ...frames.template,
                frameCount: frames.total,
                color: undefined,
              }}
            />
          ) : null}
        </HiveStack>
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
      </StackPair>
      {someDoNotFit ? (
        <p className="text-xs text-muted-foreground">
          {t('split.otherFrameSizeHint')}
        </p>
      ) : null}
    </div>
  );
};
