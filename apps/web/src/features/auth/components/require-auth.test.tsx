import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { apiRequest } from "@/lib/api-client";
import { createQueryClient } from "@/lib/query-client";
import { LoginPage } from "@/pages/login-page";
import { usePermissions } from "../hooks/use-auth";
import { RequireAuth, RequireGuest } from "./require-auth";

afterEach(() => vi.unstubAllGlobals());

const admin = {
  id: "0193f6a2-0000-7abc-8def-0123456789ab",
  email: "a@x.io",
  name: "Avery Admin",
  role: "ADMIN",
};
const viewer = { ...admin, name: "Vic Viewer", role: "VIEWER" };

function unauthenticated() {
  return Response.json({ error: { code: "UNAUTHENTICATED", message: "Please sign in" } }, { status: 401 });
}

function Private() {
  const { canEditEmployees } = usePermissions();
  return <p>{canEditEmployees ? "can edit" : "read only"}</p>;
}

function ExpiringPage() {
  // Any request may discover that the session is gone.
  useQuery({ queryKey: ["employees"], queryFn: () => apiRequest("/employees", null) });
  return <p>private data</p>;
}

function renderAt(path: string, me: (url: string) => Response) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: URL) => me(String(url))),
  );
  const router = createMemoryRouter(
    [
      { element: <RequireGuest />, children: [{ path: "/login", element: <LoginPage /> }] },
      {
        element: <RequireAuth />,
        children: [
          { path: "/employees/*", element: <Private /> },
          { path: "/expiring", element: <ExpiringPage /> },
        ],
      },
    ],
    { initialEntries: [path] },
  );
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}

describe("route guards", () => {
  it("sends signed-out users to /login and remembers the page", async () => {
    const router = renderAt("/employees/abc?tab=1", unauthenticated);
    expect(await screen.findByRole("heading", { name: "Sign in" })).toBeInTheDocument();
    expect(router.state.location.search).toBe("?redirect=%2Femployees%2Fabc%3Ftab%3D1");
  });

  it("shows private pages with role-based permissions", async () => {
    renderAt("/employees", () => Response.json({ data: viewer }));
    expect(await screen.findByText("read only")).toBeInTheDocument();
  });

  it("sends signed-in users away from /login to the (validated) redirect", async () => {
    const router = renderAt("/login?redirect=%2Femployees%2Fx", () => Response.json({ data: admin }));
    expect(await screen.findByText("can edit")).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/employees/x");
  });

  it("ignores an external redirect target", async () => {
    const router = renderAt("/login?redirect=https%3A%2F%2Fevil.example", () =>
      Response.json({ data: admin }),
    );
    expect(await screen.findByText("can edit")).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/employees");
  });

  it("signs the user out when a 401 is confirmed by /auth/me, and explains why on the login page", async () => {
    let meCalls = 0;
    const router = renderAt("/expiring", (url) => {
      if (!url.endsWith("/auth/me")) return unauthenticated();
      meCalls++;
      return meCalls === 1 ? Response.json({ data: admin }) : unauthenticated();
    });
    expect(await screen.findByRole("heading", { name: "Sign in" })).toBeInTheDocument();
    expect(router.state.location.search).toBe("?redirect=%2Fexpiring");
    expect(await screen.findByRole("status")).toHaveTextContent("Your session has ended");
  });

  it("ignores a stray 401 when the session is still valid (e.g. a slow request from an old session)", async () => {
    let meCalls = 0;
    renderAt("/expiring", (url) => {
      if (!url.endsWith("/auth/me")) return unauthenticated();
      meCalls++;
      return Response.json({ data: admin });
    });
    expect(await screen.findByText("private data")).toBeInTheDocument();
    await waitFor(() => expect(meCalls).toBe(2)); // re-checked once…
    expect(screen.getByText("private data")).toBeInTheDocument(); // …and stayed signed in
  });
});
