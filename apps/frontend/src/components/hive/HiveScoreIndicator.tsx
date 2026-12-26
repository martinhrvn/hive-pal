import { useTranslation } from 'react-i18next';
import { HiveStatus } from 'shared-schemas';
import { cn } from '@/lib/utils';
import { getStatusColor, hiveStatusLabelKey } from '@/utils/status-colors';

interface HiveScoreIndicatorProps {
  status: HiveStatus;
  score: number | null;
  inspectionType: 'subjective' | 'data_driven';
  strength?: number | null;
  totalFrames?: number | null;
}

export const HiveScoreIndicator = ({
  status,
  score,
  inspectionType,
  strength,
  totalFrames,
}: HiveScoreIndicatorProps) => {
  const { t } = useTranslation('hive');

  // If no score, show status dot indicator
  if (score == null) {
    const label = t(hiveStatusLabelKey(status));
    return (
      <span
        role="img"
        aria-label={label}
        title={label}
        className={cn('size-2 shrink-0 rounded-full', getStatusColor(status))}
      />
    );
  }

  // For subjective inspection, display overall score
  if (inspectionType === 'subjective') {
    return (
      <span className="shrink-0 text-xs font-semibold tabular-nums text-muted-foreground">
        {score.toFixed(1)}/10
      </span>
    );
  }

  // For data-driven inspection, display strength with optional frame count
  return (
    <span className="shrink-0 text-xs font-semibold tabular-nums text-muted-foreground">
      {strength}
      {totalFrames != null && (
        <span className="font-normal">/{totalFrames}</span>
      )}
    </span>
  );
};
