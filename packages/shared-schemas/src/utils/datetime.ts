import { z } from 'zod';

/**
 * ISO 8601 date-time for request input. Accepts a UTC offset
 * (2026-10-23T08:00:00+02:00) as well as Z, since clients working in local
 * time send offsets; zod's default `.datetime()` only accepts Z.
 */
export const isoDateTime = () => z.iso.datetime({ offset: true });

/** Whether this is a known IANA time zone, such as `Europe/Bratislava`. */
export const isTimeZone = (value: string): boolean => {
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
};
