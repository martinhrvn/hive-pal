import { describe, expect, it } from 'vitest';
import { toTraceabilityData, toTraceabilityJson } from './harvest-traceability';

describe('harvest traceability mapping', () => {
  it('keeps the calendar date and exact moisture in both directions', () => {
    const data = toTraceabilityData({
      moisture: 17.8,
      honeyType: 'Linden',
      bestBefore: '2028-06-30',
    });
    expect(data.bestBefore).toEqual(new Date('2028-06-30T00:00:00.000Z'));
    expect(
      toTraceabilityJson({
        lot: { number: 'L-1' },
        moisture: 17.8,
        honeyType: 'Linden',
        bestBefore: data.bestBefore as Date,
      }),
    ).toEqual({
      lotNumber: 'L-1',
      moisture: 17.8,
      honeyType: 'Linden',
      bestBefore: '2028-06-30',
    });
  });

  it('separates cleared fields from untouched ones', () => {
    const data = toTraceabilityData({
      bestBefore: null,
      moisture: 0,
    });
    expect(data).toMatchObject({
      bestBefore: null,
      moisture: 0,
    });
    expect(data.honeyType).toBeUndefined();
  });
});
