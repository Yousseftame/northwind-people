import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api-client";
import { EmployeeForm } from "./employee-form";

const DEPARTMENT_ID = "0193f6a2-1234-7abc-8def-0123456789ab";

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ data: [{ id: DEPARTMENT_ID, name: "Engineering" }] })),
  );
});
afterEach(() => vi.unstubAllGlobals());

const existing = {
  id: "0193f6a2-0000-7abc-8def-0123456789ab",
  firstName: "Layla",
  lastName: "Haddad",
  email: "layla.haddad@northwind.example",
  phone: null,
  jobTitle: "Engineer",
  employmentStatus: "TERMINATED" as const,
  hireDate: "2023-04-03",
  department: { id: DEPARTMENT_ID, name: "Engineering" },
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("EmployeeForm", () => {
  it("shows field errors and does not submit invalid data", async () => {
    const onSubmit = vi.fn();
    render(<EmployeeForm onSubmit={onSubmit} onCancel={() => {}} submitLabel="Add employee" />, { wrapper });

    await userEvent.type(screen.getByLabelText("Work email"), "not-an-email");
    await userEvent.click(screen.getByRole("button", { name: "Add employee" }));

    expect(await screen.findByText("Must be a valid email address")).toBeInTheDocument();
    expect(screen.getAllByText("Required").length).toBeGreaterThanOrEqual(3);
    expect(screen.getByLabelText("Work email")).toHaveAttribute("aria-invalid", "true");
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("reports only the changed fields when editing", async () => {
    const onSubmit = vi.fn(async () => {});
    render(<EmployeeForm employee={existing} onSubmit={onSubmit} onCancel={() => {}} submitLabel="Save" />, {
      wrapper,
    });

    const firstName = screen.getByLabelText("First name");
    await userEvent.clear(firstName);
    await userEvent.type(firstName, "Leila");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ firstName: "Leila" }), ["firstName"]);
  });

  it("shows a 409 from the server on the email field", async () => {
    const onSubmit = vi.fn(async () => {
      throw new ApiError({ status: 409, code: "EMAIL_TAKEN", message: "Email already in use" });
    });
    render(<EmployeeForm employee={existing} onSubmit={onSubmit} onCancel={() => {}} submitLabel="Save" />, {
      wrapper,
    });

    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("An employee with this email already exists")).toBeInTheDocument();
  });
});
