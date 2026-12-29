import {
  Beaker,
  Bug,
  Calculator,
  Crown,
  Microscope,
  Milk,
  Palette,
  ShieldCheck,
  Snowflake,
  Split,
  Waypoints,
} from 'lucide-react';

/**
 * Every free tool, in the order it is listed. `key` is its copy under
 * `marketing.toolsIndex.items.*` (and `marketing.landing.tools.items.*` for the
 * ones on the landing page), `navKey` its short name under `navigation.*`.
 */
export const TOOLS = [
  {
    to: '/tools/syrup-calculator',
    key: 'syrup',
    navKey: 'syrupCalculator',
    icon: Beaker,
  },
  {
    to: '/tools/varroa-calculator',
    key: 'mites',
    navKey: 'varroaCalculator',
    icon: Calculator,
  },
  {
    to: '/tools/brood-timeline',
    key: 'brood',
    navKey: 'broodTimeline',
    icon: Bug,
  },
  {
    to: '/tools/winter-feed-calculator',
    key: 'winterFeed',
    navKey: 'winterFeedCalculator',
    icon: Snowflake,
  },
  {
    to: '/tools/queen-marking-colors',
    key: 'queenColors',
    navKey: 'queenColors',
    icon: Palette,
  },
  {
    to: '/tools/queen-rearing-calendar',
    key: 'queenRearing',
    navKey: 'queenRearingCalendar',
    icon: Crown,
  },
  {
    to: '/tools/split-planner',
    key: 'split',
    navKey: 'splitPlanner',
    icon: Split,
  },
  {
    to: '/tools/swarm-management',
    key: 'swarm',
    navKey: 'swarmManagement',
    icon: Waypoints,
  },
  {
    to: '/tools/honey-jar-calculator',
    key: 'honeyJars',
    navKey: 'honeyJarCalculator',
    icon: Milk,
  },
  {
    to: '/tools/liebefelder',
    key: 'liebefelder',
    navKey: 'liebefelder',
    icon: Microscope,
  },
  {
    to: '/tools/varroa-management',
    key: 'varroa',
    navKey: 'varroaManagement',
    icon: ShieldCheck,
  },
] as const;

export type ToolKey = (typeof TOOLS)[number]['key'];

/** The given tools, in the given order. */
export const pickTools = (keys: readonly ToolKey[]) =>
  keys.flatMap(key => TOOLS.filter(tool => tool.key === key));
