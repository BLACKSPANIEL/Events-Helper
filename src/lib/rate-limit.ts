import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";

export type RateLimitResult = { allowed: boolean; retryAfter: number };

/** Extract the client IP from incoming request headers. */
export function getClientIp(headerStore: Pick<Headers, "get">): string {
  const forwarded = headerStore.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return headerStore.get("x-real-ip")?.trim() || "anon";
}

/**
 * Atomically consume one attempt from a persistent IP bucket.
 * The bucket is identified by `bucket` (stored in rate_limits.public_number).
 */
export async function consumeRateLimit(
  ip: string,
  bucket: string,
  limit = 5,
  windowSeconds = 600
): Promise<RateLimitResult> {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("consume_rate_limit", {
    p_ip: ip || "anon",
    p_bucket: bucket,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });

  if (error) {
    // Fail closed if the rate-limit store is unavailable.
    return { allowed: false, retryAfter: windowSeconds };
  }

  const row = Array.isArray(data) ? data[0] : data;
  return {
    allowed: Boolean(row?.allowed),
    retryAfter: Number(row?.retry_after ?? 0),
  };
}
