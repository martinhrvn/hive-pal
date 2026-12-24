import { describe, expect, it } from 'vitest';
import { toTraceabilityData, toTraceabilityJson } from './harvest-traceability';

describe('harvest traceability mapping', () => {
  it('keeps the calendar date and exact moisture in both directions', () => {
    const data = toTraceabilityData({
      lotNumber: 'L-1',
      moisture: 17.8,
      honeyType: 'Linden',
      bestBefore: '2028-06-30',
    });
    expect(data.bestBefore).toEqual(new Date('2028-06-30T00:00:00.000Z'));
    expect(
      toTraceabilityJson({
        lotNumber: 'L-1',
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
      lotNumber: null,
      bestBefore: null,
      moisture: 0,
    });
    expect(data).toMatchObject({
      lotNumber: null,
      bestBefore: null,
      moisture: 0,
    });
    expect(data.honeyType).toBeUndefined();
  });
});
