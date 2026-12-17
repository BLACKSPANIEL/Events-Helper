import { createServerClient } from "@/lib/supabase/server";
import { requireAuth, requirePermission } from "@/lib/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Activity, Clock, User, FileText } from "lucide-react";

const STATUS_LABEL: Record<string, string> = {
  pending: "Ожидает",
  completed: "Проведено",
  cancelled: "Отменено",
};
type BadgeVariant = "default" | "destructive" | "secondary" | "success" | "warning" | "primary";
const STATUS_VARIANT: Record<string, BadgeVariant> = {
  pending: "warning",
  completed: "success",
  cancelled: "secondary",
};

export default async function InterviewsPage() {
  const profile = await requireAuth();
  await requirePermission("interviews.view");

  const supabase = createServerClient();
  const { data } = await supabase
    .from("interviews")
    .select("*, applications(applicant_nickname), profiles(full_name)")
    .order("created_at", { ascending: false });

  const interviews = data ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Интервью</h1>
        <p className="text-muted">Управление собеседованиями кандидатов.</p>
      </div>

      <div className="p-3 rounded-xl border border-border bg-surface mb-4">
        <div className="text-xs text-muted">Всего собеседований</div>
        <div className="text-xl font-bold">{interviews.length}</div>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Заявка / Кандидат</TableHead>
            <TableHead>Сотрудник</TableHead>
            <TableHead>Дата</TableHead>
            <TableHead>Статус</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {interviews.length > 0 ? (
            interviews.map((i: any) => (
              <TableRow key={i.id}>
                <TableCell className="text-sm">
                  {i.applications?.applicant_nickname ?? "—"}
                </TableCell>
                <TableCell className="text-sm text-muted">
                  {i.profiles?.full_name ?? "—"}
                </TableCell>
                <TableCell className="text-sm text-muted">
                  {i.scheduled_at ? new Date(i.scheduled_at).toLocaleString("ru-RU") : "—"}
                </TableCell>
                <TableCell className="text-sm">
                  <Badge variant={STATUS_VARIANT[i.status] ?? "secondary"}>
                    {STATUS_LABEL[i.status] ?? i.status}
                  </Badge>
                </TableCell>
              </TableRow>
            ))
          ) : (
            <TableRow>
              <TableCell colSpan={4} className="text-muted text-center py-8">
                Собеседований не найдено
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}
