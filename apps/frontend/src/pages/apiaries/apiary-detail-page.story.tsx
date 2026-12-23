import { MemoryRouter, Route, Routes } from 'react-router';
import { SidebarProvider } from '@/components/ui/sidebar';
import { ApiaryDetailPage } from './apiary-detail-page';

// The apiary and its hives come from the API, which the spec mocks.
export const Page = () => (
  <MemoryRouter initialEntries={['/apiaries/apiary-1']}>
    <SidebarProvider>
      <Routes>
        <Route path="/apiaries/:id" element={<ApiaryDetailPage />} />
      </Routes>
    </SidebarProvider>
  </MemoryRouter>
);
