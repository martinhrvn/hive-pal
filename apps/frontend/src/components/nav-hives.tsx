import { HomeIcon, MoreHorizontal } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';

import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  useSidebar,
} from '@/components/ui/sidebar';
import { useHives } from '@/api/hooks';
import { useApiary } from '@/hooks/use-apiary';

const MAX_HIVES = 5;

export function NavHives() {
  const { t } = useTranslation('common');
  const { pathname } = useLocation();
  const { setOpenMobile } = useSidebar();
  const { data: hives, isPending: hivesPending } = useHives();
  const { apiaries, isPending: apiariesPending } = useApiary();
  // Without an apiary the hives query never runs and stays pending for good.
  const isLoading = hivesPending && (apiariesPending || !!apiaries?.length);

  return (
    <SidebarGroup className="group-data-[collapsible=icon]:hidden">
      <SidebarGroupLabel>{t('navigation.hives')}</SidebarGroupLabel>
      <SidebarMenu aria-busy={isLoading}>
        {isLoading &&
          [0, 1, 2].map(row => (
            <SidebarMenuItem key={row}>
              <SidebarMenuSkeleton showIcon />
            </SidebarMenuItem>
          ))}
        {hives?.slice(0, MAX_HIVES).map(hive => {
          const url = `/hives/${hive.id}`;
          const isActive = pathname === url;
          return (
            <SidebarMenuItem key={hive.id}>
              <SidebarMenuButton asChild isActive={isActive}>
                <Link
                  to={url}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => setOpenMobile(false)}
                >
                  <HomeIcon />
                  <span>{hive.name}</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          );
        })}
        {hives && hives.length > MAX_HIVES && (
          <SidebarMenuItem>
            <SidebarMenuButton asChild className="text-sidebar-foreground/70">
              <Link to="/hives" onClick={() => setOpenMobile(false)}>
                <MoreHorizontal />
                <span>{t('navigation.more')}</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        )}
      </SidebarMenu>
    </SidebarGroup>
  );
}
