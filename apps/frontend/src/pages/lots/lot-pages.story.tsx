import { MemoryRouter, Route, Routes } from 'react-router';
import { Toaster } from 'sonner';
import { LotDetailPage } from './lot-detail-page';
import { LotListPage } from './lot-list-page';
import { PublicLotPage } from './public-lot-page';

// All data comes from the API, which the spec mocks.
export const Pages = ({ path }: { path: string }) => (
  <MemoryRouter initialEntries={[path]}>
    <Routes>
      <Route path="/harvests/lots" element={<LotListPage />} />
      <Route path="/harvests/lots/:lotId" element={<LotDetailPage />} />
      <Route path="/lot/:token" element={<PublicLotPage />} />
    </Routes>
    <Toaster />
  </MemoryRouter>
);
