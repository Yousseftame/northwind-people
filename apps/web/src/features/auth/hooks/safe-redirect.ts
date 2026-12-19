export const DEFAULT_AFTER_LOGIN = "/employees";

/**
 * The login page reads ?redirect=/where/you/were. Without this check an attacker could send
 * a link like /login?redirect=https://evil.example and our app would forward users there
 * right after they typed their password ("open redirect"). Only same-site paths are allowed.
 */
export function safeRedirect(value: string | null | undefined): string {
  if (!value || !value.startsWith("/")) return DEFAULT_AFTER_LOGIN;
  // "//evil.example" and "/\evil.example" are treated by browsers as another host.
  if (value.startsWith("//") || value.startsWith("/\\")) return DEFAULT_AFTER_LOGIN;
  // Never bounce back to the login page itself.
  if (value === "/login" || value.startsWith("/login?") || value.startsWith("/login/"))
    return DEFAULT_AFTER_LOGIN;
  // Control characters (tabs/newlines) can be stripped by browsers and turn "/\t/evil" into "//evil".
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001F\u007F]/.test(value)) return DEFAULT_AFTER_LOGIN;
  return value;
}

/** Builds /login?redirect=… for the page the user tried to open. */
export function loginPath(from?: string): string {
  if (!from || from === "/" || safeRedirect(from) === DEFAULT_AFTER_LOGIN) return "/login";
  return `/login?redirect=${encodeURIComponent(from)}`;
}
