import type { QueenStatus } from 'shared-schemas';
import type { ActionData } from '@/pages/inspection/components/inspection-form/schema';

/** Tabs of the Bulk Add page. Actions and queens go through the queue. */
export type BulkTab = 'action' | 'inspection' | 'queen';
export type QueueTab = Exclude<BulkTab, 'inspection'>;

export interface BulkQueenPayload {
  year: number;
  marking?: string | null;
  color?: string | null;
  clipped?: boolean;
  source?: string | null;
  status: QueenStatus;
  installedAt: Date;
  replacedAt?: Date | null;
}

interface StagedItemBase {
  id: string;
  hiveId: string;
  hiveName: string;
  date: Date;
}

export type StagedItem =
  | (StagedItemBase & { kind: 'action'; action: ActionData })
  | (StagedItemBase & { kind: 'queen'; queen: BulkQueenPayload });
