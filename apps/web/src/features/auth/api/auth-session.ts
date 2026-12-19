import type { User } from "@ems/contracts";
import type { QueryClient } from "@tanstack/react-query";
import { fetchCurrentUser } from "./auth.api";
import { authKeys, type SignOutReason } from "./auth-keys";

/*
 * Plain functions (no React) that keep "who is signed in" and the cache consistent.
 * Used by hooks, the global error handler and the cross-tab listener.
 */

const isPrivate = (queryKey: readonly unknown[]) => queryKey[0] !== authKeys.all[0];

/** Forget everything the previous user loaded: queries AND mutation history (which holds form data). */
export function removePrivateData(queryClient: QueryClient) {
  queryClient.removeQueries({ predicate: (query) => isPrivate(query.queryKey) });
  queryClient.getMutationCache().clear();
}

/** Signs the user out in the cache (RequireAuth then redirects) and remembers why. */
export function markSignedOut(queryClient: QueryClient, reason: SignOutReason) {
  queryClient.setQueryData(authKeys.signOutReason(), reason);
  queryClient.setQueryData(authKeys.me(), null);
}

/**
 * The ONE place that asks the server "who am I?". Every re-check (page load, window focus,
 * another tab signing in/out, a 401 somewhere) goes through here, so identity changes are
 * handled the same way everywhere.
 */
export async function loadCurrentUser(queryClient: QueryClient, signal?: AbortSignal): Promise<User | null> {
  const before = queryClient.getQueryData<User | null>(authKeys.me());
  const user = await fetchCurrentUser(signal);
  if (before && !user) {
    // We were signed in and the server says we're not: expired, revoked, or signed out in another tab.
    queryClient.setQueryData(authKeys.signOutReason(), "expired" satisfies SignOutReason);
  } else if (before && user && before.id !== user.id) {
    // Someone else signed in in another tab: never show user A's data with user B's cookie.
    // resetQueries clears the data and refetches what's on screen with the new identity.
    queryClient.getMutationCache().clear();
    void queryClient.resetQueries({ predicate: (query) => isPrivate(query.queryKey) });
  }
  return user;
}

/** Re-check the session (deduplicated if a check is already running). */
export function revalidateSession(queryClient: QueryClient) {
  return queryClient.invalidateQueries({ queryKey: authKeys.me() });
}
