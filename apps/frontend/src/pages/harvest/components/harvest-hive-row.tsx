import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import type { HiveWithdrawal } from 'shared-schemas';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useDateFormat } from '@/hooks/use-date-format';

/** One hive in the harvest wizard: pick it, then set its frame count. */
export const HarvestHiveRow = ({
  name,
  frames,
  withdrawal,
  onFramesChange,
}: {
  readonly name: string;
  /** Frames taken; undefined while the hive isn't selected. */
  readonly frames: number | undefined;
  readonly withdrawal: HiveWithdrawal | undefined;
  /** Receives undefined when the hive is deselected. */
  readonly onFramesChange: (frames: number | undefined) => void;
}) => {
  const { t } = useTranslation('harvest');
  const { formatDate } = useDateFormat();
  const id = useId();

  return (
    <div className="flex items-center gap-4 py-2">
      <Checkbox
        id={id}
        checked={frames !== undefined}
        aria-describedby={withdrawal ? `${id}-withdrawal` : undefined}
        onCheckedChange={checked =>
          onFramesChange(checked === true ? 1 : undefined)
        }
      />
      <div className="min-w-0 flex-1 space-y-1">
        <Label htmlFor={id} className="cursor-pointer font-normal">
          {name}
        </Label>
        {withdrawal && (
          <p
            id={`${id}-withdrawal`}
            className="text-xs text-destructive-foreground"
          >
            {t('wizard.inWithdrawal', {
              date: formatDate(withdrawal.until),
              product: withdrawal.product.name,
            })}
          </p>
        )}
      </div>
      {frames !== undefined && (
        <div className="flex items-center gap-2">
          <Input
            type="number"
            min="1"
            aria-label={t('wizard.framesFor', { hive: name })}
            value={frames}
            onChange={e =>
              onFramesChange(Math.max(1, Number.parseInt(e.target.value) || 1))
            }
            className="w-20"
          />
          <span className="text-sm text-muted-foreground">
            {t('framesUnit', { count: frames })}
          </span>
        </div>
      )}
    </div>
  );
};
