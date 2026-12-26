import { HomeIcon, Settings2 } from 'lucide-react';
import { MemoryRouter } from 'react-router';
import { SidebarProvider } from '@/components/ui/sidebar';
import { NavMain } from './nav-main';

const ITEMS = [
  {
    title: 'Hives',
    url: '/hives',
    icon: HomeIcon,
    defaultOpen: true,
    items: [{ title: 'All Hives', url: '/hives' }],
  },
  { title: 'Settings', url: '/settings', icon: Settings2 },
];

export const Nav = ({ path = '/' }: { path?: string }) => (
  <MemoryRouter initialEntries={[path]}>
    <SidebarProvider>
      <div className="w-64">
        <NavMain items={ITEMS} />
      </div>
    </SidebarProvider>
  </MemoryRouter>
);
