import { createServerClient } from "@/lib/supabase/server";
import { requireAuth, requirePermission } from "@/lib/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Activity, FileText, Shield, User } from "lucide-react";

const ACTION_ICON: Record<string, React.ElementType> = {
  application_created: FileTextIcon,
  application_submitted: FileTextIcon,
  application_status_changed: Activity,
  application_comment: Shield,
  user_role_changed: User,
  interview_scheduled: Activity,
  setting_toggled: Shield,
};
function FileTextIcon() { return <FileText />; }

export default async function AuditPage() {
  const profile = await requireAuth();
  await requirePermission("audit.view");

  const supabase = createServerClient();
  const { data } = await supabase
    .from("audit_logs")
    .select("*, profiles(full_name, role)")
    .order("created_at", { ascending: false })
    .limit(100);

  const logs = data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Журнал аудита</h1>
          <p className="text-muted">История административных действий. Записи不可変更емы.</p>
        </div>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Дата</TableHead>
            <TableHead>Действие</TableHead>
            <TableHead>Объект</TableHead>
            <TableHead>Кем выполнено</TableHead>
            <TableHead>Детали</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {logs.length > 0 ? (
            logs.map((l: any) => (
              <TableRow key={l.id}>
                <TableCell className="text-sm text-muted">
                  {new Date(l.created_at).toLocaleString("ru-RU")}
                </TableCell>
                <TableCell className="text-sm">{l.action}</TableCell>
                <TableCell className="text-sm text-muted">
                  {l.entity_type} {l.entity_id ?? ""}
                </TableCell>
                <TableCell className="text-sm text-muted">
                  {l.profiles?.full_name ?? l.performed_by}
                </TableCell>
                <TableCell className="text-xs text-muted">
                  {JSON.stringify(l.details ?? {}).slice(0, 120)}
                </TableCell>
              </TableRow>
            ))
          ) : (
            <TableRow>
              <TableCell colSpan={5} className="text-muted text-center py-8">
                Записей аудита нет
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}
