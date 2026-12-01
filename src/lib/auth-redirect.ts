/**
 * Auth redirect helpers — shared by the login page and /auth/callback route.
 *
 * Pure and dependency-free on purpose: every value that ends up in a redirect
 * is attacker-controllable (query params), so this module is the single
 * choke-point that decides what is safe. Keep it import-free so it can be
 * unit-tested standalone.
 */

const DEFAULT_NEXT_PATH = "/dashboard";

/**
 * Sanitizes a `next` path for post-login redirect. Only same-origin relative
 * paths are allowed; anything else falls back to the vault default.
 *
 * Rejects: absolute URLs, protocol-relative (`//evil.com`), backslash tricks
 * (`/\evil.com`), control characters, embedded schemes (`https://`, `//`),
 * and oversized values.
 */
export function sanitizeNextPath(raw: string | null | undefined): string {
  if (!raw) return DEFAULT_NEXT_PATH;
  const v = raw.trim();
  if (v.length === 0 || v.length > 256) return DEFAULT_NEXT_PATH;
  if (!v.startsWith("/")) return DEFAULT_NEXT_PATH;
  if (v.startsWith("//") || v.startsWith("/\\")) return DEFAULT_NEXT_PATH;
  // ASCII controls, Unicode line/paragraph separators (U+2028/9), backslashes.
  if (/[\\\p{Cc}\p{Zl}\p{Zp}]/u.test(v)) return DEFAULT_NEXT_PATH;
  if (v.includes("://")) return DEFAULT_NEXT_PATH;
  return v;
}

/**
 * Resolves the origin the app is currently served from:
 *   1. The live browser origin (always correct for the page the user is on —
 *      production, deploy previews, LAN demo IPs).
 *   2. `NEXT_PUBLIC_SITE_URL` / `NEXT_PUBLIC_APP_URL` (server-side / build
 *      fallback when there is no window).
 *   3. `http://localhost:3000` last-resort for local development.
 */
export function getSiteOrigin(): string {
  if (typeof window !== "undefined" && window.location?.origin) {
    return window.location.origin;
  }
  const env =
    process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL || "";
  if (env) return env.replace(/\/+$/, "");
  return "http://localhost:3000";
}

/**
 * Builds the magic-link landing URL: `/auth/callback?next=<sanitized>`.
 * The callback exchanges the PKCE code server-side and redirects onward.
 */
export function buildAuthCallbackUrl(origin: string, nextPath: string): string {
  return `${origin.replace(/\/+$/, "")}/auth/callback?next=${encodeURIComponent(
    sanitizeNextPath(nextPath)
  )}`;
}
