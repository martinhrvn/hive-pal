import { z } from 'zod';

/** ISO 3166-1 alpha-2 country code, stored upper-case. */
export const countryCodeSchema = z
  .string()
  .regex(/^[A-Z]{2}$/, 'Expected an ISO 3166-1 alpha-2 country code');

export type CountryCode = z.infer<typeof countryCodeSchema>;
