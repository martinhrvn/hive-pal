import type { KeyboardEvent, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, X } from 'lucide-react';
import { broodPatternSchema } from 'shared-schemas';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';

/** Grid coordinates the sheet uses for arrow-key navigation. */
export interface CellPosition {
  'data-row': number;
  'data-col': string;
}

interface CellProps<T> {
  value: T | null | undefined;
  onChange: (value: T | null) => void;
  label: string;
  disabled?: boolean;
  position: CellPosition;
}

const parseCount = (raw: string, max?: number): number | null => {
  const digits = raw.replace(/\D/g, '');
  if (digits === '') return null;
  const value = Number(digits);
  return max === undefined ? value : Math.min(value, max);
};

export const NumberCell = ({
  value,
  onChange,
  label,
  disabled,
  position,
  max,
  placeholder,
}: CellProps<number> & { max?: number; placeholder?: string }) => (
  <Input
    {...position}
    // Text rather than number input so the arrow keys move between rows
    // instead of nudging the value.
    type="text"
    inputMode="numeric"
    autoComplete="off"
    aria-label={label}
    value={value ?? ''}
    placeholder={placeholder}
    disabled={disabled}
    onChange={e => onChange(parseCount(e.target.value, max))}
    onFocus={e => e.target.select()}
    className="h-8 w-14 px-1 text-center tabular-nums placeholder:text-muted-foreground/50"
  />
);

const nextBooleanState = (value: boolean | null | undefined) => {
  if (value == null) return true;
  return value ? false : null;
};

type BooleanState = 'unset' | 'yes' | 'no';

const booleanState = (value: boolean | null | undefined): BooleanState => {
  if (value == null) return 'unset';
  return value ? 'yes' : 'no';
};

const BOOLEAN_STATE_KEYS = {
  unset: 'fields.notRecorded',
  yes: 'fields.yes',
  no: 'fields.no',
} as const;

const BOOLEAN_STATE_ICONS: Record<BooleanState, ReactNode> = {
  unset: <span className="text-muted-foreground/50">–</span>,
  yes: <Check className="size-4 text-success-foreground" />,
  no: <X className="size-4 text-muted-foreground" />,
};

export const BooleanCell = ({
  value,
  onChange,
  label,
  disabled,
  position,
}: CellProps<boolean>) => {
  const { t } = useTranslation('inspection');
  const stateLabel = t(BOOLEAN_STATE_KEYS[booleanState(value)]);

  // y/n and 1/0 set the value directly; Backspace/Delete clear it.
  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    const key = e.key.toLowerCase();
    if (key === 'y' || key === '1') onChange(true);
    else if (key === 'n' || key === '0') onChange(false);
    else if (key === 'backspace' || key === 'delete') onChange(null);
    else return;
    e.preventDefault();
  };

  return (
    <button
      {...position}
      type="button"
      aria-label={t('bulk.cellState', { label, state: stateLabel })}
      title={stateLabel}
      disabled={disabled}
      onClick={() => onChange(nextBooleanState(value))}
      onKeyDown={handleKeyDown}
      className={cn(
        'inline-flex size-8 items-center justify-center rounded-md border border-input text-sm shadow-xs outline-none transition-colors',
        'hover:bg-accent active:scale-95 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50',
        'disabled:pointer-events-none disabled:opacity-50',
        value === true && 'border-success/40 bg-success-muted',
      )}
    >
      {BOOLEAN_STATE_ICONS[booleanState(value)]}
    </button>
  );
};

const NO_PATTERN = '__none';
const BROOD_PATTERNS = broodPatternSchema.unwrap().unwrap().options;
type BroodPattern = (typeof BROOD_PATTERNS)[number];

export const PatternCell = ({
  value,
  onChange,
  label,
  disabled,
  position,
}: CellProps<BroodPattern>) => {
  const { t } = useTranslation('inspection');
  return (
    <Select
      value={value ?? NO_PATTERN}
      onValueChange={v =>
        onChange(v === NO_PATTERN ? null : (v as BroodPattern))
      }
      disabled={disabled}
    >
      <SelectTrigger
        {...position}
        size="sm"
        aria-label={label}
        className="w-28"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={NO_PATTERN}>
          <span className="text-muted-foreground">–</span>
        </SelectItem>
        {BROOD_PATTERNS.map(pattern => (
          <SelectItem key={pattern} value={pattern}>
            {t(`observations.broodPatternOptions.${pattern}`)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};

export const TextCell = ({
  value,
  onChange,
  label,
  disabled,
  position,
}: CellProps<string>) => (
  <Input
    {...position}
    type="text"
    aria-label={label}
    value={value ?? ''}
    disabled={disabled}
    onChange={e => onChange(e.target.value || null)}
    className="h-8 min-w-40"
  />
);
