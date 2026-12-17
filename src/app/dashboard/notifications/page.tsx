import { createServerClient } from "@/lib/supabase/server";
import { requireAuth } from "@/lib/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Bell, Clock } from "lucide-react";

export default async function NotificationsPage() {
  const profile = await requireAuth();

  const supabase = createServerClient();
  const { data } = await supabase
    .from("notifications")
    .select("*")
    .eq("user_profile_id", profile.id)
    .order("created_at", { ascending: false })
    .limit(50);

  const notifications = data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Уведомления</h1>
          <p className="text-muted">История уведомлений о ваших заявках и событиях.</p>
        </div>
      </div>

      <div className="p-3 rounded-xl border border-border bg-surface mb-4">
        <div className="text-xs text-muted">Непрочитанных</div>
        <div className="text-xl font-bold">{notifications.filter((n) => !n.is_read).length}</div>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Дата</TableHead>
            <TableHead>Тип</TableHead>
            <TableHead>Сообщение</TableHead>
            <TableHead>Прочитано</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {notifications.length > 0 ? (
            notifications.map((n: any) => (
              <TableRow key={n.id}>
                <TableCell className="text-sm text-muted">{new Date(n.created_at).toLocaleString("ru-RU")}</TableCell>
                <TableCell className="text-sm">{n.type}</TableCell>
                <TableCell className="text-sm">{n.title} — {n.message}</TableCell>
                <TableCell className="text-sm text-muted">{n.is_read ? "Да" : "Нет"}</TableCell>
              </TableRow>
            ))
          ) : (
            <TableRow>
              <TableCell colSpan={4} className="text-muted text-center py-8">
                Уведомлений нет
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}
