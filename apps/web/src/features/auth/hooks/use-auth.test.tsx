import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createQueryClient } from "@/lib/query-client";
import { authKeys } from "../api/auth-keys";
import { useCurrentUser, useLogin, useLogout } from "./use-auth";

afterEach(() => vi.unstubAllGlobals());

const admin = {
  id: "0193f6a2-0000-7abc-8def-0123456789ab",
  email: "a@x.io",
  name: "Avery Admin",
  role: "ADMIN",
};
const viewer = { ...admin, id: "0193f6a2-1111-7abc-8def-0123456789ab", name: "Vic Viewer", role: "VIEWER" };

function setup(fetchImpl: (url: string) => Response) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: URL) => fetchImpl(String(url))),
  );
  const client = createQueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, wrapper };
}

function seedPrivateData(client: QueryClient) {
  client.setQueryData(["employees", "list"], { data: ["secret"] });
}

describe("useLogout", () => {
  it("signs out only after the server confirms", async () => {
    const { client, wrapper } = setup(() => new Response(null, { status: 204 }));
    client.setQueryData(authKeys.me(), admin);
    const { result } = renderHook(() => useLogout(), { wrapper });
    await act(() => result.current.mutateAsync());
    expect(client.getQueryData(authKeys.me())).toBeNull();
    expect(client.getQueryData(authKeys.signOutReason())).toBe("logout");
  });

  it("stays signed in (honestly) when the server can't be reached", async () => {
    const { client, wrapper } = setup(() => {
      throw new TypeError("Failed to fetch");
    });
    client.setQueryData(authKeys.me(), admin);
    const { result } = renderHook(() => useLogout(), { wrapper });
    await act(() => result.current.mutateAsync().catch(() => undefined));
    expect(client.getQueryData(authKeys.me())).toEqual(admin);
  });
});

describe("useLogin", () => {
  it("drops the previous user's data and does not keep the password in the mutation cache", async () => {
    const { client, wrapper } = setup(() => Response.json({ data: admin }));
    seedPrivateData(client);
    const { result, unmount } = renderHook(() => useLogin(), { wrapper });
    await act(() => result.current.mutateAsync({ email: "a@x.io", password: "secret-password" }));
    expect(client.getQueryData(authKeys.me())).toEqual(admin);
    expect(client.getQueryData(["employees", "list"])).toBeUndefined();
    unmount();
    await waitFor(() => expect(client.getMutationCache().getAll()).toHaveLength(0));
  });
});

describe("identity changes in another tab", () => {
  it("clears private data when /auth/me suddenly returns a different user", async () => {
    let current = admin;
    const { client, wrapper } = setup(() => Response.json({ data: current }));
    const { result } = renderHook(() => useCurrentUser(), { wrapper });
    await waitFor(() => expect(result.current.data).toEqual(admin));
    seedPrivateData(client);

    current = viewer; // e.g. tab B signed out admin and signed in viewer
    await act(() => client.invalidateQueries({ queryKey: authKeys.me() }));
    await waitFor(() => expect(result.current.data).toEqual(viewer));
    expect(client.getQueryData(["employees", "list"])).toBeUndefined();
  });
});
