import { createServerClient } from "@/lib/supabase/server";
import { requireAuth, requirePermission } from "@/lib/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowRight, Users, FileText, Activity, CheckCircle2, XCircle } from "lucide-react";

export default async function DashboardPage() {
  const profile = await requireAuth();
  await requirePermission("statistics.view");

  const supabase = createServerClient();

  const [apps, interviews, helpers, servers] = await Promise.all([
    supabase.from("applications").select("status, server_id"),
    supabase.from("interviews").select("status"),
    supabase.from("profiles").select("role"),
    supabase.from("servers").select("id, code, name"),
  ]);

  const applications = apps.data ?? [];
  const allInterviews = interviews.data ?? [];
  const allProfiles = helpers.data ?? [];

  const stats = {
    total: applications.length,
    new: applications.filter((a) => a.status === "submitted").length,
    under_review: applications.filter((a) => a.status === "under_review").length,
    approved: applications.filter((a) => a.status === "approved").length,
    rejected: applications.filter((a) => a.status === "rejected").length,
    interviews: allInterviews.length,
    pendingInterviews: allInterviews.filter((i) => i.status === "pending").length,
    helpers: allProfiles.filter((p) => p.role === "checker").length,
  };

  const byServer = (servers.data ?? []).map((s) => {
    const serverApps = applications.filter((a) => a.server_id === s.id);
    return {
      name: s.name,
      code: s.code,
      total: serverApps.length,
      new: serverApps.filter((a) => a.status === "submitted").length,
      approved: serverApps.filter((a) => a.status === "approved").length,
    };
  });

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold">Дашборд</h1>
        <p className="text-muted">Общая статистика по заявкам и команде</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Всего заявок" value={stats.total} icon={FileText} />
        <StatCard title="Новые" value={stats.new} icon={FileText} variant="primary" />
        <StatCard title="На рассмотрении" value={stats.under_review} icon={Activity} variant="warning" />
        <StatCard title="Одобрены" value={stats.approved} icon={CheckCircle2} variant="success" />
        <StatCard title="Отклонены" value={stats.rejected} icon={XCircle} variant="destructive" />
        <StatCard title="Собеседования" value={stats.interviews} icon={Activity} />
        <StatCard title="Ожидают собеседования" value={stats.pendingInterviews} icon={Activity} variant="warning" />
        <StatCard title="Ивент-Хелперы" value={stats.helpers} icon={Users} variant="success" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Статистика по серверам</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {byServer.map((s) => (
                <div key={s.code} className="flex justify-between items-center border-b border-border pb-3 last:border-0">
                  <div>
                    <div className="font-medium">{s.name}</div>
                    <div className="text-xs text-muted">{s.code}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold">{s.total}</div>
                    <div className="text-xs text-muted">новых {s.new} · одобрено {s.approved}</div>
                  </div>
                </div>
              ))}
              {byServer.length === 0 && <p className="text-muted text-sm">Нет данных по серверам</p>}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Быстрые действия</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <a href="/dashboard/applications" className="flex items-center gap-3 px-3 py-2.5 rounded-xl border border-border hover:bg-surface-hover transition-colors">
              <FileText className="h-4 w-4 text-muted" /> Посмотреть заявки
            </a>
            <a href="/dashboard/interviews" className="flex items-center gap-3 px-3 py-2.5 rounded-xl border border-border hover:bg-surface-hover transition-colors">
              <Activity className="h-4 w-4 text-muted" /> Интервью
            </a>
            <a href="/dashboard/staff" className="flex items-center gap-3 px-3 py-2.5 rounded-xl border border-border hover:bg-surface-hover transition-colors">
              <Users className="h-4 w-4 text-muted" /> Состав команды
            </a>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon: Icon, variant }: { title: string; value: number; icon: React.ElementType; variant?: string }) {
  const variantColors: Record<string, string> = {
    primary: "text-primary",
    success: "text-success",
    warning: "text-warning",
    destructive: "text-danger",
  };
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-muted">{title}</p>
          <p className="text-2xl font-bold">{value}</p>
        </div>
        <div className={`p-2 rounded-xl ${variant ? variantColors[variant ?? "primary"] ?? "text-primary" : "text-primary"}/10 ${variant ? variantColors[variant ?? "primary"] ?? "text-primary" : "text-primary"}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </Card>
  );
}
