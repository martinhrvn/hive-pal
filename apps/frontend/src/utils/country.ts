/**
 * Country helpers for the admin user filter and the map popups.
 *
 * Names come from `Intl.DisplayNames`, so they follow the interface language
 * without adding a translation key per country.
 */

const ISO_COUNTRY_CODES =
  'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW';

/** All ISO 3166-1 alpha-2 country codes we offer, in code order. */
export const COUNTRY_CODES: readonly string[] = ISO_COUNTRY_CODES.split(' ');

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

/** Regional-indicator flag for a two-letter code; empty for anything else. */
export function countryFlag(code: string): string {
  if (!/^[A-Za-z]{2}$/.test(code)) return '';
  const base = 0x1f1e6;
  return String.fromCodePoint(
    ...code
      .toUpperCase()
      .split('')
      .map(letter => base + letter.charCodeAt(0) - 65),
  );
}

export interface CountryOption {
  code: string;
  name: string;
}

/** Options sorted by localized name, optionally limited to the given codes. */
export function countryOptions(
  language: string,
  codes: readonly string[] = COUNTRY_CODES,
): CountryOption[] {
  return codes
    .map(code => ({ code, name: countryName(code, language) }))
    .sort((a, b) => a.name.localeCompare(b.name, language));
}
