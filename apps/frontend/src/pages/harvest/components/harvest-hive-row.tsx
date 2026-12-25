import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { HiveWithdrawal } from 'shared-schemas';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useDateFormat } from '@/hooks/use-date-format';

/** One selectable hive of a harvest: pick it, then set its frame count. */
export const HarvestHiveRow = ({
  name,
  frames,
  withdrawal,
  onFramesChange,
}: {
  readonly name: string;
  /** Frames taken; undefined while the hive isn't selected. */
  readonly frames: number | undefined;
  readonly withdrawal?: HiveWithdrawal;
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
          <FramesInput
            label={t('wizard.framesFor', { hive: name })}
            frames={frames}
            onFramesChange={onFramesChange}
          />
          <span className="text-sm text-muted-foreground">
            {t('framesUnit', { count: frames })}
          </span>
        </div>
      )}
    </div>
  );
};

/** Keeps what is typed, so the field can be cleared before a new number. */
const FramesInput = ({
  label,
  frames,
  onFramesChange,
}: {
  readonly label: string;
  readonly frames: number;
  readonly onFramesChange: (frames: number) => void;
}) => {
  const [text, setText] = useState(String(frames));

  const handleChange = (value: string) => {
    setText(value);
    const parsed = Number.parseInt(value, 10);
    if (parsed >= 1) onFramesChange(parsed);
  };

  return (
    <Input
      type="number"
      min="1"
      aria-label={label}
      value={text}
      onChange={e => handleChange(e.target.value)}
      // Left empty or invalid: show the count that will be saved.
      onBlur={() => setText(String(frames))}
      className="w-20"
    />
  );
};
