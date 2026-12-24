import { MemoryRouter } from 'react-router';
import { useApiaryStore } from '@/hooks/use-apiary';
import { ReportsPage } from './reports-page';

export const Page = () => {
  useApiaryStore.setState({ activeApiaryId: 'apiary-1' });
  return (
    <MemoryRouter>
      <ReportsPage />
    </MemoryRouter>
  );
};
