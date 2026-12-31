import { useTranslation } from 'react-i18next';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { Box } from 'shared-schemas';
import { Button } from '@/components/ui/button';
import { useBoxLabel } from './use-box-label';
import type { BoxLayout } from './use-box-layout';

/** Goes inside a `BoxItem` to make the whole box clickable. */
export const BoxButton = (props: React.ComponentProps<'button'>) => (
  <button
    type="button"
    className="absolute inset-0 cursor-pointer rounded-sm outline-none hover:ring-2 hover:ring-honey focus-visible:ring-2 focus-visible:ring-ring"
    {...props}
  />
);

/** Goes inside a `BoxItem` to select, move or remove that box. */
export const BoxItemControls = ({
  box,
  editor,
}: {
  box: Box;
  editor: BoxLayout;
}) => {
  const { t } = useTranslation('hive');
  const boxLabel = useBoxLabel(box);
  const boxId = box.id;
  if (!boxId) return null;

  return (
    <>
      <BoxButton
        aria-label={t('boxConfigurator.selectBox', { box: boxLabel })}
        aria-pressed={editor.selectedBox?.id === boxId}
        onClick={() => editor.selectBox(boxId)}
      />
      {/* In a row, so they fit next to the shortest box (a feeder) instead of
          spilling over the neighbouring boxes'. */}
      <div className="absolute top-1/2 left-full ml-2 flex -translate-y-1/2 gap-0.5">
        <Button
          type="button"
          size="icon"
          variant="ghost"
          className="size-7"
          aria-label={t('boxConfigurator.moveUp')}
          onClick={() => editor.moveBox(boxId, 1)}
          disabled={box.position >= editor.boxes.length - 1}
        >
          <ChevronUp />
        </Button>
        <Button
          type="button"
          size="icon"
          variant="ghost"
          className="size-7"
          aria-label={t('boxConfigurator.moveDown')}
          onClick={() => editor.moveBox(boxId, -1)}
          disabled={box.position <= 0}
        >
          <ChevronDown />
        </Button>
        <Button
          type="button"
          size="icon"
          variant="ghost"
          className="size-7 text-destructive-foreground"
          aria-label={t('boxConfigurator.removeBox')}
          onClick={() => editor.removeBox(boxId)}
        >
          <X />
        </Button>
      </div>
    </>
  );
};
