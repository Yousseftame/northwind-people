import { employeeResponseSchema } from "@ems/contracts";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, apiRequest } from "./api-client";

afterEach(() => vi.unstubAllGlobals());

function mockFetch(response: Response) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => response),
  );
}

describe("apiRequest", () => {
  it("turns an API error body into an ApiError with code and field details", async () => {
    mockFetch(
      Response.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Invalid request",
            details: [{ path: "email", message: "Bad" }],
            requestId: "r1",
          },
        },
        { status: 400 },
      ),
    );
    const error = await apiRequest("/employees", employeeResponseSchema).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 400,
      code: "VALIDATION_ERROR",
      requestId: "r1",
      details: [{ path: "email" }],
    });
  });

  it("accepts 204 only when no body is expected", async () => {
    mockFetch(new Response(null, { status: 204 }));
    await expect(apiRequest("/employees/x", null, { method: "DELETE" })).resolves.toBeUndefined();

    mockFetch(new Response(null, { status: 204 }));
    await expect(apiRequest("/employees/x", employeeResponseSchema)).rejects.toMatchObject({
      code: "UNEXPECTED_RESPONSE",
    });
  });

  it("rejects responses that do not match the contract", async () => {
    mockFetch(Response.json({ data: { id: "not-a-uuid" } }));
    await expect(apiRequest("/employees/x", employeeResponseSchema)).rejects.toMatchObject({
      code: "UNEXPECTED_RESPONSE",
    });
  });

  it("reports network failures as NETWORK_ERROR", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
    );
    await expect(apiRequest("/health", null)).rejects.toMatchObject({ status: 0, code: "NETWORK_ERROR" });
  });
});
