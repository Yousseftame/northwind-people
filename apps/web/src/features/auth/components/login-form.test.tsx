import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api-client";
import { LoginForm } from "./login-form";

describe("LoginForm", () => {
  it("validates before sending anything", async () => {
    const onSubmit = vi.fn();
    render(<LoginForm onSubmit={onSubmit} />);
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findAllByText("Required")).toHaveLength(2);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("sends a normalised email and the exact password", async () => {
    const onSubmit = vi.fn(async () => undefined);
    render(<LoginForm onSubmit={onSubmit} />);
    await userEvent.type(screen.getByLabelText("Email"), "  Admin@Northwind.Example ");
    await userEvent.type(screen.getByLabelText("Password"), " secret with spaces ");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(onSubmit).toHaveBeenCalledWith({
      email: "admin@northwind.example",
      password: " secret with spaces ",
    });
  });

  it("shows a generic error, clears the password and focuses it on wrong credentials", async () => {
    const onSubmit = vi.fn(async () => {
      throw new ApiError({ status: 401, code: "INVALID_CREDENTIALS", message: "Invalid email or password" });
    });
    render(<LoginForm onSubmit={onSubmit} />);
    await userEvent.type(screen.getByLabelText("Email"), "admin@northwind.example");
    await userEvent.type(screen.getByLabelText("Password"), "wrong-password");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Incorrect email or password.");
    expect(screen.getByLabelText("Password")).toHaveValue("");
    expect(screen.getByLabelText("Password")).toHaveFocus();
    expect(screen.getByLabelText("Email")).toHaveValue("admin@northwind.example");
  });

  it("shows the server's rate-limit message", async () => {
    const onSubmit = vi.fn(async () => {
      throw new ApiError({
        status: 429,
        code: "TOO_MANY_REQUESTS",
        message: "Too many login attempts. Try again in 15 minutes.",
      });
    });
    render(<LoginForm onSubmit={onSubmit} />);
    await userEvent.type(screen.getByLabelText("Email"), "admin@northwind.example");
    await userEvent.type(screen.getByLabelText("Password"), "x");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Too many login attempts");
  });

  it("toggles password visibility", async () => {
    render(<LoginForm onSubmit={vi.fn()} />);
    const password = screen.getByLabelText("Password");
    expect(password).toHaveAttribute("type", "password");
    await userEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(password).toHaveAttribute("type", "text");
  });
});
