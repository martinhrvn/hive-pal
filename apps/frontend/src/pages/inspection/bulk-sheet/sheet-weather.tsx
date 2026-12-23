import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Cloud, CloudRain, CloudSun, Sun, type LucideIcon } from 'lucide-react';
import { TemperatureField } from '@/components/common';
import { cn } from '@/lib/utils';
import type { WeatherOverride } from './use-sheet-storage';

const CONDITIONS: { id: string; icon: LucideIcon; labelKey: string }[] = [
  { id: 'sunny', icon: Sun, labelKey: 'form.weather.sunny' },
  {
    id: 'partly-cloudy',
    icon: CloudSun,
    labelKey: 'form.weather.partlyCloudy',
  },
  { id: 'cloudy', icon: Cloud, labelKey: 'form.weather.cloudy' },
  { id: 'rainy', icon: CloudRain, labelKey: 'form.weather.rainy' },
];

interface SheetWeatherProps {
  value: WeatherOverride;
  onChange: (value: WeatherOverride) => void;
  /** Where the values come from, or how to go back to the weather data. */
  children?: ReactNode;
}

export const SheetWeather = ({
  value,
  onChange,
  children,
}: SheetWeatherProps) => {
  const { t } = useTranslation('inspection');

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="w-56">
        <TemperatureField
          value={value.temperature}
          onChange={temperature => onChange({ ...value, temperature })}
        />
      </div>
      <fieldset className="flex gap-1">
        <legend className="sr-only">{t('form.weather.condition')}</legend>
        {CONDITIONS.map(({ id, icon: Icon, labelKey }) => {
          const active = value.weatherConditions === id;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={active}
              aria-label={t(labelKey)}
              title={t(labelKey)}
              onClick={() =>
                onChange({ ...value, weatherConditions: active ? null : id })
              }
              className={cn(
                'inline-flex size-9 items-center justify-center rounded-md border text-muted-foreground transition-colors',
                'hover:bg-accent active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                active && 'border-honey bg-honey-muted text-honey-foreground',
              )}
            >
              <Icon className="size-4" />
            </button>
          );
        })}
      </fieldset>
      {children}
    </div>
  );
};
