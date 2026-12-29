import { useId, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

/** Shown values are rounded to this many decimals. */
const DECIMALS = 1;

const formatValue = (value: number | null) =>
  value === null ? '' : String(Number(value.toFixed(DECIMALS)));

/** Accepts both "2.5" and "2,5"; null when it is not a number. */
const parseValue = (text: string): number | null => {
  const normalized = text.trim().replace(',', '.');
  if (normalized === '') return null;
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
};

/** Whether the typed text still stands for the value, rounding aside. */
const isSameValue = (text: string, value: number | null) => {
  const parsed = parseValue(text);
  if (parsed === null || value === null) return parsed === value;
  return Math.abs(parsed - value) < 0.5 * 10 ** -DECIMALS;
};

interface ToolNumberFieldProps {
  readonly label: string;
  readonly value: number | null;
  /** Receives null while the text is empty or out of range. */
  readonly onChange: (value: number | null) => void;
  readonly min?: number;
  readonly max?: number;
  /** Whole numbers only, e.g. for a count of mites. */
  readonly integer?: boolean;
  readonly unit?: string;
  readonly hint?: string;
}

/**
 * A labelled number input for the calculators. The parent holds the number;
 * the text being typed stays as it is until the number changes from outside,
 * such as when the units are switched.
 */
export function ToolNumberField({
  label,
  value,
  onChange,
  min = 0,
  max = Number.MAX_SAFE_INTEGER,
  integer = false,
  unit,
  hint,
}: ToolNumberFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const [draft, setDraft] = useState(() => formatValue(value));

  const accept = (text: string): number | null => {
    const parsed = parseValue(text);
    if (parsed === null || parsed < min || parsed > max) return null;
    return integer && !Number.isInteger(parsed) ? null : parsed;
  };

  const isDraftCurrent =
    isSameValue(draft, value) || (value === null && accept(draft) === null);
  const text = isDraftCurrent ? draft : formatValue(value);

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex items-center gap-2">
        <Input
          id={id}
          inputMode={integer ? 'numeric' : 'decimal'}
          autoComplete="off"
          className="w-28"
          value={text}
          aria-invalid={text.trim() !== '' && accept(text) === null}
          aria-describedby={hint ? hintId : undefined}
          onChange={event => {
            setDraft(event.target.value);
            onChange(accept(event.target.value));
          }}
        />
        {unit && <span className="text-sm text-muted-foreground">{unit}</span>}
      </div>
      {hint && (
        <p id={hintId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  );
}
