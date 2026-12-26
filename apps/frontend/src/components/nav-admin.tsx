import {
  AppWindow,
  ChartLine,
  Image,
  KeyRound,
  MessageSquare,
  Users,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';

import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar';
import { useAuth } from '@/context/auth-context';

const ADMIN_LINKS = [
  { url: '/admin/users', labelKey: 'navigation.users', icon: Users },
  {
    url: '/admin/feedback',
    labelKey: 'navigation.feedback',
    icon: MessageSquare,
  },
  {
    url: '/admin/frame-sizes',
    labelKey: 'navigation.frameSizes',
    icon: AppWindow,
  },
  { url: '/admin/metrics', labelKey: 'navigation.metrics', icon: ChartLine },
  { url: '/admin/media', labelKey: 'navigation.media', icon: Image },
  {
    url: '/admin/worker-tokens',
    labelKey: 'navigation.workerTokens',
    icon: KeyRound,
  },
] as const;

export function NavAdmin() {
  const { t } = useTranslation('common');
  const { user } = useAuth();
  const { pathname } = useLocation();
  const { setOpenMobile } = useSidebar();

  if (user?.role !== 'ADMIN') return null;

  return (
    <SidebarGroup>
      <SidebarGroupLabel>{t('navigation.admin')}</SidebarGroupLabel>
      <SidebarMenu>
        {ADMIN_LINKS.map(({ url, labelKey, icon: Icon }) => {
          const isActive = pathname.startsWith(url);
          return (
            <SidebarMenuItem key={url}>
              <SidebarMenuButton
                asChild
                isActive={isActive}
                tooltip={t(labelKey)}
              >
                <Link
                  to={url}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => setOpenMobile(false)}
                >
                  <Icon />
                  <span>{t(labelKey)}</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          );
        })}
      </SidebarMenu>
    </SidebarGroup>
  );
}
