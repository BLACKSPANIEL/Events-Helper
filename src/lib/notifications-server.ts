import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import type { Notification } from "@/types/database";

export type InsertNotificationInput = {
  userProfileId: string;
  type: Notification["type"];
  title: string;
  message: string;
  entityType?: string;
  entityId?: string;
  deliveryMethod?: "telegram" | "web" | "both" | "discord";
};

/**
 * Low-level notification insert for trusted server-side services only.
 * Never expose this module to client components.
 */
export async function insertNotification(input: InsertNotificationInput) {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("notifications")
    .insert({
      user_profile_id: input.userProfileId,
      type: input.type,
      title: input.title,
      message: input.message,
      entity_type: input.entityType ?? null,
      entity_id: input.entityId ?? null,
      delivery_method: input.deliveryMethod ?? "web",
      is_sent: false,
      is_read: false,
    })
    .select()
    .single();

  if (error) throw error;
  return data as Notification;
}

/** Insert a system notification for every staff member (non-observer). */
export async function notifyStaff(input: Omit<InsertNotificationInput, "userProfileId">) {
  const admin = createAdminClient();
  const { data: staff, error } = await admin
    .from("profiles")
    .select("id")
    .neq("role", "observer");

  if (error) throw error;

  for (const member of staff ?? []) {
    await insertNotification({ ...input, userProfileId: member.id });
  }
}
