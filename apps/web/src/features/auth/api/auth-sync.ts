import type { QueryClient } from "@tanstack/react-query";
import { revalidateSession } from "./auth-session";

/*
 * Tabs of the same app share ONE cookie. When a tab signs in or out, tell the others so they
 * re-check the session immediately instead of showing the old user until their next request.
 * BroadcastChannel only reaches tabs of the same origin; the message carries no data.
 */
const channel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("ems-auth");

export function announceAuthChange() {
  channel?.postMessage("changed");
}

export function listenForAuthChanges(queryClient: QueryClient) {
  if (!channel) return () => {};
  const onMessage = () => void revalidateSession(queryClient);
  channel.addEventListener("message", onMessage);
  return () => channel.removeEventListener("message", onMessage);
}
