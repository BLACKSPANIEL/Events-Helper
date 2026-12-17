import type { Profile, Role, ServerCode } from "@/types/database";

export type PermissionKey =
  | "applications.view"
  | "applications.view_all"
  | "applications.review"
  | "applications.change_status"
  | "applications.assign"
  | "applications.comment"
  | "interviews.view"
  | "interviews.create"
  | "interviews.edit"
  | "interviews.cancel"
  | "staff.view"
  | "staff.manage"
  | "roles.assign"
  | "roles.manage"
  | "servers.view"
  | "servers.manage"
  | "statistics.view"
  | "audit.view"
  | "settings.manage";

export interface PermissionContext {
  serverId?: string;
  applicationId?: string;
}

export type DisplayRole = "ГК" | "ЗГК" | "Ивент-Админ" | "Ивент-Хелпер" | "Кандидат";

const ROLE_LABELS: Record<Role, DisplayRole | "Кандидат"> = {
  owner: "ГК",
  main_admin: "ЗГК",
  category_head: "Ивент-Админ",
  checker: "Ивент-Хелпер",
  observer: "Кандидат",
};

export function roleLabel(role: Role): DisplayRole | "Кандидат" {
  return ROLE_LABELS[role];
}

export function isTeamRole(role: Role): boolean {
  return role !== "observer";
}

/**
 * Default permissions granted by role. Source of truth for role-based access.
 * Actual DB `permissions` table can extend/override these; this is the fallback
 * used when checking on the server before any DB query.
 */
const ROLE_PERMISSIONS: Record<Role, PermissionKey[]> = {
  owner: [
    "applications.view",
    "applications.view_all",
    "applications.review",
    "applications.change_status",
    "applications.assign",
    "applications.comment",
    "interviews.view",
    "interviews.create",
    "interviews.edit",
    "interviews.cancel",
    "staff.view",
    "staff.manage",
    "roles.assign",
    "roles.manage",
    "servers.view",
    "servers.manage",
    "statistics.view",
    "audit.view",
    "settings.manage",
  ],
  main_admin: [
    "applications.view",
    "applications.view_all",
    "applications.review",
    "applications.change_status",
    "applications.assign",
    "applications.comment",
    "interviews.view",
    "interviews.create",
    "interviews.edit",
    "interviews.cancel",
    "staff.view",
    "staff.manage",
    "roles.assign",
    "servers.view",
    "statistics.view",
    "audit.view",
    "settings.manage",
  ],
  category_head: [
    "applications.view",
    "applications.review",
    "applications.change_status",
    "applications.assign",
    "applications.comment",
    "interviews.view",
    "interviews.create",
    "interviews.edit",
    "staff.view",
    "statistics.view",
    "servers.view",
  ],
  checker: [
    "applications.view",
    "applications.review",
    "applications.change_status",
    "applications.comment",
    "interviews.view",
    "staff.view",
  ],
  observer: [],
};

/**
 * Hierarchy: higher roles can manage lower ones.
 */
const ROLE_RANK: Record<Role, number> = {
  owner: 4,
  main_admin: 3,
  category_head: 2,
  checker: 1,
  observer: 0,
};

export function roleRank(role: Role): number {
  return ROLE_RANK[role];
}

export function canManageRole(managerRole: Role, targetRole: Role): boolean {
  // ГК управляет всеми. ЗГК не может назначать себя/менять ГК.
  if (managerRole === "owner") return true;
  if (managerRole === "main_admin") {
    return targetRole !== "owner" && targetRole !== "main_admin";
  }
  if (managerRole === "category_head") {
    return targetRole === "checker";
  }
  return false;
}

/**
 * Check whether a profile has a given permission, optionally scoped by server.
 * This is the central server-side permission check. Components must not make
 * their own role comparisons; they call this (via server actions/route handlers).
 */
export function hasPermission(
  profile: Profile | null,
  permission: PermissionKey,
  ctx: PermissionContext = {}
): boolean {
  if (!profile) return false;

  const role = profile.role as Role;
  const base = ROLE_PERMISSIONS[role] ?? [];

  // view_all is restricted: only owner/main_admin
  if (permission === "applications.view_all") {
    return role === "owner" || role === "main_admin";
  }

  // ГК has everything
  if (role === "owner") return true;

  if (!base.includes(permission)) return false;

  // Server scope enforcement
  if (ctx.serverId) {
    const serverAccess = profile.server_access ?? [];
    // Unrestricted (owner/main_admin already handled; others need explicit access)
    if (serverAccess.length > 0 && !serverAccess.includes(ctx.serverId as ServerCode)) {
      return false;
    }
  }

  return true;
}

export function hasAnyPermission(
  profile: Profile | null,
  permissions: PermissionKey[],
  ctx: PermissionContext = {}
): boolean {
  if (!profile) return false;
  return permissions.some((p) => hasPermission(profile, p, ctx));
}

export function canAccessServer(
  profile: Profile | null,
  serverCode: ServerCode
): boolean {
  if (!profile) return false;
  if (profile.role === "owner") return true;
  const access = profile.server_access ?? [];
  return access.includes(serverCode);
}

export function isServerScopeLimited(profile: Profile | null): boolean {
  if (!profile) return true;
  if (profile.role === "owner") return false;
  const access = profile.server_access ?? [];
  return access.length > 0;
}
