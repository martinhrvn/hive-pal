import { describe, expect, it } from 'vitest';
import { treatmentEfficacy, varroaLoad } from 'shared-schemas';

describe('varroaLoad', () => {
  it('gives % infestation for a bee sample', () => {
    expect(
      varroaLoad({ method: 'ALCOHOL_WASH', mites: 9, sampleSize: 300 }),
    ).toEqual({ value: 3, unit: 'PERCENT' });
    expect(
      varroaLoad({ method: 'SUGAR_ROLL', mites: 6, sampleSize: 300, days: 2 }),
    ).toEqual({ value: 2, unit: 'PERCENT' });
  });

  it('gives mites/day for a natural drop board', () => {
    expect(varroaLoad({ method: 'NATURAL_DROP', mites: 21, days: 7 })).toEqual({
      value: 3,
      unit: 'MITES_PER_DAY',
    });
  });

  it('cannot normalise a count without its sample size or days', () => {
    expect(varroaLoad({ method: 'NATURAL_DROP', mites: 21 })).toBeNull();
    expect(varroaLoad({ method: 'CO2', mites: 4, days: 3 })).toBeNull();
    expect(
      varroaLoad({ method: 'ALCOHOL_WASH', mites: 4, sampleSize: 0 }),
    ).toBeNull();
  });

  it('uses whichever of sample size or days OTHER was given', () => {
    expect(varroaLoad({ method: 'OTHER', mites: 3, sampleSize: 100 })).toEqual({
      value: 3,
      unit: 'PERCENT',
    });
    expect(varroaLoad({ method: 'OTHER', mites: 10, days: 5 })).toEqual({
      value: 2,
      unit: 'MITES_PER_DAY',
    });
  });
});

describe('treatmentEfficacy', () => {
  it('is the drop from before to after in percent', () => {
    expect(treatmentEfficacy({ miteCountBefore: 20, miteCountAfter: 3 })).toBe(
      85,
    );
    expect(treatmentEfficacy({ miteCountBefore: 10, miteCountAfter: 12 })).toBe(
      -20,
    );
  });

  it('is null without both counts or without mites to begin with', () => {
    expect(treatmentEfficacy({ miteCountBefore: 20 })).toBeNull();
    expect(
      treatmentEfficacy({ miteCountBefore: 0, miteCountAfter: 0 }),
    ).toBeNull();
  });
});
