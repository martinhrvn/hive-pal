import { ChevronRight, LayoutDashboard, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import {
  SidebarGroup,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from '@/components/ui/sidebar';
import { findActiveNavUrl } from '@/lib/active-nav-url';

export interface NavItem {
  title: string;
  url: string;
  icon: LucideIcon;
  external?: boolean;
  /** Whether a group with sub-items starts expanded. */
  defaultOpen?: boolean;
  items?: { title: string; url: string }[];
}

function NavLinkItem({
  item,
  activeUrl,
}: Readonly<{
  item: NavItem;
  activeUrl: string | undefined;
}>) {
  const { setOpenMobile } = useSidebar();
  const isActive = item.url === activeUrl;
  const content = (
    <>
      <item.icon />
      <span>{item.title}</span>
    </>
  );

  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild isActive={isActive} tooltip={item.title}>
        {item.external ? (
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setOpenMobile(false)}
          >
            {content}
          </a>
        ) : (
          <Link
            to={item.url}
            aria-current={isActive ? 'page' : undefined}
            onClick={() => setOpenMobile(false)}
          >
            {content}
          </Link>
        )}
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

function NavGroupItem({
  item,
  activeUrl,
}: Readonly<{
  item: NavItem;
  activeUrl: string | undefined;
}>) {
  const { setOpenMobile } = useSidebar();

  return (
    <Collapsible
      asChild
      defaultOpen={item.defaultOpen}
      className="group/collapsible"
    >
      <SidebarMenuItem>
        <CollapsibleTrigger asChild>
          <SidebarMenuButton tooltip={item.title}>
            <item.icon />
            <span>{item.title}</span>
            <ChevronRight className="ml-auto transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
          </SidebarMenuButton>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <SidebarMenuSub>
            {item.items?.map(subItem => {
              const isActive = subItem.url === activeUrl;
              return (
                <SidebarMenuSubItem key={subItem.url}>
                  <SidebarMenuSubButton asChild isActive={isActive}>
                    <Link
                      to={subItem.url}
                      aria-current={isActive ? 'page' : undefined}
                      onClick={() => setOpenMobile(false)}
                    >
                      <span>{subItem.title}</span>
                    </Link>
                  </SidebarMenuSubButton>
                </SidebarMenuSubItem>
              );
            })}
          </SidebarMenuSub>
        </CollapsibleContent>
      </SidebarMenuItem>
    </Collapsible>
  );
}

export function NavMain({ items }: Readonly<{ items: NavItem[] }>) {
  const { t } = useTranslation('common');
  const { pathname } = useLocation();
  const activeUrl = findActiveNavUrl(pathname, [
    '/',
    ...items.flatMap(item => item.items ?? [item]).map(({ url }) => url),
  ]);

  return (
    <SidebarGroup>
      <SidebarMenu>
        <NavLinkItem
          item={{
            title: t('navigation.dashboard'),
            url: '/',
            icon: LayoutDashboard,
          }}
          activeUrl={activeUrl}
        />
        {items.map(item =>
          item.items ? (
            <NavGroupItem key={item.url} item={item} activeUrl={activeUrl} />
          ) : (
            <NavLinkItem key={item.url} item={item} activeUrl={activeUrl} />
          ),
        )}
      </SidebarMenu>
    </SidebarGroup>
  );
}
