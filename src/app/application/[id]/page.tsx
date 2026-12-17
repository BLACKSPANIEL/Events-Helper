import { createServerClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { notFound, redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import Link from "next/link";

type BadgeVariant = "default" | "destructive" | "secondary" | "success" | "warning" | "primary";

const STATUS_LABEL: Record<string, string> = {
  draft: "Черновик",
  submitted: "Отправлена",
  under_review: "На рассмотрении",
  needs_info: "Требуется информация",
  interview_invited: "Приглашён на собеседование",
  approved: "Одобрена",
  rejected: "Отклонена",
  withdrawn: "Отозвана",
};

const STATUS_VARIANT: Record<string, BadgeVariant> = {
  draft: "secondary",
  submitted: "primary",
  under_review: "warning",
  needs_info: "warning",
  interview_invited: "primary",
  approved: "success",
  rejected: "destructive",
  withdrawn: "secondary",
};

export default async function ApplicationPage({
  params,
}: {
  params: { id: string };
}) {
  const profile = await getCurrentProfile();
  const supabase = createServerClient();

  const { data: app, error } = await supabase
    .from("applications")
    .select(
      `*,
      servers(code, name),
      application_categories(name),
      application_history(*, profiles(full_name, role)),
      application_answers(*)
      `
    )
    .eq("id", params.id)
    .single();

  if (error || !app) notFound();

  // Access check
  const isOwner = app.applicant_profile_id === profile?.id;
  const staffRoles = ["owner", "main_admin", "category_head", "checker"];
  const isStaff = profile && staffRoles.includes(profile.role);

  if (!isOwner && !isStaff) {
    return redirect("/login");
  }
  if (!isOwner && !isStaff) {
    notFound();
  }
  if (isStaff) {
    const ok = hasPermission(profile, "applications.view");
    if (!ok) notFound();
  }

  const history = (app.application_history ?? [])
    .sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  const answers = (app.application_answers ?? []).sort((a: any, b: any) => a.step_number - b.step_number);

  return (
    <main className="min-h-screen bg-background text-primary-text py-10 px-4">
      <div className="max-w-4xl mx-auto">
        <nav className="mb-8 flex items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/dashboard">← Кабинет</Link>
          </Button>
        </nav>

        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-4">
            <div>
              <CardTitle>Заявка №{app.id.slice(-6).toUpperCase()}</CardTitle>
              <p className="text-muted text-sm">
                {app.applicant_nickname} · {app.servers.name} · {new Date(app.created_at).toLocaleDateString("ru-RU")}
              </p>
            </div>
            <Badge variant={STATUS_VARIANT[app.status] ?? "secondary"}>
              {STATUS_LABEL[app.status] ?? app.status}
            </Badge>
          </CardHeader>

          <CardContent className="mt-6 grid gap-6 md:grid-cols-2">
            <div className="space-y-3">
              <h3 className="font-semibold text-muted text-xs uppercase tracking-wider">Информация о заявке</h3>
              <div className="space-y-2">
                <div className="flex justify-between text-sm border-b border-border pb-2">
                  <span className="text-muted">Статус</span>
                  <span className="font-medium">{STATUS_LABEL[app.status] ?? app.status}</span>
                </div>
                <div className="flex justify-between text-sm border-b border-border pb-2">
                  <span className="text-muted">Сервер</span>
                  <span className="font-medium">{app.servers.name}</span>
                </div>
                <div className="flex justify-between text-sm border-b border-border pb-2">
                  <span className="text-muted">Игровой ник</span>
                  <span className="font-medium">{app.applicant_nickname}</span>
                </div>
                <div className="flex justify-between text-sm border-b border-border pb-2">
                  <span className="text-muted">Статик-ID</span>
                  <span className="font-medium">{app.applicant_static_id ?? "—"}</span>
                </div>
                <div className="flex justify-between text-sm border-b border-border pb-2">
                  <span className="text-muted">Discord</span>
                  <span className="font-medium">{app.applicant_discord ?? "—"}</span>
                </div>
                <div className="flex justify-between text-sm border-b border-border pb-2">
                  <span className="text-muted">Подана</span>
                  <span className="font-medium">{app.submitted_at ? new Date(app.submitted_at).toLocaleString("ru-RU") : "—"}</span>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="font-semibold text-muted text-xs uppercase tracking-wider">Ответы на анкету</h3>
              <div className="space-y-3">
                {answers.length > 0 ? (
                  answers.map((a: any) => (
                    <div key={a.field_name} className="rounded border border-border bg-surface p-3">
                      <div className="text-xs font-medium text-muted uppercase tracking-wider">{a.field_name}</div>
                      <div className="text-sm text-primary-text mt-1 whitespace-pre-wrap line-clamp-3">{a.answer_text ?? "—"}</div>
                    </div>
                  ))
                ) : (
                  <p className="text-muted text-sm">Ответы не найдены.</p>
                )}
              </div>
            </div>
          </CardContent>

          {history.length > 0 && (
            <Card className="mt-6">
              <CardHeader>
                <CardTitle>История изменений статуса</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Дата</TableHead>
                      <TableHead>Статус</TableHead>
                      <TableHead>Кем изменено</TableHead>
                      <TableHead>Причина</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {history.map((h: any) => (
                      <TableRow key={h.id}>
                        <TableCell className="text-sm">{new Date(h.created_at).toLocaleString("ru-RU")}</TableCell>
                        <TableCell className="text-sm font-medium">
                          {STATUS_LABEL[h.new_status ?? h.status] ?? h.new_status}
                        </TableCell>
                        <TableCell className="text-sm text-muted">
                          {h.profiles?.full_name || h.profiles?.role || "Система"}
                        </TableCell>
                        <TableCell className="text-sm text-muted">{h.change_reason ?? "—"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </Card>
      </div>
    </main>
  );
}
