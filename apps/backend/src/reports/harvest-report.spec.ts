import { describe, expect, it } from 'vitest';
import type { HarvestReportRow } from 'shared-schemas';
import { harvestCsvLines, harvestPdfLines } from './harvest-report';

const row: HarvestReportRow = {
  harvestId: 'h1',
  date: '2026-07-01T10:00:00.000Z',
  weightKg: 12.5,
  lotNumber: 'L-1',
  moisture: 0,
  honeyType: 'Linden, "forest"',
  bestBefore: '2028-06-30',
};
const empty: HarvestReportRow = {
  ...row,
  weightKg: null,
  lotNumber: null,
  moisture: null,
  honeyType: null,
  bestBefore: null,
};

describe('harvestCsvLines', () => {
  it('keeps columns aligned for punctuation and missing values', () => {
    expect(harvestCsvLines([row, empty])).toEqual([
      'Harvests',
      'Date,Weight (kg),Lot Number,Moisture (%),Honey Type,Best Before',
      '2026-07-01,12.5,L-1,0,"Linden, ""forest""",2028-06-30',
      '2026-07-01,,,,,',
    ]);
  });

  it('uses the calendar day of the given time zone', () => {
    // 1 July picked in Bratislava is stored as local midnight in UTC.
    const picked = { ...empty, date: '2026-06-30T22:00:00.000Z' };
    expect(harvestCsvLines([picked], 'Europe/Bratislava')[2]).toBe(
      '2026-07-01,,,,,',
    );
    expect(harvestCsvLines([picked])[2]).toBe('2026-06-30,,,,,');
  });

  it('neutralizes formulas in lot numbers', () => {
    const [, , line] = harvestCsvLines([{ ...row, lotNumber: '=1+1' }]);
    expect(line).toContain(",'=1+1,");
  });
});

describe('harvestPdfLines', () => {
  it('lists the recorded values, including zero moisture', () => {
    expect(harvestPdfLines(row)).toEqual([
      'Weight: 12.5 kg',
      'Lot Number: L-1',
      'Moisture: 0%',
      'Honey Type: Linden, "forest"',
      'Best Before: 2028-06-30',
    ]);
  });

  it('leaves out missing values', () => {
    expect(harvestPdfLines(empty)).toEqual([]);
  });
});
