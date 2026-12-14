import { describe, expect, it } from 'vitest';
import { countryCodeForCoordinates } from './country';

describe('countryCodeForCoordinates', () => {
  it('resolves a city to its country', () => {
    // Bratislava
    expect(countryCodeForCoordinates(48.1486, 17.1077)).toBe('SK');
  });

  it('resolves another continent correctly', () => {
    // Berlin
    expect(countryCodeForCoordinates(52.52, 13.405)).toBe('DE');
  });

  it('returns null for missing or invalid coordinates', () => {
    expect(countryCodeForCoordinates(null, 17.1077)).toBeNull();
    expect(countryCodeForCoordinates(48.1486, undefined)).toBeNull();
    expect(countryCodeForCoordinates(Number.NaN, 17.1077)).toBeNull();
  });

  it('returns null for a point on open water', () => {
    // North Pole; the coder has no country there.
    expect(countryCodeForCoordinates(90, 0)).toBeNull();
  });
});
