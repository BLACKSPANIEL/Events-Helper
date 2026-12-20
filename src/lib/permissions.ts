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
  serverCode?: ServerCode;
  categoryName?: string;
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
  // ГК управляет всеми.
  if (managerRole === "owner") return true;
  // ЗГК не может назначать себя/менять ГК и не может менять свою роль.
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

  // Owner already returned above; only main_admin is left as unrestricted.
  const unrestrictedServerRole = role === "main_admin";

  // Server scope enforcement: empty access list means no server access.
  if (ctx.serverCode && !unrestrictedServerRole) {
    const serverAccess = profile.server_access ?? [];
    if (!serverAccess.includes(ctx.serverCode)) {
      return false;
    }
  }

  // Category scope only applies to category heads and uses category names.
  if (ctx.categoryName && role === "category_head") {
    const categoryAccess = profile.category_access ?? [];
    if (!categoryAccess.includes(ctx.categoryName as any)) {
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
  serverCode: ServerCode | string
): boolean {
  if (!profile) return false;
  if (profile.role === "owner" || profile.role === "main_admin") return true;
  const access = profile.server_access ?? [];
  return access.includes(serverCode as ServerCode);
}

export function isServerScopeLimited(profile: Profile | null): boolean {
  if (!profile) return true;
  return profile.role !== "owner" && profile.role !== "main_admin";
}
