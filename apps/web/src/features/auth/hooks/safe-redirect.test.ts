import { describe, expect, it } from "vitest";
import { DEFAULT_AFTER_LOGIN, loginPath, safeRedirect } from "./safe-redirect";

describe("safeRedirect", () => {
  it("keeps same-site paths, including query strings", () => {
    expect(safeRedirect("/employees/abc")).toBe("/employees/abc");
    expect(safeRedirect("/employees?status=ACTIVE&page=2")).toBe("/employees?status=ACTIVE&page=2");
  });

  it.each([
    null,
    "",
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "javascript:alert(1)",
    "/\t/evil.example",
    "/login",
    "/login?redirect=/employees",
  ])("rejects %j", (value) => {
    expect(safeRedirect(value)).toBe(DEFAULT_AFTER_LOGIN);
  });
});

describe("loginPath", () => {
  it("remembers where the user wanted to go", () => {
    expect(loginPath("/employees/abc?x=1")).toBe("/login?redirect=%2Femployees%2Fabc%3Fx%3D1");
  });
  it("omits the parameter when it adds nothing", () => {
    expect(loginPath("/")).toBe("/login");
    expect(loginPath(undefined)).toBe("/login");
  });
});
