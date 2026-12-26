import React, { useMemo, useState } from 'react';
import { isToday, isTomorrow } from 'date-fns';
import type { TFunction } from 'i18next';
import {
  useCurrentWeather,
  useWeatherHourlyForecast,
  useWeatherDailyForecast,
} from '@/api/hooks/useWeather';
import {
  Cloud,
  CloudRain,
  CloudSnow,
  Sun,
  CloudDrizzle,
  CloudFog,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from '@/components/ui/collapsible';
import { WeatherCondition } from 'shared-schemas';
import { useDateFormat } from '@/hooks/use-date-format';
import { useUnitFormat } from '@/hooks/use-unit-format';

interface WeatherForecastProps {
  apiaryId: string | undefined;
  compact?: boolean;
  showHourly?: boolean;
}

const getWeatherIcon = (
  condition: WeatherCondition,
  size: 'sm' | 'md' | 'lg' = 'md',
) => {
  const sizeClass = {
    sm: 'size-4',
    md: 'size-5',
    lg: 'size-6',
  }[size];

  switch (condition) {
    case 'CLEAR':
      return <Sun className={sizeClass} />;
    case 'PARTLY_CLOUDY':
    case 'OVERCAST':
      return <Cloud className={sizeClass} />;
    case 'RAIN':
      return <CloudRain className={sizeClass} />;
    case 'DRIZZLE':
      return <CloudDrizzle className={sizeClass} />;
    case 'SNOW':
      return <CloudSnow className={sizeClass} />;
    case 'FOG':
      return <CloudFog className={sizeClass} />;
    default:
      return <Cloud className={sizeClass} />;
  }
};

/** "Today", "Tomorrow" or the short weekday, for the daily forecast tiles. */
const formatDay = (dateString: string, t: TFunction, language: string) => {
  const date = new Date(dateString);
  if (isToday(date)) return t('time.today');
  if (isTomorrow(date)) return t('time.tomorrow');
  return new Intl.DateTimeFormat(language, { weekday: 'short' }).format(date);
};

const getSmallWeatherIcon = (condition: WeatherCondition) =>
  getWeatherIcon(condition, 'sm');

export const WeatherForecast: React.FC<WeatherForecastProps> = ({
  apiaryId,
  showHourly = true,
}) => {
  const { t, i18n } = useTranslation('common');
  const { timeFormat } = useDateFormat();
  // Bare hour for the hourly tiles, e.g. "14" or "2 PM".
  const hourFormat = useMemo(
    () =>
      new Intl.DateTimeFormat(i18n.language, {
        hour: 'numeric',
        hourCycle: timeFormat === '12h' ? 'h12' : 'h23',
      }),
    [i18n.language, timeFormat],
  );
  const { formatSpeed, formatTemperature } = useUnitFormat();
  const [showHourlyForecast, setShowHourlyForecast] = useState(false);
  const [showDailyForecast, setShowDailyForecast] = useState(false);
  const {
    data: currentWeather,
    isLoading: loadingCurrent,
    error: currentError,
  } = useCurrentWeather(apiaryId || '', { enabled: !!apiaryId });

  const {
    data: hourlyForecast,
    isLoading: loadingHourly,
    error: hourlyError,
  } = useWeatherHourlyForecast(apiaryId || '', {
    enabled: !!apiaryId && showHourly,
  });

  const {
    data: dailyForecast,
    isLoading: loadingDaily,
    error: dailyError,
  } = useWeatherDailyForecast(apiaryId || '', { enabled: !!apiaryId });

  if (!apiaryId) {
    return (
      <div className="p-4 text-sm text-muted-foreground">
        {t('weather.selectHiveToView')}
      </div>
    );
  }

  if (loadingCurrent || loadingHourly || loadingDaily) {
    return (
      <div className="p-4 space-y-3">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-20 w-full" />
        {showHourly && <Skeleton className="h-24 w-full" />}
      </div>
    );
  }

  if (currentError || hourlyError || dailyError) {
    return (
      <Alert className="m-4">
        <AlertDescription>{t('weather.unableToLoad')}</AlertDescription>
      </Alert>
    );
  }

  if (!currentWeather && !hourlyForecast && !dailyForecast) {
    return (
      <div className="p-4 text-sm text-muted-foreground">
        {t('weather.noWeatherData')}
      </div>
    );
  }

  return (
    <div className="p-4 space-y-4">
      {currentWeather && (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold">
            {t('weather.currentWeather')}
          </h3>
          <div className="flex items-center justify-between p-3 bg-accent rounded-md">
            <div className="flex items-center gap-3">
              {getWeatherIcon(currentWeather.condition)}
              <div>
                <div className="font-semibold text-lg">
                  {formatTemperature(currentWeather.temperature).label}
                </div>
                <div className="text-xs text-muted-foreground">
                  {t('weather.feelsLike', {
                    temperature: formatTemperature(currentWeather.feelsLike)
                      .value,
                  })}
                </div>
              </div>
            </div>
            <div className="text-right text-xs">
              <div>
                {t('weather.humidity')}: {currentWeather.humidity}%
              </div>
              <div>
                {t('weather.wind')}:{' '}
                {formatSpeed(currentWeather.windSpeed).label}
              </div>
            </div>
          </div>
        </div>
      )}

      {showHourly && hourlyForecast && hourlyForecast.length > 0 && (
        <Collapsible
          open={showHourlyForecast}
          onOpenChange={setShowHourlyForecast}
        >
          <CollapsibleTrigger className="flex items-center justify-between w-full p-2 hover:bg-accent rounded-md transition-colors">
            <h3 className="text-sm font-semibold">{t('weather.nextHours')}</h3>
            {showHourlyForecast ? (
              <ChevronUp className="size-4" />
            ) : (
              <ChevronDown className="size-4" />
            )}
          </CollapsibleTrigger>
          <CollapsibleContent className="space-y-2 pt-2">
            <div className="overflow-x-auto">
              <div className="flex gap-2 pb-2">
                {hourlyForecast.slice(0, 5).map(hour => (
                  <div
                    key={hour.id}
                    className="flex-none w-16 h-20 bg-accent rounded-lg p-2 flex flex-col items-center justify-between hover:bg-accent/80 transition-colors"
                  >
                    <div className="text-xs text-muted-foreground text-center leading-tight">
                      {hourFormat.format(new Date(hour.timestamp))}
                    </div>
                    <div className="flex-1 flex items-center">
                      {getSmallWeatherIcon(hour.condition)}
                    </div>
                    <div className="text-xs font-medium text-center">
                      {formatTemperature(hour.temperature).value.toFixed(0)}°
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </CollapsibleContent>
        </Collapsible>
      )}

      {dailyForecast && dailyForecast.length > 0 && (
        <Collapsible
          open={showDailyForecast}
          onOpenChange={setShowDailyForecast}
        >
          <CollapsibleTrigger className="flex items-center justify-between w-full p-2 hover:bg-accent rounded-md transition-colors">
            <h3 className="text-sm font-semibold">
              {t('weather.dayForecast')}
            </h3>
            {showDailyForecast ? (
              <ChevronUp className="size-4" />
            ) : (
              <ChevronDown className="size-4" />
            )}
          </CollapsibleTrigger>
          <CollapsibleContent className="space-y-2 pt-2">
            <div className="overflow-x-auto">
              <div className="flex gap-2 pb-2">
                {dailyForecast.slice(0, 7).map(day => (
                  <div
                    key={day.id}
                    className="flex-none w-16 h-24 bg-accent rounded-lg p-2 flex flex-col items-center justify-between hover:bg-accent/80 transition-colors"
                  >
                    <div className="text-xs text-muted-foreground text-center leading-tight">
                      {formatDay(day.date, t, i18n.language)}
                    </div>
                    <div className="flex-1 flex items-center">
                      {getSmallWeatherIcon(day.condition)}
                    </div>
                    <div className="text-center">
                      <div className="text-xs font-medium">
                        {formatTemperature(day.temperatureMax).value.toFixed(0)}
                        °
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {formatTemperature(day.temperatureMin).value.toFixed(0)}
                        °
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </CollapsibleContent>
        </Collapsible>
      )}
    </div>
  );
};
