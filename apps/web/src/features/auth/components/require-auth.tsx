import { Loader2 } from "lucide-react";
import type { SignOutReason } from "../api/auth-keys";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { Navigate, Outlet, useLocation, useSearchParams } from "react-router";
import { ErrorState } from "@/components/shared/states";
import { authKeys } from "../api/auth-keys";
import { removePrivateData } from "../api/auth-session";
import { useCurrentUser } from "../hooks/use-auth";
import { loginPath, safeRedirect } from "../hooks/safe-redirect";

function FullPageLoader() {
  return (
    <div className="flex min-h-dvh items-center justify-center" role="status" aria-label="Loading">
      <Loader2 className="text-muted-foreground size-6 animate-spin" aria-hidden />
    </div>
  );
}

function FullPageError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return (
    <div className="flex min-h-dvh items-center justify-center">
      <ErrorState title="Can't reach Northwind People" error={error} onRetry={onRetry} />
    </div>
  );
}

/**
 * Layout route for every private page. It is a UX guard only (it avoids flashing private
 * screens); the security boundary is the API, which answers 401/403 no matter what React renders.
 */
export function RequireAuth() {
  const { data: user, isPending, isError, error, refetch } = useCurrentUser();
  const location = useLocation();
  const signOutReason = useQueryClient().getQueryData<SignOutReason>(authKeys.signOutReason());
  if (isPending) return <FullPageLoader />;
  if (isError) return <FullPageError error={error} onRetry={() => void refetch()} />;
  if (!user) {
    // After "Sign out" go to a clean /login; otherwise remember the page so login can return there.
    const to = signOutReason === "logout" ? "/login" : loginPath(location.pathname + location.search);
    return <Navigate to={to} replace />;
  }
  return <Outlet />;
}

/** Layout route for /login: already signed-in users go straight to where they wanted to be. */
export function RequireGuest() {
  const { data: user, isPending, isError, error, refetch } = useCurrentUser();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const signedOut = user === null;
  // Whenever the login screen is showing, nothing private stays in memory (logout, expiry, other tab).
  // Runs after the login page has read the sign-out reason, which is then discarded.
  useEffect(() => {
    if (!signedOut) return;
    removePrivateData(queryClient);
    queryClient.removeQueries({ queryKey: authKeys.signOutReason() });
  }, [signedOut, queryClient]);
  if (isPending) return <FullPageLoader />;
  if (isError) return <FullPageError error={error} onRetry={() => void refetch()} />;
  if (user) return <Navigate to={safeRedirect(searchParams.get("redirect"))} replace />;
  return <Outlet />;
}
