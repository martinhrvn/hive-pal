import { MemoryRouter, Route, Routes } from 'react-router';
import { Toaster } from 'sonner';
import { HarvestDetailPage } from './harvest-detail-page';

// The harvest, its apiary and the preferences come from the API, which the
// spec mocks.
export const Page = () => (
  <MemoryRouter initialEntries={['/harvests/harvest-1']}>
    <Routes>
      <Route path="/harvests/:harvestId" element={<HarvestDetailPage />} />
      <Route path="/harvests" element={<h1>Harvest list</h1>} />
    </Routes>
    <Toaster />
  </MemoryRouter>
);
