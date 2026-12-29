import { useImperativeHandle, type Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { Box } from 'shared-schemas';
import { Button } from '@/components/ui/button';
import { useFrameSizes } from '@/api/hooks/useFrameSizes';
import { BoxFields } from './BoxFields';
import { BoxStack } from './BoxStack';
import { useBoxLabel } from './use-box-label';
import { createBox, useBoxLayout } from './use-box-layout';

export interface BoxBuilderRef {
  getBoxes: () => Box[];
  setBoxes: (boxes: Box[]) => void;
}

interface BoxBuilderProps {
  /** Starts with a single brood box when there are none. */
  initialBoxes?: Box[];
  ref?: Ref<BoxBuilderRef>;
}

/** The box editor inside the hive form, saved along with it. */
export const BoxBuilder = ({ initialBoxes = [], ref }: BoxBuilderProps) => {
  const { t } = useTranslation('hive');
  const { data: frameSizes = [] } = useFrameSizes();
  const layout = useBoxLayout(
    initialBoxes.length > 0 ? initialBoxes : () => [createBox(0, frameSizes)],
    frameSizes,
  );
  const { boxes, setBoxes, selectedBox } = layout;

  useImperativeHandle(ref, () => ({ getBoxes: () => boxes, setBoxes }));

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        {t('boxConfigurator.initialSetupHint')}
      </p>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="space-y-4">
          <BoxStack boxes={boxes} editor={layout} frameSizes={frameSizes} />
          <Button
            onClick={layout.addBox}
            variant="outline"
            className="w-full"
            type="button"
          >
            <Plus />
            {t('boxConfigurator.addBox')}
          </Button>
        </div>

        <div
          ref={layout.panelRef}
          className="h-fit scroll-my-4 rounded-md border bg-card p-4"
        >
          {selectedBox ? (
            <>
              <BoxHeading box={selectedBox} />
              <BoxFields
                box={selectedBox}
                onUpdate={layout.updateBox}
                mainBox={layout.mainBox}
                frameSizes={frameSizes}
              />
            </>
          ) : (
            <p className="py-8 text-center text-sm text-muted-foreground">
              {t('boxConfigurator.clickBoxToConfigure')}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

/** Says which box the fields below it belong to. */
const BoxHeading = ({ box }: { box: Box }) => (
  <p className="mb-5 text-lg font-semibold">{useBoxLabel(box)}</p>
);
