import { describe, it, expect } from 'vitest';
import {
  endsBeforeStart,
  parseDurationDays,
  treatmentEnd,
  treatmentWithdrawalUntil,
} from 'shared-schemas';

const start = new Date('2026-06-01T10:00:00.000Z');
const day = (n: number) => new Date(start.getTime() + n * 86_400_000);

describe('parseDurationDays', () => {
  it.each([
    ['14 days', 14],
    ['21', 21],
    ['2 weeks', 14],
    ['2 týždne', 14],
    ['14 Tage', 14],
    ['until empty', null],
    [null, null],
  ])('%s -> %s', (text, days) => {
    expect(parseDurationDays(text)).toBe(days);
  });
});

describe('endsBeforeStart', () => {
  it.each([
    [day(-1), true],
    [start, false],
    [day(1), false],
    [null, false],
    [undefined, false],
  ])('%s -> %s', (endDate, expected) => {
    expect(endsBeforeStart({ date: start, endDate })).toBe(expected);
  });
});

describe('treatmentEnd', () => {
  it('prefers the end date over the free-text duration', () => {
    expect(
      treatmentEnd({ date: start, endDate: day(42), duration: '7 days' }),
    ).toEqual(day(42));
  });

  it('falls back to the duration of older records', () => {
    expect(treatmentEnd({ date: start, duration: '7 days' })).toEqual(day(7));
  });

  it('is unknown without either', () => {
    expect(treatmentEnd({ date: start })).toBeNull();
  });

  it('never ends before it starts', () => {
    expect(treatmentEnd({ date: start, endDate: day(-3) })).toEqual(start);
  });
});

describe('treatmentWithdrawalUntil', () => {
  it('counts from the end of the treatment', () => {
    expect(
      treatmentWithdrawalUntil({ date: start, endDate: day(42) }, 10),
    ).toEqual(day(52));
  });

  it('counts from the treatment date when the end is unknown', () => {
    expect(treatmentWithdrawalUntil({ date: start }, 10)).toEqual(day(10));
  });

  it('has no waiting time, even mid-treatment, for a zero-day product', () => {
    expect(
      treatmentWithdrawalUntil({ date: start, endDate: day(42) }, 0),
    ).toEqual(start);
  });
});
