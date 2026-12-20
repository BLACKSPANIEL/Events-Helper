"use server";

import { createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAuth, requirePermission } from "@/lib/auth";
import { canManageRole } from "@/lib/permissions";
import { auditAction } from "@/services/audit";
import { createNotification } from "@/services/notifications";
import { z } from "zod";
import type { Role, ServerCode } from "@/types/database";

const VALID_SERVER_CODES: ServerCode[] = ["nevsky", "baltyisky"];

const AssignRoleSchema = z.object({
  profileId: z.string().uuid(),
  role: z.enum(["owner", "main_admin", "category_head", "checker", "observer"]),
  serverAccess: z.string().optional(), // comma-separated server codes
});

const RemoveRoleSchema = z.object({
  profileId: z.string().uuid(),
});

const BooleanInput = z
  .union([z.boolean(), z.enum(["true", "false", "on", "off"])])
  .transform((v) => v === true || v === "true" || v === "on");

const UpdateServerSchema = z.object({
  serverId: z.string().uuid(),
  name: z.string().trim().min(1).max(100).optional(),
  isActive: BooleanInput.optional(),
});

const UpdateSettingSchema = z.object({
  serverId: z.string().uuid(),
  categoryId: z.string().uuid(),
  isOpen: BooleanInput,
  closeReason: z.string().max(500).optional().nullable(),
  closeMessage: z.string().max(2000).optional().nullable(),
});

function normalizeOptionalText(value: string | null | undefined): string | null {
  if (value == null) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export async function getStaffList() {
  await requireAuth();
  await requirePermission("staff.view");

  const supabase = createServerClient();
  const { data, error } = await supabase
    .from("profiles")
    .select(
      "id, role, server_access, category_access, full_name, avatar_url, discord_tag, age_verified, created_at, updated_at"
    )
    .neq("role", "observer")
    .order("created_at", { ascending: true });

  if (error) throw error;
  return data;
}

export async function assignRole(formData: FormData) {
  const actor = await requireAuth();
  await requirePermission("roles.assign");

  const parsed = AssignRoleSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    return { error: "Ошибка валидации", issues: parsed.error.flatten().fieldErrors };
  }
  const { profileId, role, serverAccess } = parsed.data;

  // Cannot change own role
  if (profileId === actor.id) {
    return { error: "Нельзя изменить собственную роль" };
  }

  const admin = createAdminClient();

  // Fetch target and check hierarchy for BOTH the old and new role.
  const { data: target } = await admin
    .from("profiles")
    .select("id, role")
    .eq("id", profileId)
    .single();
  if (!target) return { error: "Пользователь не найден" };

  if (!canManageRole(actor.role, target.role as Role)) {
    return { error: "Недостаточно прав для изменения этого пользователя" };
  }

  if (!canManageRole(actor.role, role)) {
    return { error: "Недостаточно прав для назначения этой роли" };
  }

  const accessCodes = serverAccess
    ? Array.from(new Set(serverAccess.split(",").map((s) => s.trim()).filter(Boolean)))
    : [];

  const invalidCode = accessCodes.find(
    (code) => !VALID_SERVER_CODES.includes(code as ServerCode)
  );
  if (invalidCode) {
    return { error: `Неизвестный сервер: ${invalidCode}` };
  }

  const isUnrestricted = role === "owner" || role === "main_admin";
  const normalizedAccess = isUnrestricted
    ? null
    : accessCodes.length > 0
      ? (accessCodes as ServerCode[])
      : null;

  const { data, error } = await admin
    .from("profiles")
    .update({
      role,
      server_access: normalizedAccess,
      category_access: role === "category_head" ? ["event_helper"] : null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", profileId)
    .select()
    .single();

  if (error) return { error: error.message };

  try {
    await createNotification({
      userProfileId: profileId,
      type: "role_change",
      title: "Изменение роли",
      message: `Вам назначена роль ${roleLabel(role)}.`,
      entityType: "profile",
      entityId: profileId,
      deliveryMethod: "web",
    });
  } catch (notifyError) {
    console.error("Failed to notify user about role change", notifyError);
  }

  await auditAction({
    action: "user_role_changed",
    entityType: "profile",
    entityId: profileId,
    details: {
      old_role: target.role,
      new_role: role,
      server_access: normalizedAccess,
    },
  });

  return { success: true, profile: data };
}

export async function removeRole(formData: FormData) {
  const actor = await requireAuth();
  await requirePermission("roles.manage");

  const parsed = RemoveRoleSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { error: "Ошибка валидации" };
  const { profileId } = parsed.data;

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

  if (!canManageRole(actor.role, target.role as Role)) {
    return { error: "Недостаточно прав для изменения этого пользователя" };
  }

  const { error } = await admin
    .from("profiles")
    .update({
      role: "observer",
      server_access: null,
      category_access: null,
      updated_at: new Date().toISOString(),
    })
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
  await requireAuth();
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
  await requireAuth();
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
  await requireAuth();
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
  await requireAuth();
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
        close_reason: normalizeOptionalText(closeReason),
        close_message: normalizeOptionalText(closeMessage),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "server_id,category_id" }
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
