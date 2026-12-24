import { useTranslation } from 'react-i18next';
import type { HiveFrames } from '../use-hive-frames';

/** "Selected: 2 hives • 7 total frames" */
export const HarvestSelectionSummary = ({
  hiveFrames,
}: {
  readonly hiveFrames: HiveFrames;
}) => {
  const { t } = useTranslation('harvest');
  let totalFrames = 0;
  for (const frames of hiveFrames.values()) totalFrames += frames;

  return (
    <p className="text-sm text-muted-foreground">
      {t('selectedSummary', {
        hives: t('selectedHives', { count: hiveFrames.size }),
        frames: t('totalFrames', { count: totalFrames }),
      })}
    </p>
  );
};
