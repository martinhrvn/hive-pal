import { describe, expect, it } from 'vitest';
import { addDays } from 'date-fns';
import { SPLIT_FOLLOW_UP_DAYS } from 'shared-schemas';
import { datePlan } from '@/components/tool-page/day-plan';
import { getQueenColorForYear } from '@/lib/queen-utils';
import { varroaLevel } from '@/lib/varroa-overview';
import { fillJars, honeyVolumeMl, usableHoneyGrams } from '../honey-jar-math';
import {
  QUEEN_REARING_ANCHORS,
  QUEEN_REARING_STEPS,
  graftingDay,
} from '../queen-rearing-plan';
import { SPLIT_PLAN_SOURCES, splitPlan } from '../split-plan';
import { syrupForSugar, syrupForVolume } from '../syrup-math';
import { storesInFrames, winterFeedPlan } from '../winter-feed-math';

describe('syrup', () => {
  it('fills the container with 1:1 syrup', () => {
    const batch = syrupForVolume(1, '1:1');
    expect(batch.waterGrams).toBeCloseTo(613.5, 1);
    expect(batch.sugarGrams).toBeCloseTo(613.5, 1);
    expect(batch.syrupLiters).toBeCloseTo(1);
  });

  it.each(['1:1', '3:2', '2:1'] as const)(
    'gives the same %s recipe from sugar as from volume',
    ratio => {
      const byVolume = syrupForVolume(10, ratio);
      const bySugar = syrupForSugar(byVolume.sugarGrams, ratio);
      expect(bySugar.waterGrams).toBeCloseTo(byVolume.waterGrams);
      expect(bySugar.syrupLiters).toBeCloseTo(10);
    },
  );
});

describe('winter feed', () => {
  it('feeds what is missing, for every colony', () => {
    const plan = winterFeedPlan({
      targetKg: 20,
      currentKg: 8,
      hives: 3,
      ratio: '2:1',
    });
    expect(plan.missingKg).toBe(12);
    expect(plan.sugarPerHiveKg).toBe(12);
    expect(plan.total.sugarGrams).toBe(36_000);
    expect(plan.total.waterGrams).toBe(18_000);
  });

  it('feeds nothing when the stores are already there', () => {
    const plan = winterFeedPlan({
      targetKg: 20,
      currentKg: 25,
      hives: 1,
      ratio: '2:1',
    });
    expect(plan.missingKg).toBe(0);
    expect(plan.total.syrupLiters).toBe(0);
  });

  it('scales a full frame by its area', () => {
    expect(storesInFrames('zander', 2)).toBe(4);
    expect(storesInFrames('langstrothDeep', 1)).toBeCloseTo(2.25, 2);
  });
});

describe('honey jars', () => {
  it('counts full jars and what is left over', () => {
    const usable = usableHoneyGrams(20_000, 2);
    expect(fillJars(usable, 500)).toEqual({ jars: 39, leftoverGrams: 100 });
  });

  it('does not lose a jar to float noise', () => {
    // 10 lb of honey into 1 lb jars, both converted to grams.
    expect(fillJars((10 / 2.20462) * 1000, 16 * 28.3495).jars).toBe(10);
  });

  it('handles an empty amount', () => {
    expect(fillJars(0, 500)).toEqual({ jars: 0, leftoverGrams: 0 });
  });

  it('needs about 350 ml for 500 g', () => {
    expect(honeyVolumeMl(500)).toBeCloseTo(352, 0);
  });
});

describe('varroa level', () => {
  it.each([
    [1.4, 'low'],
    [1.5, 'watch'],
    [2.9, 'watch'],
    [3, 'high'],
  ] as const)('%s%% against 3%% is %s', (value, level) => {
    expect(varroaLevel(value, 3)).toBe(level);
  });
});

describe('queen rearing calendar', () => {
  const date = new Date(2027, 4, 10);

  it.each(QUEEN_REARING_ANCHORS)('puts %s on the picked date', anchor => {
    const plan = datePlan(QUEEN_REARING_STEPS, graftingDay(anchor, date));
    expect(plan.find(step => step.id === anchor)?.startsOn).toEqual(date);
  });

  it('moves the cells before the queens emerge', () => {
    const day = (id: string) =>
      QUEEN_REARING_STEPS.find(step => step.id === id)!;
    const move = day('moveCells');
    expect('to' in move && move.to).toBeLessThan(day('emerge').from);
  });

  it('has no dates until one is picked', () => {
    const plan = datePlan(QUEEN_REARING_STEPS, undefined);
    expect(plan.every(step => !step.startsOn && !step.endsOn)).toBe(true);
  });
});

describe('split planner', () => {
  it.each(SPLIT_PLAN_SOURCES)(
    'checks %s for eggs on the day the app reminds of it, in order',
    source => {
      const start = new Date(2027, 4, 10);
      const plan = datePlan(splitPlan(source), start);
      expect(plan.find(step => step.id === 'eggs')?.startsOn).toEqual(
        addDays(start, SPLIT_FOLLOW_UP_DAYS[source]),
      );
      const days = plan.map(step => step.from);
      expect(days).toEqual([...days].sort((a, b) => a - b));
    },
  );
});

describe('queen marking colors', () => {
  it('follows the international scheme', () => {
    expect([2026, 2027, 2028, 2029, 2030].map(getQueenColorForYear)).toEqual([
      'white',
      'yellow',
      'red',
      'green',
      'blue',
    ]);
  });
});
