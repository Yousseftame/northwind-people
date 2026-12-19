import { authUserResponseSchema, type LoginInput, type User } from "@ems/contracts";
import { apiRequest, isApiError } from "@/lib/api-client";

/** Returns the signed-in user, or null when there is no valid session (401 is an expected answer here). */
export async function fetchCurrentUser(signal?: AbortSignal): Promise<User | null> {
  try {
    return (await apiRequest("/auth/me", authUserResponseSchema, { signal })).data;
  } catch (error) {
    if (isApiError(error) && error.status === 401) return null;
    throw error;
  }
}

/** On success the server sets an httpOnly session cookie. JavaScript never sees the token. */
export async function login(input: LoginInput): Promise<User> {
  return (await apiRequest("/auth/login", authUserResponseSchema, { method: "POST", body: input })).data;
}

export async function logout(): Promise<void> {
  await apiRequest("/auth/logout", null, { method: "POST" });
}
