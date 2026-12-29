import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Box,
  BoxVariantEnum,
  FrameSize,
  FrameSizeStatus,
  getCompatibleFrameSizes,
  getVariantForFrameSize,
} from 'shared-schemas';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useSubmitFrameSize } from '@/api/hooks/useFrameSizes';
import { useUserProfile } from '@/api/hooks/useAuth';

const CUSTOM = '__custom__';
const NONE = '__none__';
const EMPTY_SIZE = { name: '', width: 0, height: 0, depth: 0 };
const DIMENSIONS = ['width', 'height', 'depth'] as const;

interface FrameSizeFieldProps {
  box: Box;
  onUpdate: (box: Box) => void;
  frameSizes: FrameSize[];
  /** The hive's bottom box: boxes above it only offer sizes that fit it. */
  mainBox?: Box;
}

/** Picks a box's frame size, or adds one that isn't on the list. */
export const FrameSizeField = ({
  box,
  onUpdate,
  frameSizes,
  mainBox,
}: FrameSizeFieldProps) => {
  const { t } = useTranslation('hive');
  const [isAddingSize, setIsAddingSize] = useState(false);
  const { data: currentUser } = useUserProfile();
  const userId = currentUser?.id;
  const mainFrameSizeId = box.position === 0 ? undefined : mainBox?.frameSizeId;

  const groups = useMemo(() => {
    const mainSize = frameSizes.find(fs => fs.id === mainFrameSizeId);
    const available = mainSize
      ? getCompatibleFrameSizes(frameSizes, mainSize)
      : frameSizes;
    return [
      { label: 'builtIn', sizes: available.filter(fs => fs.isBuiltIn) },
      {
        label: 'community',
        sizes: available.filter(
          fs =>
            !fs.isBuiltIn &&
            fs.status === FrameSizeStatus.APPROVED &&
            fs.createdByUserId !== userId,
        ),
      },
      {
        label: 'mySizes',
        sizes: available.filter(fs => userId && fs.createdByUserId === userId),
      },
    ].filter(group => group.sizes.length > 0);
  }, [frameSizes, mainFrameSizeId, userId]);

  if (frameSizes.length === 0) return null;

  const handleChange = (value: string) => {
    setIsAddingSize(value === CUSTOM);
    if (value === CUSTOM) return;
    if (value === NONE) {
      onUpdate({ ...box, frameSizeId: null });
      return;
    }
    const selected = frameSizes.find(fs => fs.id === value);
    onUpdate({
      ...box,
      frameSizeId: value,
      variant: selected ? getVariantForFrameSize(selected) : box.variant,
    });
  };

  return (
    <div className="space-y-2">
      <Label htmlFor="frame-size">{t('boxConfigurator.frameSize')}</Label>
      <Select
        value={isAddingSize ? CUSTOM : box.frameSizeId || NONE}
        onValueChange={handleChange}
      >
        <SelectTrigger id="frame-size" className="w-full">
          <SelectValue placeholder={t('boxConfigurator.noFrameSizeSelected')} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={NONE}>
            {t('boxConfigurator.noFrameSize')}
          </SelectItem>
          {groups.map(group => (
            <SelectGroup key={group.label}>
              <SelectLabel>{t(`boxConfigurator.${group.label}`)}</SelectLabel>
              {group.sizes.map(fs => (
                <SelectItem key={fs.id} value={fs.id}>
                  {t('boxConfigurator.frameSizeOption', {
                    name: fs.name,
                    width: fs.width,
                    height: fs.height,
                    depth: fs.depth,
                  })}
                </SelectItem>
              ))}
            </SelectGroup>
          ))}
          <SelectItem value={CUSTOM}>
            {t('boxConfigurator.customFrameSize')}
          </SelectItem>
        </SelectContent>
      </Select>
      {isAddingSize && (
        <NewFrameSizeForm
          onCancel={() => setIsAddingSize(false)}
          onCreated={created => {
            setIsAddingSize(false);
            onUpdate({
              ...box,
              frameSizeId: created.id,
              variant: BoxVariantEnum.CUSTOM,
            });
          }}
        />
      )}
    </div>
  );
};

/** Not a `<form>`: it is also shown inside the hive form. */
const NewFrameSizeForm = ({
  onCancel,
  onCreated,
}: {
  onCancel: () => void;
  onCreated: (frameSize: FrameSize) => void;
}) => {
  const { t } = useTranslation(['hive', 'common']);
  const [size, setSize] = useState(EMPTY_SIZE);
  const submitFrameSize = useSubmitFrameSize();
  const isComplete =
    size.name !== '' && DIMENSIONS.every(dimension => size[dimension] > 0);

  return (
    <div className="@container space-y-3 rounded-md border p-3">
      <div className="space-y-2">
        <Label htmlFor="fs-name">{t('hive:fields.name')}</Label>
        <Input
          id="fs-name"
          value={size.name}
          onChange={e => setSize({ ...size, name: e.target.value })}
          placeholder={t('hive:boxConfigurator.frameSizeNamePlaceholder')}
        />
      </div>
      {/* Stacked in the narrow side panel: side by side, number inputs leave no
          room for the value next to the spinner. */}
      <div className="grid gap-3 @md:grid-cols-3">
        {DIMENSIONS.map(dimension => (
          <div key={dimension} className="space-y-2">
            <Label htmlFor={`fs-${dimension}`}>
              {t(`hive:boxConfigurator.${dimension}Mm`)}
            </Label>
            <Input
              id={`fs-${dimension}`}
              type="number"
              min="1"
              value={size[dimension] || ''}
              onChange={e =>
                setSize({
                  ...size,
                  [dimension]: Number.parseFloat(e.target.value) || 0,
                })
              }
            />
          </div>
        ))}
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" size="sm" onClick={onCancel}>
          {t('common:actions.cancel')}
        </Button>
        <Button
          type="button"
          size="sm"
          onClick={() => submitFrameSize.mutate(size, { onSuccess: onCreated })}
          disabled={submitFrameSize.isPending || !isComplete}
        >
          {submitFrameSize.isPending
            ? t('hive:boxConfigurator.submitting')
            : t('hive:form.submit')}
        </Button>
      </div>
    </div>
  );
};
