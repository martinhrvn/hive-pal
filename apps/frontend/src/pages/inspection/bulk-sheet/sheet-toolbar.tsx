import type { ReactNode } from 'react';
import { CalendarIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { InspectionDateTimePicker } from '@/components/inspection-date-time-picker';
import { useDateFormat } from '@/hooks/use-date-format';

interface SheetToolbarProps {
  date: Date;
  isAllDay: boolean;
  onDateChange: (date: Date) => void;
  onIsAllDayChange: (isAllDay: boolean) => void;
  /** Weather control and column picker, laid out after the date. */
  children: ReactNode;
}

/** The sheet's shared header: date and time, then whatever follows. */
export const SheetToolbar = ({
  date,
  isAllDay,
  onDateChange,
  onIsAllDayChange,
  children,
}: SheetToolbarProps) => {
  const { formatDate, weekStartsOn } = useDateFormat();

  // Picking a day keeps the time already set.
  const handleDaySelect = (day: Date | undefined) => {
    if (!day) return;
    const next = new Date(day);
    next.setHours(date.getHours(), date.getMinutes(), 0, 0);
    onDateChange(next);
  };

  return (
    <div className="flex flex-col gap-4 rounded-xl border bg-card p-4 shadow-sm lg:flex-row lg:flex-wrap lg:items-center lg:gap-x-6">
      <div className="flex flex-wrap items-center gap-3">
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" className="justify-start font-normal">
              <CalendarIcon className="size-4" />
              {formatDate(date)}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <Calendar
              mode="single"
              selected={date}
              onSelect={handleDaySelect}
              weekStartsOn={weekStartsOn}
              autoFocus
            />
          </PopoverContent>
        </Popover>
        <InspectionDateTimePicker
          date={date}
          isAllDay={isAllDay}
          onDateChange={onDateChange}
          onIsAllDayChange={onIsAllDayChange}
          switchId="bulk-inspection-all-day"
        />
      </div>
      {children}
    </div>
  );
};
