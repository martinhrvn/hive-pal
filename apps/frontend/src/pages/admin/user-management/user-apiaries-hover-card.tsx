import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { AdminUserWithStats } from 'shared-schemas';
import { useUserApiariesMap } from '@/api/hooks/useAdminApiaries';
import { CountryLabel } from '@/components/common/country-label';
import { Button } from '@/components/ui/button';
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from '@/components/ui/hover-card';
import { Skeleton } from '@/components/ui/skeleton';

// Leaflet touches `window` on import; keep it out of the server bundle.
const ApiaryMapPreview = lazy(() =>
  import('@/components/admin/apiary-map/apiary-map-preview').then(module => ({
    default: module.ApiaryMapPreview,
  })),
);
const ApiaryMapDialog = lazy(() =>
  import('@/components/admin/apiary-map/apiary-map-dialog').then(module => ({
    default: module.ApiaryMapDialog,
  })),
);

interface UserApiariesHoverCardProps {
  user: AdminUserWithStats;
}

function UserApiariesMap({ userId }: Readonly<{ userId: string }>) {
  const { t } = useTranslation('admin');
  const { data, isLoading, isError } = useUserApiariesMap(userId);

  if (isLoading) {
    return <Skeleton className="h-40 w-full rounded-md" />;
  }

  if (isError) {
    return (
      <div className="flex h-40 items-center justify-center rounded-md border bg-muted/40 p-4 text-center text-sm text-muted-foreground">
        {t('mapPreview.failed')}
      </div>
    );
  }

  return (
    <Suspense fallback={<Skeleton className="h-40 w-full rounded-md" />}>
      <ApiaryMapPreview
        points={data ?? []}
        heightClassName="h-40"
        emptyMessage={t('mapPreview.empty')}
      />
    </Suspense>
  );
}

/** The dialog fetches on open only, so the table itself sends no map requests. */
function UserApiariesDialog({
  userId,
  title,
  open,
  onOpenChange,
}: Readonly<{
  userId: string;
  title: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}>) {
  const { t } = useTranslation('admin');
  const { data, isLoading, isError } = useUserApiariesMap(userId);

  return (
    <ApiaryMapDialog
      open={open}
      onOpenChange={onOpenChange}
      apiaries={data ?? []}
      title={title}
      isLoading={isLoading}
      errorMessage={isError ? t('mapPreview.failed') : undefined}
    />
  );
}

/** The Apiaries count in the users table: hover previews, click enlarges. */
export function UserApiariesHoverCard({ user }: UserApiariesHoverCardProps) {
  const { t } = useTranslation('admin');
  const [hoverOpen, setHoverOpen] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const displayName = user.name || user.email;
  const openDialog = () => {
    setHoverOpen(false);
    setDialogOpen(true);
  };

  return (
    <>
      <HoverCard
        open={hoverOpen}
        onOpenChange={setHoverOpen}
        openDelay={150}
        closeDelay={100}
      >
        <HoverCardTrigger asChild>
          <button
            type="button"
            onClick={openDialog}
            className="cursor-help tabular-nums underline decoration-dotted underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label={t('mapPreview.openNamed', { name: displayName })}
          >
            {user.stats.apiariesCount}
          </button>
        </HoverCardTrigger>
        <HoverCardContent align="end" className="w-80 space-y-2 p-2">
          <div className="space-y-0.5 px-1">
            <p className="truncate text-sm font-medium">{displayName}</p>
            {user.name && (
              <p className="truncate text-xs text-muted-foreground">
                {user.email}
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              {t('mapPreview.apiaryCount', {
                count: user.stats.apiariesCount,
              })}
              {user.country && (
                <>
                  {' · '}
                  <CountryLabel code={user.country} />
                </>
              )}
            </p>
          </div>
          {hoverOpen && <UserApiariesMap userId={user.id} />}
          <Button
            variant="ghost"
            size="sm"
            className="w-full"
            onClick={openDialog}
          >
            {t('mapPreview.open')}
          </Button>
        </HoverCardContent>
      </HoverCard>

      {dialogOpen && (
        <Suspense fallback={null}>
          <UserApiariesDialog
            userId={user.id}
            title={t('mapPreview.userDialogTitle', { name: displayName })}
            open={dialogOpen}
            onOpenChange={setDialogOpen}
          />
        </Suspense>
      )}
    </>
  );
}
