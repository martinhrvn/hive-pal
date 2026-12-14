/**
 * Country helpers for the admin user filter, tables and the map popups.
 *
 * Names come from `Intl.DisplayNames`, so they follow the interface language
 * without adding a translation key per country.
 */

const displayNamesCache = new Map<string, Intl.DisplayNames>();

const getDisplayNames = (language: string): Intl.DisplayNames | null => {
  if (typeof Intl.DisplayNames !== 'function') return null;
  let displayNames = displayNamesCache.get(language);
  if (!displayNames) {
    try {
      displayNames = new Intl.DisplayNames([language], { type: 'region' });
      displayNamesCache.set(language, displayNames);
    } catch {
      return null;
    }
  }
  return displayNames;
};

/** Localized country name, or the code when the platform cannot resolve it. */
export function countryName(code: string, language: string): string {
  const displayNames = getDisplayNames(language);
  if (!displayNames) return code;
  try {
    return displayNames.of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
}

const REGIONAL_INDICATOR_A = 0x1f1e6;
const LATIN_CAPITAL_A = 65;

/** Regional-indicator flag for a two-letter code; empty for anything else. */
export function countryFlag(code: string): string {
  if (!/^[A-Za-z]{2}$/.test(code)) return '';
  return String.fromCodePoint(
    ...[...code.toUpperCase()].map(
      letter =>
        REGIONAL_INDICATOR_A +
        (letter.codePointAt(0) ?? LATIN_CAPITAL_A) -
        LATIN_CAPITAL_A,
    ),
  );
}

export interface CountryOption {
  code: string;
  name: string;
}

/** The given country codes as options, sorted by localized name. */
export function countryOptions(
  language: string,
  codes: readonly string[],
): CountryOption[] {
  return codes
    .map(code => ({ code, name: countryName(code, language) }))
    .sort((a, b) => a.name.localeCompare(b.name, language));
}
