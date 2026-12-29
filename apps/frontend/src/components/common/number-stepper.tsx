import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Minus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface NumberStepperProps {
  /** Ties the input to its `<Label htmlFor>`. */
  id: string;
  /** What is being counted, for the buttons' accessible names. */
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  /** Id of a hint that explains the number. */
  'aria-describedby'?: string;
}

/** A small whole number that can be stepped with − / + or typed in. */
export const NumberStepper = ({
  id,
  label,
  value,
  onChange,
  min = 0,
  max = 99,
  'aria-describedby': describedBy,
}: NumberStepperProps) => {
  const { t } = useTranslation('common');
  // What is being typed. It may be empty or out of range for a moment, so only
  // valid numbers are passed on; leaving the field shows the real value again.
  const [draft, setDraft] = useState<string | null>(null);

  const handleType = (text: string) => {
    setDraft(text);
    const next = Number(text);
    if (text !== '' && Number.isInteger(next) && next >= min && next <= max) {
      onChange(next);
    }
  };

  const step = (by: number) => {
    setDraft(null);
    onChange(value + by);
  };

  return (
    <div className="flex items-center gap-1">
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label={t('stepper.decrease', { label })}
        disabled={value <= min}
        onClick={() => step(-1)}
      >
        <Minus />
      </Button>
      <Input
        id={id}
        aria-describedby={describedBy}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={draft ?? value}
        onChange={e => handleType(e.target.value)}
        onBlur={() => setDraft(null)}
        className="w-12 px-1 text-center tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
      />
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label={t('stepper.increase', { label })}
        disabled={value >= max}
        onClick={() => step(1)}
      >
        <Plus />
      </Button>
    </div>
  );
};
