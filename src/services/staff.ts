"use server";

import { createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAuth, requirePermission } from "@/lib/auth";
import { hasPermission, canAccessServer, canManageRole } from "@/lib/permissions";
import { auditAction } from "@/services/audit";
import { createNotification } from "@/services/notifications";
import { z } from "zod";
import type { Role, ServerCode } from "@/types/database";

const AssignRoleSchema = z.object({
  profileId: z.string().uuid(),
  role: z.enum(["owner", "main_admin", "category_head", "checker", "observer"]),
  serverAccess: z.string().optional(), // comma-separated server codes
});

const UpdateServerSchema = z.object({
  serverId: z.string().uuid(),
  name: z.string().min(1).optional(),
  isActive: z.boolean().optional(),
});

const UpdateSettingSchema = z.object({
  serverId: z.string().uuid(),
  categoryId: z.string().uuid(),
  isOpen: z.boolean(),
  closeReason: z.string().optional().nullable(),
  closeMessage: z.string().optional().nullable(),
});

export async function getStaffList() {
  const profile = await requireAuth();
  await requirePermission("staff.view");

  const supabase = createServerClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("*, servers(code, name)")
    .order("created_at", { ascending: true });

  if (error) throw error;
  return data;
}

export async function assignRole(formData: FormData) {
  const actor = await requireAuth();
  const parsed = AssignRoleSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    return { error: "Ошибка валидации", issues: parsed.error.flatten().fieldErrors };
  }
  const { profileId, role, serverAccess } = parsed.data;

  await requirePermission("roles.assign");

  // Cannot change own role
  if (profileId === actor.id) {
    return { error: "Нельзя изменить собственную роль" };
  }

  // Hierarchy check
  if (!canManageRole(actor.role, role as any)) {
    return { error: "Недостаточно прав для назначения этой роли" };
  }

  const admin = createAdminClient();

  // Fetch target to ensure exists
  const { data: target } = await admin.from("profiles").select("id, role").eq("id", profileId).single();
  if (!target) return { error: "Пользователь не найден" };

  const oldRole = target.role;

  const accessArray = serverAccess
    ? serverAccess.split(",").map((s) => s.trim()).filter(Boolean)
    : [];

  const { data, error } = await admin
    .from("profiles")
    .update({
      role,
      server_access: accessArray.length > 0 ? accessArray : null,
      category_access: ["event_helper"],
      updated_at: new Date().toISOString(),
    })
    .eq("id", profileId)
    .select()
    .single();

  if (error) return { error: error.message };

  await createNotification({
    userProfileId: profileId,
    type: "role_change" as any,
    title: "Изменение роли",
    message: `Вам назначена роль ${roleLabel(role)}.`,
    entityType: "profile",
    entityId: profileId,
    deliveryMethod: "web",
  });

  await auditAction({
    action: "user_role_changed",
    entityType: "profile",
    entityId: profileId,
    details: { old_role: oldRole, new_role: role, server_access: accessArray },
  });

  return { success: true, profile: data };
}

export async function removeRole(formData: FormData) {
  const actor = await requireAuth();
  const profileId = formData.get("profileId") as string;

  await requirePermission("roles.manage");

  if (profileId === actor.id) {
    return { error: "Нельзя снять собственную роль" };
  }

  const admin = createAdminClient();
  const { data: target } = await admin
    .from("profiles")
    .select("id, role")
    .eq("id", profileId)
    .single();
  if (!target) return { error: "Пользователь не найден" };

  if (!canManageRole(actor.role, "observer")) {
    return { error: "Недостаточно прав" };
  }

  const { error } = await admin
    .from("profiles")
    .update({ role: "observer", server_access: null, updated_at: new Date().toISOString() })
    .eq("id", profileId);

  if (error) return { error: error.message };

  await auditAction({
    action: "user_role_removed",
    entityType: "profile",
    entityId: profileId,
    details: { old_role: target.role, new_role: "observer" },
  });

  return { success: true };
}

export async function getServers() {
  const profile = await requireAuth();
  await requirePermission("servers.view");

  const supabase = createServerClient();
  const { data, error } = await supabase
    .from("servers")
    .select("*")
    .order("name", { ascending: true });

  if (error) throw error;
  return data;
}

export async function updateServer(formData: FormData) {
  const actor = await requireAuth();
  await requirePermission("servers.manage");

  const parsed = UpdateServerSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { error: "Ошибка валидации" };
  const { serverId, name, isActive } = parsed.data;

  const admin = createAdminClient();
  const updates: Record<string, any> = { updated_at: new Date().toISOString() };
  if (name !== undefined) updates.name = name;
  if (isActive !== undefined) updates.is_active = isActive;

  const { error } = await admin.from("servers").update(updates).eq("id", serverId);
  if (error) return { error: error.message };

  await auditAction({
    action: "server_updated",
    entityType: "server",
    entityId: serverId,
    details: updates,
  });

  return { success: true };
}

export async function getServerSettings() {
  const profile = await requireAuth();
  await requirePermission("settings.manage");

  const supabase = createServerClient();
  const { data, error } = await supabase
    .from("application_settings")
    .select("*, servers(code, name), application_categories(name)")
    .order("created_at", { ascending: true });

  if (error) throw error;
  return data;
}

export async function updateServerSetting(formData: FormData) {
  const actor = await requireAuth();
  await requirePermission("settings.manage");

  const parsed = UpdateSettingSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { error: "Ошибка валидации" };
  const { serverId, categoryId, isOpen, closeReason, closeMessage } = parsed.data;

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("application_settings")
    .upsert(
      {
        server_id: serverId,
        category_id: categoryId,
        is_open: isOpen,
        close_reason: closeReason ?? null,
        close_message: closeMessage ?? null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "server_id, category_id" }
    )
    .select()
    .single();

  if (error) return { error: error.message };

  await auditAction({
    action: "setting_toggled",
    entityType: "setting",
    entityId: data.id,
    details: { server_id: serverId, category_id: categoryId, is_open: isOpen },
  });

  return { success: true, setting: data };
}

function roleLabel(role: string): string {
  const map: Record<string, string> = {
    owner: "ГК",
    main_admin: "ЗГК",
    category_head: "Ивент-Админ",
    checker: "Ивент-Хелпер",
    observer: "Кандидат",
  };
  return map[role] ?? role;
}
