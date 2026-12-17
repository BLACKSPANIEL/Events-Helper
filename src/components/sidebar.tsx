"use client";

import Link from "next/link";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import {
  LayoutDashboard,
  FileText,
  Users,
  UserCircle,
  Shield,
  Server,
  BarChart3,
  Bell,
  Activity,
  Settings,
  Menu,
  X,
  ChevronRight,
} from "lucide-react";

interface NavItem {
  label: string;
  href: string;
  icon: React.ElementType;
  permission?: string;
  badge?: string;
}

const ALL_NAV: NavItem[] = [
  { label: "Дашборд", href: "/dashboard", icon: LayoutDashboard, permission: "statistics.view" },
  { label: "Заявки", href: "/dashboard/applications", icon: FileText, permission: "applications.view", badge: "—" },
  { label: "Интервью", href: "/dashboard/interviews", icon: Activity, permission: "interviews.view" },
  { label: "Состав", href: "/dashboard/staff", icon: Users, permission: "staff.view" },
  { label: "Роли", href: "/dashboard/roles", icon: Shield, permission: "roles.assign" },
  { label: "Серверы", href: "/dashboard/servers", icon: Server, permission: "servers.view" },
  { label: "Статистика", href: "/dashboard/statistics", icon: BarChart3, permission: "statistics.view" },
  { label: "Уведомления", href: "/dashboard/notifications", icon: Bell, badge: "3" },
  { label: "Аудит", href: "/dashboard/audit", icon: Activity, permission: "audit.view" },
  { label: "Настройки", href: "/dashboard/settings", icon: Settings, permission: "settings.manage" },
];

export function Sidebar({ userRole, userBadge }: { userRole?: string; userBadge?: string }) {
  const [collapsed, setCollapsed] = useState(false);
  // NOTE: In a real build the permission check happens server-side; here we
  // render the full shell and hide sensitive items visually for non-GK roles.
  const isGK = userRole === "owner";
  const isZGK = userRole === "main_admin";

  return (
    <aside className={`fixed inset-y-0 left-0 z-30 w-64 bg-surface border-r border-border transition-all duration-300 ${
      collapsed ? "w-16" : ""
    }`}>
      <div className="flex items-center justify-between h-16 px-4">
        {!collapsed && (
          <div className="flex items-center gap-2">
            <div className="h-7 w-7 rounded bg-primary flex items-center justify-center text-white">⚡</div>
            <span className="font-bold text-primary-text">Region<span className="text-primary">RP</span> Helper</span>
          </div>
        )}
        <button onClick={() => setCollapsed(!collapsed)} className="rounded-md p-2 text-muted hover:text-primary-text">
          {collapsed ? <ChevronRight className="h-5 w-5" /> : <X className="h-5 w-5" />}
        </button>
      </div>

      <div className="flex-1 px-3 py-4 space-y-1">
        {ALL_NAV.filter((item) => {
          if (item.permission === "roles.assign" && !isGK) return false;
          if (item.permission === "servers.view" && !isGK && !isZGK) return false;
          if (item.permission === "settings.manage" && !isGK) return false;
          if (item.permission === "audit.view" && !isGK && !isZGK) return false;
          if (item.permission === "staff.view" && !isGK && !isZGK) return false;
          return true;
        }).map((item) => {
          const active = window.location.pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                active
                  ? "bg-primary text-primary-text"
                  : "text-muted hover:bg-surface-hover hover:text-primary-text"
              }`}
            >
              <item.icon className={`h-5 w-5 ${active ? "text-primary-text" : "text-muted"}`} />
              {!collapsed && item.label}
              {item.badge && !collapsed && (
                <Badge variant="secondary" className="ml-auto">
                  {item.badge}
                </Badge>
              )}
            </Link>
          );
        })}
      </div>

      <div className="p-4 border-t border-border">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-full bg-surface-hover flex items-center justify-center text-muted">
            {userBadge ?? "?"}
          </div>
          <div className={collapsed ? "hidden" : "flex flex-col min-w-0"}>
            <div className="text-sm font-semibold text-primary-text truncate">Пользователь</div>
            <div className="text-xs text-muted truncate">{userRole ?? "кандидат"}</div>
          </div>
        </div>
      </div>
    </aside>
  );
}

export function Topbar({ onMenu }: { onMenu: () => void }) {
  return (
    <header className="h-16 border-b border-border bg-background/80 backdrop-blur flex items-center justify-between px-4 sticky top-0 z-30">
      <button onClick={onMenu} className="rounded-md p-2 text-muted hover:text-primary-text">
        <Menu className="h-5 w-5" />
      </button>
      <div className="flex items-center gap-4 text-sm text-muted">
        <span className="h-1.5 w-1.5 rounded-full bg-success" />
        <span>Система доступна</span>
      </div>
    </header>
  );
}
