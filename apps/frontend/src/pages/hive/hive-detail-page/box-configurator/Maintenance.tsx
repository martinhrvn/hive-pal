import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarIcon, Wrench } from 'lucide-react';
import { toast } from 'sonner';
import { ActionType } from 'shared-schemas';
import { useActions, useCreateAction } from '@/api/hooks/useActions';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { useDateFormat } from '@/hooks/use-date-format';

type MaintenanceStatus = 'CLEANED' | 'REPLACED';

interface MaintenanceProps {
  hiveId: string;
  component: 'BOX' | 'BOTTOM_BOARD' | 'COVER';
}

const STATUS_LABELS = {
  CLEANED: 'form.actions.maintenance_section.cleaned',
  REPLACED: 'form.actions.maintenance_section.replaced',
} as const;

const TEXT_BUTTON_CLASS =
  'flex items-center gap-1 rounded-sm text-xs text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring';

/** What was last done to this part of the hive: "Cleaned 5/1/2026". */
const useLastMaintenance = ({ hiveId, component }: MaintenanceProps) => {
  const { t } = useTranslation('inspection');
  const { formatDate } = useDateFormat();
  const { data: actions } = useActions({
    hiveId,
    type: ActionType.MAINTENANCE,
  });
  // The API returns the latest first.
  for (const { date, details } of actions ?? []) {
    if (
      details?.type === ActionType.MAINTENANCE &&
      details.component === component
    ) {
      return `${t(STATUS_LABELS[details.status])} ${formatDate(date)}`;
    }
  }
  return null;
};

/** Records that a part of the hive was cleaned or replaced. Saves at once. */
const MaintenanceForm = ({
  hiveId,
  component,
  onSaved,
}: MaintenanceProps & { onSaved?: () => void }) => {
  const { t } = useTranslation('inspection');
  const { formatDate } = useDateFormat();
  const [date, setDate] = useState(() => new Date());
  const [isPickingDate, setIsPickingDate] = useState(false);
  const createAction = useCreateAction();

  const save = async (status: MaintenanceStatus) => {
    try {
      await createAction.mutateAsync({
        hiveId,
        type: ActionType.MAINTENANCE,
        details: { type: ActionType.MAINTENANCE, component, status },
        date: date.toISOString(),
      });
      toast.success(
        t('form.actions.maintenance_section.savedToast', {
          status: t(STATUS_LABELS[status]),
          date: formatDate(date),
        }),
      );
      onSaved?.();
    } catch {
      toast.error(t('form.actions.maintenance_section.saveError'));
    }
  };

  return (
    <div className="space-y-3">
      <button
        type="button"
        aria-expanded={isPickingDate}
        className={TEXT_BUTTON_CLASS}
        onClick={() => setIsPickingDate(open => !open)}
      >
        <CalendarIcon className="size-3.5" />
        {formatDate(date)}
      </button>

      {isPickingDate ? (
        <Calendar
          mode="single"
          selected={date}
          onSelect={picked => {
            if (picked) setDate(picked);
            setIsPickingDate(false);
          }}
          autoFocus
        />
      ) : null}

      <div className="flex gap-2">
        {(['CLEANED', 'REPLACED'] as const).map(status => (
          <Button
            key={status}
            type="button"
            size="sm"
            variant="outline"
            disabled={createAction.isPending}
            onClick={() => save(status)}
          >
            {t(STATUS_LABELS[status])}
          </Button>
        ))}
      </div>
    </div>
  );
};

/** For the cover and the bottom board: a wrench that opens the form. */
export const MaintenancePopover = (props: MaintenanceProps) => {
  const { t } = useTranslation('inspection');
  const [open, setOpen] = useState(false);
  const last = useLastMaintenance(props);
  const title = t('form.actions.maintenance_section.title');

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" className={TEXT_BUTTON_CLASS} title={title}>
          <Wrench className="size-3.5" />
          {last ? <span>{last}</span> : null}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-auto space-y-3 p-3" align="start">
        <p className="text-sm font-medium">{title}</p>
        <MaintenanceForm {...props} onSaved={() => setOpen(false)} />
      </PopoverContent>
    </Popover>
  );
};

/** For the settings panel: the form itself, under what was done last. */
export const MaintenanceInline = (props: MaintenanceProps) => {
  const last = useLastMaintenance(props);
  return (
    <div className="space-y-3">
      {last ? <p className="text-xs text-muted-foreground">{last}</p> : null}
      <MaintenanceForm {...props} />
    </div>
  );
};
