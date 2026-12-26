import {
  Check,
  ChevronsUpDown,
  HomeIcon,
  Layers,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar';
import { Skeleton } from '@/components/ui/skeleton';
import { useApiary } from '@/hooks/use-apiary';
import { cn } from '@/lib/utils';
import { Link } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { ApiaryResponse } from 'shared-schemas';

/** The two text lines of the switcher; hidden when the sidebar is collapsed. */
function SwitcherText({
  title,
  subtitle,
  muted = false,
}: Readonly<{
  title: React.ReactNode;
  subtitle: React.ReactNode;
  muted?: boolean;
}>) {
  return (
    <div
      className={cn(
        'grid flex-1 text-left text-sm leading-tight',
        muted && 'text-muted-foreground',
      )}
    >
      <span className="truncate font-medium">{title}</span>
      <span className="truncate text-xs">{subtitle}</span>
    </div>
  );
}

function ApiarySwitcherSkeleton() {
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton size="lg" className="pointer-events-none" asChild>
          <div aria-busy="true" data-testid="apiary-switcher-skeleton">
            <Skeleton className="size-8 shrink-0 rounded-lg bg-sidebar-accent" />
            <div className="grid flex-1 gap-1.5">
              <Skeleton className="h-3.5 w-28 bg-sidebar-accent" />
              <Skeleton className="h-3 w-20 bg-sidebar-accent" />
            </div>
          </div>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

function ApiarySwitcherError({ onRetry }: Readonly<{ onRetry: () => void }>) {
  const { t } = useTranslation(['apiary', 'common']);
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton
          size="lg"
          onClick={onRetry}
          tooltip={t('switcher.loadFailed')}
          data-testid="apiary-switcher-retry"
        >
          <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-muted text-muted-foreground">
            <RefreshCw />
          </div>
          <SwitcherText
            muted
            title={t('switcher.loadFailed')}
            subtitle={t('common:actions.tryAgain')}
          />
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

export function ApiarySwitcher() {
  const { viewAllApiaries, isPending, isLoadingError, refetch } = useApiary();

  // The all-apiaries view needs no data for its label.
  if (!viewAllApiaries) {
    if (isPending) return <ApiarySwitcherSkeleton />;
    if (isLoadingError) {
      return <ApiarySwitcherError onRetry={() => void refetch()} />;
    }
  }
  return <ApiarySwitcherMenu />;
}

function ApiarySwitcherMenu() {
  const { t } = useTranslation('apiary');
  const { isMobile, setOpenMobile } = useSidebar();
  const {
    activeApiary,
    setActiveApiaryId,
    setViewAllApiaries,
    viewAllApiaries,
    apiaries,
  } = useApiary();

  const queryClient = useQueryClient();

  // Select a single apiary: leave "view all" mode and refetch scoped data.
  const handleSetActiveApiary = (apiary: ApiaryResponse) => {
    setActiveApiaryId(apiary.id);
    setViewAllApiaries(false);
    queryClient.invalidateQueries();
  };

  // Turn on the cross-apiary "view all" mode.
  const handleSelectAll = () => {
    setViewAllApiaries(true);
    queryClient.invalidateQueries();
  };

  // Whether the trigger shows an "active" (filled) icon.
  const hasSelection = viewAllApiaries || !!activeApiary;

  const triggerText = () => {
    if (viewAllApiaries) {
      return (
        <SwitcherText
          title={t('switcher.allApiaries')}
          subtitle={t('switcher.allApiariesSubtitle')}
        />
      );
    }
    if (activeApiary) {
      return (
        <SwitcherText
          title={activeApiary.name}
          subtitle={activeApiary.location}
        />
      );
    }
    return (
      <SwitcherText
        muted
        title={t('switcher.noApiarySelected')}
        subtitle={t('switcher.selectOrCreate')}
      />
    );
  };

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              data-testid="apiary-switcher"
              className={`data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground ${!hasSelection ? 'border border-dashed border-muted-foreground/50' : ''}`}
            >
              <div
                className={`flex aspect-square size-8 items-center justify-center rounded-lg ${hasSelection ? 'bg-sidebar-primary text-sidebar-primary-foreground' : 'bg-muted text-muted-foreground'}`}
              >
                {viewAllApiaries ? <Layers /> : <HomeIcon />}
              </div>
              {triggerText()}
              <ChevronsUpDown className="ml-auto" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg"
            align="start"
            side={isMobile ? 'bottom' : 'right'}
            sideOffset={4}
          >
            <DropdownMenuLabel className="text-muted-foreground text-xs">
              {t('switcher.teams')}
            </DropdownMenuLabel>
            {/* Cross-apiary "view all" option — disables the single-apiary filter. */}
            <DropdownMenuItem
              onClick={handleSelectAll}
              data-testid="apiary-switcher-all"
              className="gap-2 p-2"
            >
              <div className="flex size-6 items-center justify-center rounded-xs border">
                <Layers className="size-4" />
              </div>
              {t('switcher.allApiaries')}
              {viewAllApiaries && <Check className="ml-auto size-4" />}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {apiaries?.map(apiary => (
              <DropdownMenuItem
                key={apiary.id}
                onClick={() => handleSetActiveApiary(apiary)}
                className="gap-2 p-2"
              >
                <div className="flex size-6 items-center justify-center rounded-xs border">
                  <HomeIcon className="size-4" />
                </div>
                {apiary.name}
                {!viewAllApiaries && activeApiary?.id === apiary.id && (
                  <Check className="ml-auto size-4" />
                )}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem className="gap-2 p-2" asChild>
              <Link to="/apiaries/create" onClick={() => setOpenMobile(false)}>
                <div className="flex size-6 items-center justify-center rounded-md border bg-background">
                  <Plus className="size-4" />
                </div>
                <span className="font-medium text-muted-foreground">
                  {t('switcher.addApiary')}
                </span>
              </Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
