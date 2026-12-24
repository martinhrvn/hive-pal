import { HarvestStatus, type HarvestResponse } from 'shared-schemas';
import { Toaster } from 'sonner';
import { HarvestTraceabilityCard } from './harvest-traceability-card';

const harvest: HarvestResponse = {
  id: '11111111-1111-4111-8111-111111111111',
  apiaryId: '22222222-2222-4222-8222-222222222222',
  date: '2026-07-01T10:00:00.000Z',
  status: HarvestStatus.COMPLETED,
  harvestHives: [],
  createdAt: '2026-07-01T10:00:00.000Z',
  updatedAt: '2026-07-01T10:00:00.000Z',
};

const completed: HarvestResponse = {
  ...harvest,
  lotNumber: 'L-1',
  moisture: 17.8,
  honeyType: 'Linden',
  bestBefore: '2028-06-30',
};

export const Completed = () => (
  <>
    <HarvestTraceabilityCard harvest={completed} canEdit />
    <Toaster />
  </>
);

export const Empty = () => (
  <HarvestTraceabilityCard harvest={harvest} canEdit />
);
