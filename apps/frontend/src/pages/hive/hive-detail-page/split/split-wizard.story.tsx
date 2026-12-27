import type { HiveDetailResponse } from 'shared-schemas';
import { SplitWizard } from './split-wizard';

// Minimal mock — the wizard only reads id, name, apiaryId, boxes, activeQueen.
const box = (position: number, overrides: Record<string, unknown> = {}) => ({
  id: `00000000-0000-4000-8000-00000000000${position}`,
  position,
  frameCount: 10,
  maxFrameCount: 10,
  hasExcluder: false,
  type: 'BROOD',
  winterized: false,
  ...overrides,
});

const hiveWith = (boxes: ReturnType<typeof box>[]) =>
  ({
    id: '22222222-2222-4222-8222-222222222222',
    name: 'Volk 7',
    apiaryId: '11111111-1111-4111-8111-111111111111',
    status: 'ACTIVE',
    boxes,
    activeQueen: {
      id: '33333333-3333-4333-8333-333333333333',
      marking: 'Blue 7',
      year: 2025,
    },
  }) as unknown as HiveDetailResponse;

const ignore = () => {};

export const Default = () => (
  <SplitWizard
    hive={hiveWith([box(0, { maxFrameCount: 12 })])}
    open
    onOpenChange={ignore}
  />
);

/** Two brood boxes to choose from and a honey super that can't be picked. */
export const TwoBroodBoxes = () => (
  <SplitWizard
    hive={hiveWith([
      box(0, { color: '#3b82f6' }),
      box(1, { color: '#3b82f6' }),
      box(2, { type: 'HONEY', color: '#f59e0b', frameCount: 8 }),
    ])}
    open
    onOpenChange={ignore}
  />
);

export const MixedFrameSizes = () => (
  <SplitWizard
    hive={hiveWith([
      box(0, { variant: 'LANGSTROTH_DEEP' }),
      box(1, { variant: 'LANGSTROTH_MEDIUM' }),
    ])}
    open
    onOpenChange={ignore}
  />
);

export const NoBroodBox = () => (
  <SplitWizard hive={hiveWith([])} open onOpenChange={ignore} />
);
