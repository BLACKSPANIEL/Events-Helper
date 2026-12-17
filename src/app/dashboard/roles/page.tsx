"use client";

import { useState, useEffect } from "react";
import { assignRole, removeRole, getStaffList } from "@/services/staff";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Shield, Plus, User, X, RefreshCw } from "lucide-react";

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

const ROLES = [
  { value: "main_admin", label: "ЗГК" },
  { value: "category_head", label: "Ивент-Админ" },
  { value: "checker", label: "Ивент-Хелпер" },
  { value: "observer", label: "Снять роль (Кандидат)" },
];

export default function RolesPage() {
  const [staff, setStaff] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [targetId, setTargetId] = useState("");
  const [newRole, setNewRole] = useState("checker");
  const [serverAccess, setServerAccess] = useState("");

  useEffect(() => {
    load();
  }, []);

  async function load() {
    setLoading(true);
    try {
      const res: any = await getStaffList();
      setStaff(res);
    } finally {
      setLoading(false);
    }
  }

  async function handleAssign() {
    setLoading(true);
    const fd = new FormData();
    fd.append("profileId", targetId);
    fd.append("role", newRole);
    fd.append("serverAccess", serverAccess);
    const res: any = await assignRole(fd);
    setLoading(false);
    if (res.error) {
      alert(res.error);
      return;
    }
    alert("Роль обновлена");
    load();
  }

  async function handleRemove(id: string) {
    if (!confirm("Снять роль с сотрудника?")) return;
    const fd = new FormData();
    fd.append("profileId", id);
    const res: any = await removeRole(fd);
    if (res.error) alert(res.error);
    else load();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Управление ролями</h1>
          <p className="text-muted">Назначение и изменение ролей сотрудников.</p>
        </div>
        <Button onClick={() => load()}>
          <RefreshCw className="mr-2 h-4 w-4" /> Обновить
        </Button>
      </div>

      <Card className="max-w-lg">
        <CardHeader>
          <CardTitle>Назначить роль</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium text-muted">Сотрудник</label>
            <Input
              placeholder="ID профиля (UUID)"
              value={targetId}
              onChange={(e) => setTargetId(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium text-muted">Роль</label>
            <select
              value={newRole}
              onChange={(e) => setNewRole(e.target.value)}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus-visible:ring-2 focus-visible:ring-primary"
            >
              {ROLES.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium text-muted">Доступ к серверам (коды через запятую)</label>
            <Input placeholder="nevsky,baltyisky" value={serverAccess} onChange={(e) => setServerAccess(e.target.value)} />
          </div>
          <Button onClick={handleAssign} disabled={loading} className="w-full">
            {loading ? "Назначение..." : <><Plus className="mr-2 h-4 w-4" />Назначить</>}
          </Button>
        </CardContent>
      </Card>

      <div className="overflow-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Имя / Ник</TableHead>
              <TableHead>Роль</TableHead>
              <TableHead>Доступ к серверам</TableHead>
              <TableHead>Действие</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {staff.length > 0 ? (
              staff.map((p: any) => (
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
                  <TableCell className="text-sm">
                    {p.role !== "observer" ? (
                      <Button size="sm" variant="destructive" onClick={() => handleRemove(p.id)}>
                        <X className="h-4 w-4" /> Снять
                      </Button>
                    ) : (
                      <span className="text-xs text-muted">—</span>
                    )}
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
    </div>
  );
}
