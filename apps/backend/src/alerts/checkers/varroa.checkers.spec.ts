import type { VarroaSettings } from 'shared-schemas';
import { HiveContext } from '../interfaces';
import {
  VarroaCountOverdueChecker,
  VarroaThresholdChecker,
} from './varroa.checkers';

const DAY_MS = 24 * 60 * 60 * 1000;
const now = new Date('2026-07-30T02:00:00Z');
const daysAgo = (days: number) => new Date(now.getTime() - days * DAY_MS);
const context = { userId: 'system', apiaryId: 'apiary-1', currentTime: now };

type Varroa = NonNullable<HiveContext['varroa']>;

const hive = (
  varroa: Partial<Varroa>,
  settings?: VarroaSettings,
  extra: Partial<HiveContext> = {},
): HiveContext => ({
  hiveId: 'hive-1',
  name: 'Hive 01',
  settings: null,
  apiarySettings: settings && { varroa: settings },
  status: 'ACTIVE',
  createdAt: daysAgo(400),
  varroa: {
    latestCount: null,
    lastCountDate: null,
    lastControlDate: null,
    lastTreatmentDate: null,
    ...varroa,
  },
  ...extra,
});

const wash = (mites: number, days = 2): Varroa['latestCount'] => ({
  actionId: 'count-1',
  date: daysAgo(days),
  method: 'ALCOHOL_WASH',
  mites,
  sampleSize: 300,
});

const drop = (mites: number): Varroa['latestCount'] => ({
  actionId: 'count-1',
  date: daysAgo(2),
  method: 'NATURAL_DROP',
  mites,
  days: 3,
});

describe('VarroaThresholdChecker', () => {
  const check = (h: HiveContext) =>
    new VarroaThresholdChecker().checkHive(h, context);

  it('alerts at the default 3% threshold', () => {
    const [issue] = check(hive({ latestCount: wash(9) }));
    expect(issue).toMatchObject({ type: 'varroa_high', severity: 'HIGH' });
    expect(issue.message).toBe(
      'High varroa count in hive "Hive 01": 3% infestation (threshold 3%)',
    );
    expect(check(hive({ latestCount: wash(8) }))).toEqual([]);
  });

  it('uses the apiary threshold for the unit of the count', () => {
    expect(
      check(hive({ latestCount: wash(6) }, { thresholdPercent: 2 })),
    ).toHaveLength(1);
    expect(check(hive({ latestCount: drop(29) }))).toEqual([]);
    expect(check(hive({ latestCount: drop(30) }))[0].message).toContain(
      '10 mites/day (threshold 10 mites/day)',
    );
  });

  it('is off when the threshold is null', () => {
    expect(
      check(hive({ latestCount: wash(30) }, { thresholdPercent: null })),
    ).toEqual([]);
  });

  it('clears once something was done on or after the count', () => {
    const latestCount = wash(12, 5);
    expect(check(hive({ latestCount, lastControlDate: daysAgo(5) }))).toEqual(
      [],
    );
    expect(
      check(hive({ latestCount, lastControlDate: daysAgo(6) })),
    ).toHaveLength(1);
  });

  it('ignores counts too old to describe the colony', () => {
    expect(check(hive({ latestCount: wash(12, 61) }))).toEqual([]);
  });

  it('does not alert for the natural drop a treatment causes', () => {
    const treatedAt = (days: number) => ({
      lastControlDate: daysAgo(days),
      lastTreatmentDate: daysAgo(days),
    });
    expect(check(hive({ latestCount: drop(120), ...treatedAt(5) }))).toEqual(
      [],
    );
    expect(
      check(hive({ latestCount: drop(120), ...treatedAt(20) })),
    ).toHaveLength(1);
    // A bee sample still counts the mites that survived
    expect(
      check(hive({ latestCount: wash(12), ...treatedAt(5) })),
    ).toHaveLength(1);
  });

  it('gives each count its own occurrence', () => {
    const [a] = check(hive({ latestCount: wash(9) }));
    const [b] = check(hive({ latestCount: wash(12) }));
    expect(a.occurrence).not.toBe(b.occurrence);
  });
});

describe('VarroaCountOverdueChecker', () => {
  const check = (h: HiveContext) =>
    new VarroaCountOverdueChecker().checkHive(h, context);

  it('is off by default', () => {
    expect(check(hive({}))).toEqual([]);
  });

  it('reminds once the interval has passed since the last count', () => {
    const settings = { reminderDays: 30 };
    expect(check(hive({ lastCountDate: daysAgo(29) }, settings))).toEqual([]);
    expect(
      check(hive({ lastCountDate: daysAgo(30) }, settings))[0],
    ).toMatchObject({
      type: 'varroa_count_overdue',
      severity: 'LOW',
      message:
        'Varroa count due in hive "Hive 01": none logged in the last 30 days',
    });
  });

  it('gives a new hive one interval before the first reminder', () => {
    const settings = { reminderDays: 30 };
    expect(check(hive({}, settings, { createdAt: daysAgo(10) }))).toEqual([]);
    expect(check(hive({}, settings))).toHaveLength(1);
  });

  it('is quiet in a season without inspections', () => {
    const season = {
      id: '33333333-3333-4333-8333-333333333333',
      name: 'Pause',
      start: { month: 7, day: 1 },
      end: { month: 8, day: 31 },
      inspectionsPaused: true,
      feeding: { enabled: false, targetKg: null },
    };
    expect(
      check(
        hive({}, undefined, {
          apiarySettings: { seasons: [season], varroa: { reminderDays: 30 } },
        }),
      ),
    ).toEqual([]);
  });
});
