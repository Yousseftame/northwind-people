/**
 * Base path of the API. It is RELATIVE ("/api/v1") on purpose: the browser always talks to the
 * same origin that served the page, so the session cookie is a first-party cookie (D-23).
 * In development Vite proxies /api to the Express server; in production Express serves this app.
 */
export const API_URL = (import.meta.env.VITE_API_URL ?? "/api/v1").replace(/\/$/, "");
