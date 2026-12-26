import { Navigate, useLocation } from 'react-router';
import { useIsRestoring } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/context/auth-context';
import { useReleaseNotesNotification } from '@/hooks/use-release-notes-notification.tsx';
import { LandingPage } from '@/pages/landing-page.tsx';
import { useApiarySelectionSync } from '@/hooks/use-apiary';

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isLoggedIn, isLoading } = useAuth();
  const location = useLocation();
  const isRestoringCache = useIsRestoring();

  // Initialize release notes notifications for logged-in users
  useReleaseNotesNotification();

  // Wait for the session check to resolve before deciding what to render.
  // Otherwise a refresh briefly flashes the login form (isLoggedIn is false
  // while the session is still being fetched) before jumping to the page.
  // Returning users skip this: AuthProvider vouches for them meanwhile.
  if (isLoading) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!isLoggedIn) {
    // Show landing page for root path, redirect to login for other protected paths
    if (location.pathname === '/') {
      return <LandingPage />;
    }
    // For other paths, still redirect to login to preserve the intended destination
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Queries are pending but not "loading" while the persisted cache is read back,
  // so pages would paint their empty states ("no apiary") for a moment. It only
  // takes a few milliseconds: stay blank, then open with the cached data.
  if (isRestoringCache) return null;

  return (
    <>
      <ApiarySelectionSync />
      {children}
    </>
  );
}

/** Keeps the selected apiary valid for every logged-in page. */
function ApiarySelectionSync() {
  useApiarySelectionSync();
  return null;
}
