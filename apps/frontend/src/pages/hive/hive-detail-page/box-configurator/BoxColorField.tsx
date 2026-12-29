import { useTranslation } from 'react-i18next';
import { Check, Pipette } from 'lucide-react';
import { cn } from '@/lib/utils';
import { DEFAULT_BOX_COLOR, isLightBoxColor } from '@/utils/box-display';

/** The usual hive paints, starting with bare wood. */
const SWATCHES = [
  { name: 'wood', value: DEFAULT_BOX_COLOR },
  { name: 'white', value: '#ffffff' },
  { name: 'yellow', value: '#eab308' },
  { name: 'amber', value: '#f59e0b' },
  { name: 'red', value: '#ef4444' },
  { name: 'lime', value: '#84cc16' },
  { name: 'green', value: '#22c55e' },
  { name: 'blue', value: '#3b82f6' },
  { name: 'violet', value: '#8b5cf6' },
  { name: 'gray', value: '#6b7280' },
] as const;

const SWATCH_CLASS =
  'flex size-8 items-center justify-center rounded-full border border-foreground/20';
const CURRENT_CLASS = 'ring-2 ring-foreground ring-offset-2 ring-offset-card';

interface BoxColorFieldProps {
  color?: string;
  onChange: (color: string) => void;
}

export const BoxColorField = ({
  color = DEFAULT_BOX_COLOR,
  onChange,
}: BoxColorFieldProps) => {
  const { t } = useTranslation('hive');
  const current = color.toLowerCase();
  const isCustom = SWATCHES.every(s => s.value.toLowerCase() !== current);
  const onColor = isLightBoxColor(color) ? 'text-black' : 'text-white';

  return (
    <fieldset>
      <legend className="text-sm leading-none font-medium">
        {t('boxConfigurator.color')}
      </legend>
      <div className="flex flex-wrap gap-2 pt-3">
        {SWATCHES.map(({ name, value }) => {
          const isCurrent = value.toLowerCase() === current;
          const label = t(`boxConfigurator.colors.${name}`);
          return (
            <button
              key={value}
              type="button"
              title={label}
              aria-label={label}
              aria-pressed={isCurrent}
              data-color={value}
              className={cn(
                SWATCH_CLASS,
                'outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card',
                isCurrent && CURRENT_CLASS,
              )}
              style={{ backgroundColor: value }}
              onClick={() => onChange(value)}
            >
              {isCurrent && <Check className={cn('size-4', onColor)} />}
            </button>
          );
        })}
        {/* The browser's colour picker, shown as one more swatch. */}
        <label
          title={t('boxConfigurator.customColor')}
          className={cn(
            SWATCH_CLASS,
            'relative cursor-pointer has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-card',
            isCustom ? [CURRENT_CLASS, onColor] : 'text-muted-foreground',
          )}
          style={isCustom ? { backgroundColor: color } : undefined}
        >
          <Pipette className="size-4" />
          <input
            id="box-color"
            type="color"
            aria-label={t('boxConfigurator.customColor')}
            value={color}
            onChange={e => onChange(e.target.value)}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
          />
        </label>
      </div>
    </fieldset>
  );
};
