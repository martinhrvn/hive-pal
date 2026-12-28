import { useId, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Info, TriangleAlert } from 'lucide-react';
import type { findMoveConflict } from 'shared-schemas';
import { DatePickerPopover } from '@/components/common/date-picker-popover';
import { HiveSelect } from '@/components/common/hive-select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useDateFormat } from '@/hooks/use-date-format';
import { cn } from '@/lib/utils';

/**
 * The calendar returns midnight. Keep the time of day, so that a move made
 * today comes after anything recorded earlier today.
 */
const atTimeOf = (day: Date, time: Date) => {
  const result = new Date(time);
  result.setFullYear(day.getFullYear(), day.getMonth(), day.getDate());
  return result;
};

export const MoveNote = ({
  tone = 'info',
  children,
}: {
  tone?: 'info' | 'warning';
  children: ReactNode;
}) => {
  const Icon = tone === 'warning' ? TriangleAlert : Info;
  return (
    <output
      className={cn(
        'flex gap-2 rounded-md p-3 text-sm',
        tone === 'warning'
          ? 'bg-warning-muted text-warning-foreground'
          : 'bg-info-muted text-info-foreground',
      )}
    >
      <Icon aria-hidden className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </output>
  );
};

/** Why the chosen hive and date can't be saved. */
export const MoveConflictNote = ({
  conflict,
  isOutside,
}: {
  conflict: ReturnType<typeof findMoveConflict>;
  /** The move takes her out of a hive. */
  isOutside: boolean;
}) => {
  const { t } = useTranslation('queen');
  const { formatDate } = useDateFormat();
  if (!conflict) return null;
  if (conflict.kind === 'moves-there-next') {
    return (
      <MoveNote tone="warning">
        {t('timeline.conflict.next', { date: formatDate(conflict.on) })}
      </MoveNote>
    );
  }
  return (
    <MoveNote tone="warning">
      {isOutside
        ? t('timeline.conflict.outside')
        : t('timeline.conflict.sameHive')}
    </MoveNote>
  );
};

export const MoveHiveField = ({
  hint,
  ...select
}: {
  hint?: string | null;
  value: string;
  onValueChange: (hiveId: string) => void;
  excludeHiveId?: string | null;
  placeholder?: string;
}) => {
  const { t } = useTranslation('queen');
  const id = useId();
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{t('transfer.moveTo')}</Label>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      <HiveSelect
        id={id}
        scope="editable"
        noneLabel={t('transfer.removeFromHive')}
        className="w-full"
        {...select}
      />
    </div>
  );
};

export const MoveDateField = ({
  label,
  date,
  onDateChange,
  placeholder,
}: {
  label: string;
  date: Date | undefined;
  onDateChange: (date: Date) => void;
  placeholder?: string;
}) => {
  const id = useId();
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <DatePickerPopover
        id={id}
        date={date}
        placeholder={placeholder}
        onDateChange={day =>
          day && onDateChange(date ? atTimeOf(day, date) : day)
        }
      />
    </div>
  );
};

/** Reason and notes. */
export const MoveTextFields = ({
  reason,
  onReasonChange,
  notes,
  onNotesChange,
}: {
  reason: string;
  onReasonChange: (reason: string) => void;
  notes: string;
  onNotesChange: (notes: string) => void;
}) => {
  const { t } = useTranslation('queen');
  const id = useId();
  return (
    <>
      <div className="space-y-2">
        <Label htmlFor={`${id}-reason`}>{t('transfer.reason')}</Label>
        <Input
          id={`${id}-reason`}
          value={reason}
          onChange={e => onReasonChange(e.target.value)}
          placeholder={t('transfer.reasonPlaceholder')}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${id}-notes`}>{t('transfer.notes')}</Label>
        <Textarea
          id={`${id}-notes`}
          value={notes}
          onChange={e => onNotesChange(e.target.value)}
          placeholder={t('transfer.notesPlaceholder')}
        />
      </div>
    </>
  );
};
