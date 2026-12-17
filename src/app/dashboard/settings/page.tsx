import { createServerClient } from "@/lib/supabase/server";
import { requireAuth, requirePermission } from "@/lib/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Server, ToggleRight, ToggleLeft } from "lucide-react";

export default async function SettingsPage() {
  const profile = await requireAuth();
  await requirePermission("settings.manage");

  const supabase = createServerClient();
  const { data } = await supabase
    .from("application_settings")
    .select("*, servers(code, name), application_categories(name)")
    .order("created_at", { ascending: true });

  const settings = data ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Настройки приёма заявок</h1>
        <p className="text-muted">Управление статусом набора для каждого сервера.</p>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Сервер</TableHead>
            <TableHead>Категория</TableHead>
            <TableHead>Статус набора</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {settings.length > 0 ? (
            settings.map((s: any) => (
              <TableRow key={s.id}>
                <TableCell className="text-sm font-medium">{s.servers.name}</TableCell>
                <TableCell className="text-sm text-muted">{s.application_categories.name}</TableCell>
                <TableCell className="text-sm">
                  <Badge variant={s.is_open ? "success" : "destructive"}>
                    {s.is_open ? "Открыт" : "Закрыт"}
                  </Badge>
                </TableCell>
              </TableRow>
            ))
          ) : (
            <TableRow>
              <TableCell colSpan={3} className="text-muted text-center py-8">
                Настройки не найдены
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}
