import { ActionType } from 'shared-schemas';
import type { ActionData } from '@/pages/inspection/components/inspection-form/schema';
import { StagedQueue } from './staged-queue';
import type { StagedItem } from './types';

declare global {
  interface Window {
    __stagedUpdates?: ActionData[];
  }
}

const date = new Date('2026-06-10T09:00:00.000Z');

const items: StagedItem[] = [
  {
    id: 'feeding',
    kind: 'action',
    hiveId: 'hive-1',
    hiveName: 'Hive 1',
    date,
    action: {
      type: ActionType.FEEDING,
      feedType: 'Syrup 1:1',
      quantity: 2,
      unit: 'l',
      concentration: '1:1',
      feedTypeId: 'SYRUP_1_1',
      enteredAmount: 2,
      enteredUnit: 'l',
      amountG: 2460,
      density: 1.23,
      sugarContent: 0.5,
      sugarG: 1230,
    },
  },
  {
    id: 'note',
    kind: 'action',
    hiveId: 'hive-2',
    hiveName: 'Hive 2',
    date,
    action: { type: ActionType.NOTE, notes: 'Check the queen' },
  },
  {
    id: 'box',
    kind: 'action',
    hiveId: 'hive-3',
    hiveName: 'Hive 3',
    date,
    action: {
      type: ActionType.BOX_CONFIGURATION,
      boxesAdded: 1,
      boxesRemoved: 0,
      framesAdded: 0,
      framesRemoved: 0,
      totalBoxes: 2,
      totalFrames: 20,
    },
  },
];

/** Edits are recorded on window.__stagedUpdates for the spec to read. */
export const Queue = () => (
  <StagedQueue
    items={items}
    onRemove={() => {}}
    onUpdateAction={(_, action) => {
      window.__stagedUpdates = [...(window.__stagedUpdates ?? []), action];
    }}
  />
);
