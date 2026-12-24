import type { SmokeApi } from '../tests/smoke/fixtures';
import type { Demo } from './guide.fixture';

/**
 * Three hives with a different varroa story: Hive 1 climbs towards the
 * threshold (alcohol wash), Hive 2 stays low on the sticky board, and Hive 3
 * was high, got treated, and dropped.
 */
export async function seedVarroaHistory(api: SmokeApi, hives: Demo['hives']) {
  const wash = (hive: keyof Demo['hives'], days: number, mites: number) =>
    api.createAction({
      hiveId: hives[hive].id,
      date: daysFromNow(-days).toISOString(),
      details: {
        type: 'VARROA_COUNT',
        method: 'ALCOHOL_WASH',
        mites,
        sampleSize: 300,
      },
    });
  const board = (days: number, mites: number) =>
    api.createAction({
      hiveId: hives['Hive 2'].id,
      date: daysFromNow(-days).toISOString(),
      details: { type: 'VARROA_COUNT', method: 'NATURAL_DROP', mites, days: 3 },
    });

  for (const { id } of Object.values(hives))
    await api.createInspection({
      hiveId: id,
      date: daysFromNow(-6).toISOString(),
      observations: { strength: 7, queenSeen: true },
    });
  await wash('Hive 1', 76, 2);
  await wash('Hive 1', 48, 4);
  await wash('Hive 1', 21, 7);
  await board(70, 6);
  await board(42, 9);
  await board(14, 9);
  await wash('Hive 3', 63, 6);
  await wash('Hive 3', 49, 11);
  await api.createAction({
    hiveId: hives['Hive 3'].id,
    date: daysFromNow(-47).toISOString(),
    details: {
      type: 'TREATMENT',
      product: 'Formic Acid',
      quantity: 60,
      unit: 'ml',
      endDate: daysFromNow(-37).toISOString(),
      miteCountMethod: 'ALCOHOL_WASH',
      miteCountBefore: 11,
      miteCountAfter: 1,
      miteSampleSize: 300,
    },
  });
  await wash('Hive 3', 20, 1);
}

/** Noon, `days` days from today (negative: ago). */
export function daysFromNow(days: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(12, 0, 0, 0);
  return d;
}
