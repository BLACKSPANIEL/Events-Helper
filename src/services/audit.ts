"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { createServerClient } from "@/lib/supabase/server";
import { requireAuth } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { ApplicationStatus } from "@/types/database";

/**
 * Write an immutable audit log entry. Uses the service-role client because
 * RLS forbids client-side INSERT on audit_logs.
 */
export async function logAudit({
  action,
  entityType,
  entityId,
  details,
  performedBy,
  ipAddress,
  userAgent,
}: {
  action: string;
  entityType: string;
  entityId?: string;
  details?: Record<string, unknown>;
  performedBy: string;
  ipAddress?: string;
  userAgent?: string;
}) {
  const admin = createAdminClient();
  const { error } = await admin.from("audit_logs").insert({
    action,
    entity_type: entityType,
    entity_id: entityId ?? null,
    performed_by: performedBy,
    details: details ?? {},
    ip_address: ipAddress ?? null,
    user_agent: userAgent ?? null,
  });

  if (error) {
    // Never throw from audit logging to avoid breaking the calling operation;
    // the failure is surfaceable via server logs.
    console.error("audit_log_insert_failed", error.message);
  }
}

/**
 * Convenience wrapper: authenticate, then audit. Intended to be called from
 * server actions after the primary action succeeds.
 */
export async function auditAction({
  action,
  entityType,
  entityId,
  details,
  ipAddress,
  userAgent,
}: {
  action: string;
  entityType: string;
  entityId?: string;
  details?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
}) {
  let performedBy = "system";
  try {
    const profile = await requireAuth();
    performedBy = profile.id;
  } catch {
    // ignore; fall back to "system"
  }
  return logAudit({ action, entityType, entityId, details, performedBy, ipAddress, userAgent });
}
