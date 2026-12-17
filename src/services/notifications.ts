"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { createServerClient } from "@/lib/supabase/server";
import { requireAuth, requirePermission } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { logAudit } from "@/services/audit";
import type { Notification } from "@/types/database";

export async function getNotifications({ limit = 50 }: { limit?: number } = {}) {
  const profile = await requireAuth();
  const supabase = createServerClient();

  const { data, error } = await supabase
    .from("notifications")
    .select("*")
    .eq("user_profile_id", profile.id)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) throw error;
  return data as Notification[];
}

export async function getUnreadCount() {
  const profile = await requireAuth();
  const supabase = createServerClient();

  const { count, error } = await supabase
    .from("notifications")
    .select("*", { head: true, count: "exact" })
    .eq("user_profile_id", profile.id)
    .eq("is_read", false);

  if (error) throw error;
  return count ?? 0;
}

export async function markNotificationRead(notificationId: string) {
  const profile = await requireAuth();
  const supabase = createServerClient();

  const { data, error } = await supabase
    .from("notifications")
    .update({ is_read: true, read_at: new Date().toISOString() })
    .eq("id", notificationId)
    .eq("user_profile_id", profile.id)
    .select()
    .single();

  if (error) throw error;
  return data as Notification;
}

export async function markAllNotificationsRead() {
  const profile = await requireAuth();
  const supabase = createServerClient();

  const { error } = await supabase
    .from("notifications")
    .update({ is_read: true, read_at: new Date().toISOString() })
    .eq("user_profile_id", profile.id)
    .eq("is_read", false);

  if (error) throw error;
}

type CreateNotificationInput = {
  userProfileId: string;
  type: Notification["type"];
  title: string;
  message: string;
  entityType?: string;
  entityId?: string;
  deliveryMethod?: "telegram" | "web" | "both";
};

export async function createNotification(input: CreateNotificationInput) {
  const actor = await requireAuth();
  // Only staff may create notifications for others; candidates only via system.
  await requirePermission("applications.comment");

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

  await logAudit({
    action: "notification_created",
    entityType: "notification",
    entityId: data.id,
    details: { type: input.type, user_profile_id: input.userProfileId },
    performedBy: actor.id,
  });

  return data as Notification;
}

export async function sendTelegramNotification(chatId: string | number, text: string) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return { ok: false, error: "TELEGRAM_BOT_TOKEN not configured" };

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML" }),
    });
    const json = await res.json().catch(() => ({}));
    return { ok: res.ok, ...json };
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}
