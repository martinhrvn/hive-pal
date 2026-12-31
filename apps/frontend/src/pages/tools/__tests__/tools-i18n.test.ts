import { describe, expect, it } from 'vitest';
import en from '../../../../public/locales/en/common.json';
import sk from '../../../../public/locales/sk/common.json';
import { TOOLS } from '@/components/tool-page/tools';
import { QUEEN_REARING_STEPS } from '../queen-rearing-plan';
import { SPLIT_PLAN_SOURCES, splitPlan } from '../split-plan';
import { VARROA_SEASONS } from '../varroa-seasons';
import { STORES_FRAMES, WINTER_CLIMATES } from '../winter-feed-math';

const get = (data: unknown, path: string): unknown =>
  path
    .split('.')
    .reduce<unknown>(
      (acc, key) => (acc as Record<string, unknown> | undefined)?.[key],
      data,
    );

/** Keys the pages build at runtime, which no compiler or linter checks. */
const DYNAMIC_KEYS = [
  ...TOOLS.flatMap(({ key, navKey }) => [
    `navigation.${navKey}`,
    `marketing.toolsIndex.items.${key}.title`,
    `marketing.toolsIndex.items.${key}.body`,
  ]),
  ...QUEEN_REARING_STEPS.flatMap(({ id }) => [
    `tools.queenRearing.steps.${id}.title`,
    `tools.queenRearing.steps.${id}.text`,
  ]),
  ...SPLIT_PLAN_SOURCES.flatMap(source =>
    splitPlan(source).flatMap(({ id }) => [
      `tools.splitPlanner.steps.${id}.title`,
      ['split', 'release'].includes(id)
        ? `tools.splitPlanner.steps.${id}.text.${source}`
        : `tools.splitPlanner.steps.${id}.text`,
    ]),
  ),
  ...STORES_FRAMES.map(({ id }) => `tools.winterFeed.frames.${id}`),
  ...VARROA_SEASONS.map(({ id }) => `tools.varroaCalculator.seasons.${id}`),
  ...WINTER_CLIMATES.map(id => `tools.winterFeed.climates.${id}`),
];

describe.each([
  ['en', en],
  ['sk', sk],
])('tool copy (%s)', (_language, data) => {
  it.each([...new Set(DYNAMIC_KEYS)])('has %s', key => {
    expect(get(data, key)).toEqual(expect.stringMatching(/\S/));
  });
});
