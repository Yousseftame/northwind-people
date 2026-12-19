export const authKeys = {
  all: ["auth"] as const,
  me: () => [...authKeys.all, "me"] as const,
  /** Why the user is signed out: "logout" (they clicked Sign out) or "expired" (the API answered 401). */
  signOutReason: () => [...authKeys.all, "sign-out-reason"] as const,
};

export type SignOutReason = "logout" | "expired";
