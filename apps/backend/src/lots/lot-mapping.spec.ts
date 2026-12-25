import { describe, expect, it } from 'vitest';
import {
  lotNumberPatternSchema,
  lotNumberPeriod,
  renderLotNumber,
} from 'shared-schemas';
import { sumWeights } from './lot-mapping';
import { yearIn } from './lot-numbers.service';

const weight = (totalWeight: number | null, totalWeightUnit = 'kg') => ({
  totalWeight,
  totalWeightUnit,
});

describe('sumWeights', () => {
  it.each([
    [[weight(10), weight(2.55)], 12.6, 'kg'],
    [[weight(10, 'lb'), weight(5, 'lb')], 15, 'lb'],
    [[weight(10, 'lb'), weight(10)], 14.5, 'kg'],
    [[weight(10, 'lb'), weight(null)], 10, 'lb'],
    [[weight(null)], null, 'kg'],
    [[], null, 'kg'],
  ])('%j', (harvests, totalWeight, totalWeightUnit) => {
    expect(sumWeights(harvests)).toEqual({ totalWeight, totalWeightUnit });
  });
});

describe('lot numbers', () => {
  it('fills in the year and a padded sequence', () => {
    const render = (pattern: string, seq: number) =>
      renderLotNumber(pattern, { year: 2026, seq });
    expect(render('L{{year}}-{{seq}}', 7)).toBe('L2026-007');
    expect(render('{{seq}}', 1234)).toBe('1234');
  });

  it('restarts per year only when the pattern has one', () => {
    expect(lotNumberPeriod('L{{year}}-{{seq}}', 2026)).toBe('2026');
    expect(lotNumberPeriod('L{{seq}}', 2026)).toBe('');
  });

  it.each(['L{{year}}', 'L{{seq}}{{month}}', 'L{seq}', ''])(
    'rejects the pattern "%s"',
    (pattern) => {
      expect(lotNumberPatternSchema.safeParse(pattern).success).toBe(false);
    },
  );

  it('takes the year from the local calendar', () => {
    const newYear = new Date('2025-12-31T23:30:00.000Z');
    expect(yearIn(newYear, 'Europe/Bratislava')).toBe(2026);
    expect(yearIn(newYear)).toBe(2025);
  });
});
