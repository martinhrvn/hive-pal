import { format } from 'date-fns';

/** Local calendar day in the format date inputs use. */
export const toDateInput = (date: Date) => format(date, 'yyyy-MM-dd');

/** Midday local time, so the day can't slip into a neighbouring one elsewhere. */
export const middayOf = (dateInput: string) =>
  new Date(`${dateInput}T12:00:00`);

/** When it happened: right now if it was today, midday on an earlier day. */
export const eventDate = (dateInput: string) => {
  const now = new Date();
  return dateInput === toDateInput(now) ? now : middayOf(dateInput);
};
