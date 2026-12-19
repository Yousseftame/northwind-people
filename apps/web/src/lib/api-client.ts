import { apiErrorResponseSchema, type ErrorCode, type ErrorDetail } from "@ems/contracts";
import type { z } from "zod";
import { API_URL } from "./env";

/**
 * Error thrown for every failed request. Components read `status`, `code` and `details`
 * instead of parsing raw responses.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly code: ErrorCode | "NETWORK_ERROR" | "UNEXPECTED_RESPONSE";
  readonly details: ErrorDetail[];
  readonly requestId: string | undefined;

  constructor(init: {
    status: number;
    code: ApiError["code"];
    message: string;
    details?: ErrorDetail[];
    requestId?: string;
  }) {
    super(init.message);
    this.name = "ApiError";
    this.status = init.status;
    this.code = init.code;
    this.details = init.details ?? [];
    this.requestId = init.requestId;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

type QueryValue = string | number | undefined;

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  query?: Record<string, QueryValue>;
  body?: unknown;
  signal?: AbortSignal;
}

/**
 * The ONLY place that calls fetch().
 * - builds the URL and query string
 * - sends JSON
 * - turns error responses into ApiError
 * - validates successful responses against the shared contract (catches API drift early)
 */
export async function apiRequest<TSchema extends z.ZodType>(
  path: string,
  schema: TSchema | null,
  { method = "GET", query, body, signal }: RequestOptions = {},
): Promise<z.output<TSchema>> {
  // API_URL is usually relative ("/api/v1"); resolve it against the page's origin.
  const url = new URL(`${API_URL}${path}`, window.location.origin);
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== "") url.searchParams.set(key, String(value));
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      signal,
      // Send the session cookie. "same-origin" (not "include") means it is never sent to other sites.
      credentials: "same-origin",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    // Aborted requests (TanStack Query cancels outdated ones) must stay AbortErrors.
    if (signal?.aborted) throw error;
    throw new ApiError({
      status: 0,
      code: "NETWORK_ERROR",
      message: "Cannot reach the server. Check that the API is running.",
    });
  }

  if (response.status === 204) {
    // Only endpoints that promise "no body" (schema === null, e.g. DELETE) may answer 204.
    if (schema === null) return undefined as z.output<TSchema>;
    throw new ApiError({ status: 204, code: "UNEXPECTED_RESPONSE", message: "The server sent no data." });
  }

  const payload: unknown = await response.json().catch((error: unknown) => {
    if (signal?.aborted) throw error; // cancelled while reading the body: stay an AbortError
    return null; // not JSON (e.g. a proxy error page)
  });

  if (!response.ok) {
    const parsed = apiErrorResponseSchema.safeParse(payload);
    if (parsed.success) {
      const { code, message, details, requestId } = parsed.data.error;
      throw new ApiError({ status: response.status, code, message, details, requestId });
    }
    throw new ApiError({
      status: response.status,
      code: "UNEXPECTED_RESPONSE",
      message: `Request failed with status ${response.status}`,
    });
  }

  if (!schema) return payload as z.output<TSchema>;
  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    console.error("Response did not match the contract", parsed.error.issues);
    throw new ApiError({
      status: response.status,
      code: "UNEXPECTED_RESPONSE",
      message: "The server sent data in an unexpected format.",
    });
  }
  return parsed.data;
}
