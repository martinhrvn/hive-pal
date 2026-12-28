import { useTranslation } from 'react-i18next';
import { Snowflake } from 'lucide-react';
import type { HiveWithBoxesResponse } from 'shared-schemas';
import { BoxStack } from '@/components/hive/box-stack';
import { cn } from '@/lib/utils';
import { getStatusColor, hiveStatusLabelKey } from '@/utils/status-colors';

/** Shared by the link and the button a hive can be on the map. */
export const hiveFigureClassName =
  'group flex flex-col items-center rounded-md p-1 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

/** A hive as drawn on the map: its boxes, status and name. */
export const HiveFigure = ({
  hive,
  isHighlighted,
}: {
  hive: HiveWithBoxesResponse;
  isHighlighted?: boolean;
}) => {
  const { t } = useTranslation('hive');
  const isWinterized = hive.boxes?.some(box => box.winterized) ?? false;

  return (
    <>
      <span
        className={cn(
          'relative block',
          isHighlighted &&
            'rounded-md ring-2 ring-honey ring-offset-2 ring-offset-background p-0.5',
        )}
      >
        <span
          className={cn(
            'absolute -top-1 -right-1 z-10 size-2.5 rounded-full border border-card',
            getStatusColor(hive.status),
          )}
        />

        {isWinterized && (
          <span className="absolute -top-1 -left-1 z-10">
            <Snowflake className="size-3.5 text-info [filter:drop-shadow(0_0_2px_white)_drop-shadow(0_0_1px_white)]" />
          </span>
        )}

        <BoxStack boxes={hive.boxes} size="minimap" />
      </span>

      <span className="mt-1.5 max-w-[85px] truncate text-center text-xs font-medium">
        {hive.name}
      </span>
      {/* The dot and the snowflake say this by colour and shape only. */}
      <span className="sr-only">
        {t(hiveStatusLabelKey(hive.status))}
        {isWinterized && `, ${t('boxConfigurator.winterized')}`}
      </span>
    </>
  );
};
