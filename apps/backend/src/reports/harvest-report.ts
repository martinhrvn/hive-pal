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
    return `"${stringValue.replace(/"/g, '""')}"`;
  }
  return stringValue;
};

const CSV_HEADER =
  'Date,Weight (kg),Lot Number,Moisture (%),Honey Type,Best Before';

/** The harvests section of the CSV report. */
export const harvestCsvLines = (rows: HarvestReportRow[]): string[] => [
  'Harvests',
  CSV_HEADER,
  ...rows.map((row) =>
    [
      row.date.slice(0, 10),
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
