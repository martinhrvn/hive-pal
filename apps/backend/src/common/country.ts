import { iso1A2Code } from '@rapideditor/country-coder';

/**
 * Resolve the ISO 3166-1 alpha-2 country code for a coordinate.
 *
 * Runs entirely locally (no network); the lookup is a point-in-polygon test
 * against simplified borders, which is precise enough for a country filter but
 * can be wrong right on a border or on water.
 */
export function countryCodeForCoordinates(
  latitude: number | null | undefined,
  longitude: number | null | undefined,
): string | null {
  if (typeof latitude !== 'number' || typeof longitude !== 'number') {
    return null;
  }
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return null;
  }

  return iso1A2Code([longitude, latitude]) ?? null;
}
