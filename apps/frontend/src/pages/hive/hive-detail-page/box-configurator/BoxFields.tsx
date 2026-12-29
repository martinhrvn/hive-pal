import { useTranslation } from 'react-i18next';
import { Box, BoxTypeEnum, FrameSize } from 'shared-schemas';
import { NumberStepper } from '@/components/common/number-stepper';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { BoxColorField } from './BoxColorField';
import { FrameSizeField } from './FrameSizeField';

interface BoxFieldsProps {
  box: Box;
  onUpdate: (box: Box) => void;
  frameSizes: FrameSize[];
  /** The hive's bottom box, which decides what fits above it. */
  mainBox?: Box;
}

/** Everything that can be set on one box, grouped by what it describes. */
export const BoxFields = ({
  box,
  onUpdate,
  frameSizes,
  mainBox,
}: BoxFieldsProps) => {
  const { t } = useTranslation('hive');
  const maxFrameCount = box.maxFrameCount || 10;

  return (
    <div className="divide-y *:py-5 *:first:pt-0 *:last:pb-0">
      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="box-type">{t('boxConfigurator.purpose')}</Label>
          <Select
            value={box.type}
            onValueChange={value => {
              const type = value as BoxTypeEnum;
              onUpdate({
                ...box,
                type,
                // Feeders have no partitions, and no field to clear them.
                partitionCount:
                  type === BoxTypeEnum.FEEDER ? 0 : box.partitionCount,
              });
            }}
          >
            <SelectTrigger id="box-type" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={BoxTypeEnum.BROOD}>
                {t('boxConfigurator.boxTypes.brood')}
              </SelectItem>
              <SelectItem value={BoxTypeEnum.HONEY}>
                {t('boxConfigurator.boxTypes.honey')}
              </SelectItem>
              <SelectItem value={BoxTypeEnum.FEEDER}>
                {t('boxConfigurator.boxTypes.feeder')}
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
        {/* Keyed so that adding a size doesn't carry over to another box. */}
        <FrameSizeField
          key={box.id}
          box={box}
          onUpdate={onUpdate}
          frameSizes={frameSizes}
          mainBox={mainBox}
        />
      </div>

      <div className="space-y-4">
        <div className="space-y-3">
          <Label id="frame-count-label">
            {t('boxConfigurator.frameCountOf', {
              count: box.frameCount,
              max: maxFrameCount,
            })}
          </Label>
          <Slider
            aria-labelledby="frame-count-label"
            min={0}
            max={maxFrameCount}
            step={1}
            value={[box.frameCount]}
            onValueChange={([frameCount]) => onUpdate({ ...box, frameCount })}
          />
        </div>
        <div className="flex items-center justify-between gap-3">
          <Label htmlFor="max-frames">
            {t('boxConfigurator.maximumFrames')}
          </Label>
          <NumberStepper
            key={box.id}
            id="max-frames"
            label={t('boxConfigurator.maximumFrames')}
            min={1}
            value={maxFrameCount}
            onChange={max =>
              onUpdate({
                ...box,
                maxFrameCount: max,
                frameCount: Math.min(box.frameCount, max),
              })
            }
          />
        </div>
        {box.type !== BoxTypeEnum.FEEDER && (
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-1">
              <Label htmlFor="partitions">
                {t('boxConfigurator.partitions')}
              </Label>
              <p id="partitions-hint" className="text-xs text-muted-foreground">
                {t('boxConfigurator.partitionsHint')}
              </p>
            </div>
            <NumberStepper
              key={box.id}
              id="partitions"
              aria-describedby="partitions-hint"
              label={t('boxConfigurator.partitions')}
              value={box.partitionCount}
              onChange={partitionCount => onUpdate({ ...box, partitionCount })}
            />
          </div>
        )}
      </div>

      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Checkbox
            id="queen-excluder"
            checked={box.hasExcluder}
            onCheckedChange={checked =>
              onUpdate({ ...box, hasExcluder: checked === true })
            }
          />
          <Label htmlFor="queen-excluder">
            {t('boxConfigurator.queenExcluder')}
          </Label>
        </div>
        <div className="flex items-center gap-2">
          <Checkbox
            id="winterized"
            checked={box.winterized}
            onCheckedChange={checked =>
              onUpdate({ ...box, winterized: checked === true })
            }
          />
          <Label htmlFor="winterized">{t('boxConfigurator.winterized')}</Label>
        </div>
      </div>

      <div>
        <BoxColorField
          color={box.color}
          onChange={color => onUpdate({ ...box, color })}
        />
      </div>
    </div>
  );
};
