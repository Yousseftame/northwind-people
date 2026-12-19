import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import { authKeys } from "@/features/auth/api/auth-keys";
import { revalidateSession } from "@/features/auth/api/auth-session";
import { isApiError } from "./api-client";

export function createQueryClient() {
  /**
   * Any request can discover that the session is gone (expired after 24 h idle, revoked, or the
   * user signed out in another tab). One central handler turns that 401 into "signed out":
   * <RequireAuth> then redirects to /login, which explains what happened.
   * We don't trust the 401 blindly: it may come from a slow request of an OLD session while a new
   * user has already signed in. So we ask the server "who am I?" and let that answer decide.
   */
  const handleError = (error: unknown) => {
    if (!isApiError(error) || error.code !== "UNAUTHENTICATED") return;
    if (queryClient.getQueryData(authKeys.me())) void revalidateSession(queryClient);
  };

  const queryClient: QueryClient = new QueryClient({
    queryCache: new QueryCache({ onError: handleError }),
    mutationCache: new MutationCache({ onError: handleError }),
    defaultOptions: {
      queries: {
        // Data is considered fresh for 30 s: navigating back and forth does not refetch.
        staleTime: 30_000,
        // Retry network/5xx errors twice; never retry 4xx (the request itself is wrong).
        retry: (failureCount, error) => {
          if (isApiError(error) && error.status >= 400 && error.status < 500) return false;
          return failureCount < 2;
        },
      },
      mutations: { retry: false },
    },
  });
  return queryClient;
}
