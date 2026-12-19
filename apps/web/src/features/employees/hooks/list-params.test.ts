import { describe, expect, it } from "vitest";
import { applyListParamsChange, parseListParams, serializeListParams } from "./list-params";

describe("employee list URL params", () => {
  it("falls back to defaults for missing or invalid values", () => {
    const params = parseListParams(new URLSearchParams("page=abc&limit=500&status=BOGUS&sortBy=password"));
    expect(params).toMatchObject({
      page: 1,
      limit: 10,
      status: undefined,
      sortBy: "createdAt",
      sortOrder: "desc",
    });
  });

  it("keeps valid values", () => {
    const params = parseListParams(new URLSearchParams("page=3&limit=20&status=ON_LEAVE&search=layla"));
    expect(params).toMatchObject({ page: 3, limit: 20, status: "ON_LEAVE", search: "layla" });
  });

  it("omits defaults when serializing", () => {
    const query = serializeListParams(parseListParams(new URLSearchParams("page=1&status=ACTIVE")));
    expect(query.toString()).toBe("status=ACTIVE");
  });

  it("resets to page 1 when a filter changes", () => {
    const current = parseListParams(new URLSearchParams("page=4"));
    expect(applyListParamsChange(current, { status: "ACTIVE" }).page).toBe(1);
    expect(applyListParamsChange(current, { search: "ahmed" }).page).toBe(1);
  });

  it("keeps the page when only the page changes or a filter is set to the same value", () => {
    const current = parseListParams(new URLSearchParams("page=4&status=ACTIVE"));
    expect(applyListParamsChange(current, { page: 5 }).page).toBe(5);
    expect(applyListParamsChange(current, { status: "ACTIVE" }).page).toBe(4);
  });
});
