import { MemoryRouter } from 'react-router';
import type { HarvestReportRow } from 'shared-schemas';
import { HarvestTable } from './harvest-table';

const complete: HarvestReportRow = {
  harvestId: 'harvest-1',
  date: '2026-07-01T10:00:00.000Z',
  weightKg: 12.5,
  lotNumber: 'L-1',
  moisture: 0,
  honeyType: 'Linden',
  bestBefore: '2028-06-30',
};

const blank: HarvestReportRow = {
  harvestId: 'harvest-2',
  date: '2026-06-01T10:00:00.000Z',
  weightKg: null,
  lotNumber: null,
  moisture: null,
  honeyType: null,
  bestBefore: null,
};

export const WithHarvests = () => (
  <MemoryRouter>
    <HarvestTable harvests={[blank, complete]} isLoading={false} />
  </MemoryRouter>
);

export const NoHarvests = () => (
  <MemoryRouter>
    <HarvestTable harvests={[]} isLoading={false} />
  </MemoryRouter>
);
