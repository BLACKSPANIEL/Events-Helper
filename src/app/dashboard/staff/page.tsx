import { createServerClient } from "@/lib/supabase/server";
import { requireAuth, requirePermission } from "@/lib/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Users, UserCircle, Shield } from "lucide-react";

const ROLE_LABEL: Record<string, string> = {
  owner: "ГК",
  main_admin: "ЗГК",
  category_head: "Ивент-Админ",
  checker: "Ивент-Хелпер",
  observer: "Кандидат",
};
type BadgeVariant = "default" | "destructive" | "secondary" | "success" | "warning" | "primary";
const ROLE_VARIANT: Record<string, BadgeVariant> = {
  owner: "primary",
  main_admin: "warning",
  category_head: "primary",
  checker: "success",
  observer: "secondary",
};

export default async function StaffPage() {
  const profile = await requireAuth();
  await requirePermission("staff.view");

  const supabase = createServerClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, full_name, discord_tag, role, server_access, created_at")
    .order("role", { ascending: true });

  const profiles = data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Состав команды</h1>
          <p className="text-muted">Список сотрудников и их роли.</p>
        </div>
      </div>

      <div className="p-3 rounded-xl border border-border bg-surface mb-4">
        <div className="text-xs text-muted">Сотрудников в команде</div>
        <div className="text-xl font-bold">{profiles.filter((p) => p.role !== "observer").length}</div>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Игровой ник / Имя</TableHead>
            <TableHead>Роль</TableHead>
            <TableHead>Серверы</TableHead>
            <TableHead>Вступление</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {profiles.length > 0 ? (
            profiles.map((p: any) => (
              <TableRow key={p.id}>
                <TableCell className="text-sm font-medium">
                  {p.full_name ?? "—"}
                  {p.discord_tag && <div className="text-xs text-muted">@{p.discord_tag}</div>}
                </TableCell>
                <TableCell className="text-sm">
                  <Badge variant={ROLE_VARIANT[p.role] ?? "secondary"}>
                    {ROLE_LABEL[p.role] ?? p.role}
                  </Badge>
                </TableCell>
                <TableCell className="text-sm text-muted">
                  {(p.server_access ?? []).join(", ") || "—"}
                </TableCell>
                <TableCell className="text-sm text-muted">
                  {new Date(p.created_at).toLocaleDateString("ru-RU")}
                </TableCell>
              </TableRow>
            ))
          ) : (
            <TableRow>
              <TableCell colSpan={4} className="text-muted text-center py-8">
                Сотрудники не найдены
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}
