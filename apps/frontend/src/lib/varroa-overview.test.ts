import { describe, expect, it } from 'vitest';
import {
  type ActionResponse,
  ActionType,
  resolveVarroaSettings,
} from 'shared-schemas';
import { sortByVarroaUrgency, summarizeHiveVarroa } from './varroa-overview';

const now = new Date('2026-08-20T12:00:00Z');
const action = (day: string, details: ActionResponse['details']) =>
  ({
    id: `${day}-${details.type}`,
    hiveId: 'h1',
    type: details.type,
    date: `${day}T10:00:00Z`,
    details,
  }) as ActionResponse;
const drop = (day: string, mites: number, days = 3) =>
  action(day, {
    type: ActionType.VARROA_COUNT,
    method: 'NATURAL_DROP',
    mites,
    days,
  });
const wash = (day: string, mites: number) =>
  action(day, {
    type: ActionType.VARROA_COUNT,
    method: 'ALCOHOL_WASH',
    mites,
    sampleSize: 300,
  });
const treatment = (day: string) =>
  action(day, { type: ActionType.TREATMENT, product: 'Oxalic', unit: 'ml' });

const settings = resolveVarroaSettings();
const summarize = (...actions: ActionResponse[]) =>
  summarizeHiveVarroa('h1', actions, settings, now);

describe('summarizeHiveVarroa', () => {
  it('is null without a count', () => {
    expect(summarize(treatment('2026-08-01'))).toBeNull();
  });

  it('rates the latest count against its threshold', () => {
    expect(summarize(drop('2026-08-10', 30))?.status).toBe('high');
    expect(summarize(drop('2026-08-10', 15))?.status).toBe('watch');
    expect(summarize(drop('2026-08-10', 14))?.status).toBe('low');
    expect(summarize(wash('2026-08-10', 9))?.status).toBe('high');
    expect(summarize(wash('2026-05-10', 9))?.status).toBe('outdated');
  });

  it('is handled once treated after the high count', () => {
    expect(
      summarize(wash('2026-08-10', 9), treatment('2026-08-11'))?.status,
    ).toBe('handled');
  });

  it('keeps a treatment drop out of the rating and the average', () => {
    const summary = summarize(
      drop('2026-07-20', 12),
      treatment('2026-08-08'),
      drop('2026-08-10', 120),
    );
    expect(summary?.status).toBe('afterTreatment');
    expect(summary?.yearAverage).toEqual({ value: 4, counts: 1 });
    expect(summary?.trend).toBeNull();
  });

  it('weights the average by days and compares like with like', () => {
    const summary = summarize(
      drop('2026-06-01', 2, 1),
      wash('2026-06-15', 12),
      drop('2026-08-01', 18, 9),
      drop('2025-08-01', 300),
    );
    expect(summary?.yearAverage).toEqual({ value: 2, counts: 2 });
    expect(summary?.trend).toBe('flat');
    expect(summary?.points).toHaveLength(3);
  });
});

it('puts the most urgent hive first across units', () => {
  const make = (hiveId: string, ...actions: ActionResponse[]) =>
    summarizeHiveVarroa(hiveId, actions, settings, now)!;
  const order = sortByVarroaUrgency(
    [
      make('low', drop('2026-08-10', 3)),
      make('4%', wash('2026-08-10', 12)),
      make('20/day', drop('2026-08-10', 60)),
      make('watch', wash('2026-08-10', 6)),
    ],
    settings,
  ).map(s => s.hiveId);
  expect(order).toEqual(['20/day', '4%', 'watch', 'low']);
});
