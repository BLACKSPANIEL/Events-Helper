export const DEFAULT_AUTH_REDIRECT = "/dashboard";

/**
 * Allow only same-origin relative redirect paths.
 * Rejects absolute URLs, protocol-relative paths, backslashes and control chars.
 */
export function getSafeRedirectPath(
  value: string | null | undefined,
  fallback = DEFAULT_AUTH_REDIRECT
): string {
  if (typeof value !== "string") return fallback;

  const candidate = value.trim();
  if (
    !candidate.startsWith("/") ||
    candidate.startsWith("//") ||
    candidate.includes("\\") ||
    /[\u0000-\u001F\u007F]/.test(candidate)
  ) {
    return fallback;
  }

  return candidate;
}
