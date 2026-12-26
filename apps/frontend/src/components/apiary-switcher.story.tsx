import { MemoryRouter } from 'react-router';
import { SidebarProvider } from '@/components/ui/sidebar';
import { useApiaryStore } from '@/hooks/use-apiary';
import { ApiarySwitcher } from './apiary-switcher';

export const Switcher = ({
  activeApiaryId = 'apiary-1',
  viewAllApiaries = false,
}: {
  activeApiaryId?: string | null;
  viewAllApiaries?: boolean;
}) => {
  useApiaryStore.setState({ activeApiaryId, viewAllApiaries });
  return (
    <MemoryRouter>
      <SidebarProvider>
        <div className="w-64 p-2">
          <ApiarySwitcher />
        </div>
      </SidebarProvider>
    </MemoryRouter>
  );
};
