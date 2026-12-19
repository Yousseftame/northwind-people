import type { LoginInput, User } from "@ems/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { login, logout } from "../api/auth.api";
import { authKeys, type SignOutReason } from "../api/auth-keys";
import { loadCurrentUser, markSignedOut, removePrivateData } from "../api/auth-session";
import { announceAuthChange } from "../api/auth-sync";

/**
 * "Who am I?" lives in the TanStack Query cache like any other server state.
 * data: User = signed in · null = signed out · undefined = still checking.
 */
export function useCurrentUser() {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: authKeys.me(),
    queryFn: ({ signal }) => loadCurrentUser(queryClient, signal),
    // No timer-based refetching, but ALWAYS re-check when the user comes back to the tab:
    // the session may have expired or changed in another tab meanwhile.
    staleTime: Infinity,
    refetchOnWindowFocus: "always",
    retry: 1,
  });
}

/** For components rendered inside <RequireAuth>: the user is guaranteed to exist. */
export function useUser(): User {
  const { data } = useCurrentUser();
  if (!data) throw new Error("useUser() must be used inside <RequireAuth>");
  return data;
}

/** Hides buttons the user can't use. The API is the real gate: it answers 403 regardless of the UI. */
export function usePermissions() {
  const user = useUser();
  return { canEditEmployees: user.role === "ADMIN" };
}

/** Why the user landed on /login, read ONCE when the page mounts (the value is then discarded). */
export function useInitialSignOutReason(): SignOutReason | undefined {
  const queryClient = useQueryClient();
  const [reason] = useState(() => queryClient.getQueryData<SignOutReason>(authKeys.signOutReason()));
  return reason;
}

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: LoginInput) => login(input),
    // The variables contain the password: don't keep this mutation in the cache once it's done.
    gcTime: 0,
    onSuccess: (user) => {
      removePrivateData(queryClient);
      queryClient.setQueryData(authKeys.me(), user);
      announceAuthChange();
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: logout,
    // Try even when the browser thinks it's offline (the default would pause the mutation silently).
    networkMode: "always",
    // Only show "signed out" once the SERVER has deleted the session. If the request failed the
    // cookie still works, so pretending otherwise would be dangerous on a shared computer.
    onSuccess: () => {
      markSignedOut(queryClient, "logout");
      announceAuthChange();
    },
  });
}
