import type { HarvestReportRow } from 'shared-schemas';

export const escapeCsv = (
  value: string | number | null | undefined,
): string => {
  if (value === null || value === undefined) {
    return '';
  }
  let stringValue = String(value);
  // Spreadsheets evaluate text starting with these characters as a formula,
  // even inside CSV quotes. A leading ' forces them to treat it as text.
  if (typeof value === 'string' && /^[=+\-@\t\r\n]/.test(stringValue)) {
    stringValue = `'${stringValue}`;
  }
  // Semicolons and tabs are column separators in some spreadsheet locales.
  if (/[",;\t\r\n]/.test(stringValue)) {
    return `"${stringValue.replaceAll('"', '""')}"`;
  }
  return stringValue;
};

const CSV_HEADER =
  'Date,Weight (kg),Lot Number,Moisture (%),Honey Type,Best Before';

export const isTimeZone = (value: string): boolean => {
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
};

/**
 * The harvest's calendar day (YYYY-MM-DD) where the user is. Harvest dates are
 * stored as instants, so the UTC day can be the day before the one picked.
 */
export const harvestDay = (row: HarvestReportRow, timeZone = 'UTC'): string =>
  // The Swedish locale formats dates as YYYY-MM-DD.
  new Intl.DateTimeFormat('sv-SE', { timeZone }).format(new Date(row.date));

/** The harvests section of the CSV report. */
export const harvestCsvLines = (
  rows: HarvestReportRow[],
  timeZone?: string,
): string[] => [
  'Harvests',
  CSV_HEADER,
  ...rows.map((row) =>
    [
      harvestDay(row, timeZone),
      row.weightKg,
      row.lotNumber,
      row.moisture,
      row.honeyType,
      row.bestBefore,
    ]
      .map(escapeCsv)
      .join(','),
  ),
];

/** One harvest's recorded values for the PDF report; missing ones are left out. */
export const harvestPdfLines = (row: HarvestReportRow): string[] => {
  const values: [string, string | number | null, string?][] = [
    ['Weight', row.weightKg, ' kg'],
    ['Lot Number', row.lotNumber],
    ['Moisture', row.moisture, '%'],
    ['Honey Type', row.honeyType],
    ['Best Before', row.bestBefore],
  ];
  return values
    .filter(([, value]) => value !== null)
    .map(([label, value, unit = '']) => `${label}: ${value}${unit}`);
};
