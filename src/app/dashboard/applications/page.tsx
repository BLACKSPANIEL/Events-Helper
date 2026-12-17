"use client";

import { useState, useEffect, useCallback } from "react";
import { listApplications, changeApplicationStatus, addApplicationComment, assignApplication } from "@/services/applications";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Search, Clock, User, CircleHelp, ArrowRight } from "lucide-react";
import { Select, SelectTrigger, SelectOption } from "@/components/ui/select";
import Link from "next/link";
import type { ApplicationStatus } from "@/types/database";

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
type BadgeVariant = "default" | "destructive" | "secondary" | "success" | "warning" | "primary";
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

export default function StaffApplicationsPage() {
  const [data, setData] = useState<{ items: any[]; total: number }>({ items: [], total: 0 });
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({ serverId: "", status: "", search: "", page: 1 });
  const [pageSize, setPageSize] = useState(20);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res: any = await listApplications({
        serverId: filters.serverId || undefined,
        status: (filters.status || undefined) as ApplicationStatus | undefined,
        search: filters.search || undefined,
        page: filters.page,
        pageSize,
      });
      setData(res);
    } finally {
      setLoading(false);
    }
  }, [filters, pageSize]);

  useEffect(() => { load(); }, [load]);

  const handleStatus = async (id: string, status: string) => {
    const fd = new FormData();
    fd.append("applicationId", id);
    fd.append("status", status);
    const res: any = await changeApplicationStatus(fd);
    if (res.error) alert(res.error);
    else load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Заявки</h1>
          <p className="text-muted">Список заявок с возможностью фильтрации и изменения статуса.</p>
        </div>
        <div className="flex gap-3">
          <Input placeholder="Поиск по нику..." value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value, page: 1 })} />
          <Button onClick={() => load()} size="sm">
            <Search className="mr-2 h-4 w-4" /> Найти
          </Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4 mb-4">
        <div className="p-3 rounded-xl border border-border bg-surface">
          <div className="text-xs text-muted">Всего</div>
          <div className="text-xl font-bold">{data.total}</div>
        </div>
        <div className="p-3 rounded-xl border border-border bg-surface">
          <div className="text-xs text-muted">Новые</div>
          <div className="text-xl font-bold">{data.items.filter((i) => i.status === "submitted").length}</div>
        </div>
        <div className="p-3 rounded-xl border border-border bg-surface">
          <div className="text-xs text-muted">На рассмотрении</div>
          <div className="text-xl font-bold">{data.items.filter((i) => i.status === "under_review").length}</div>
        </div>
        <div className="p-3 rounded-xl border border-border bg-surface">
          <div className="text-xs text-muted">Одобрены</div>
          <div className="text-xl font-bold">{data.items.filter((i) => i.status === "approved").length}</div>
        </div>
      </div>

      <div className="overflow-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>ID</TableHead>
              <TableHead>Ник</TableHead>
              <TableHead>Сервер</TableHead>
              <TableHead>Дата</TableHead>
              <TableHead>Статус</TableHead>
              <TableHead>Ответственный</TableHead>
              <TableHead>Действия</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.items.map((app: any) => (
              <TableRow key={app.id}>
                <TableCell className="text-muted text-sm">#{app.id.slice(-6).toUpperCase()}</TableCell>
                <TableCell className="text-sm font-medium">
                  {app.applicant_nickname}
                  <div className="text-xs text-muted">{app.applicant_static_id ?? "—"}</div>
                </TableCell>
                <TableCell className="text-sm">{app.servers?.name ?? "—"}</TableCell>
                <TableCell className="text-sm text-muted">
                  {new Date(app.created_at).toLocaleDateString("ru-RU")}
                </TableCell>
                <TableCell className="text-sm">
                  <Badge variant={STATUS_VARIANT[app.status] ?? "secondary"}>
                    {STATUS_LABEL[app.status] ?? app.status}
                  </Badge>
                </TableCell>
                <TableCell className="text-sm text-muted">—</TableCell>
                <TableCell className="text-sm">
                  <div className="flex gap-2">
                    <Button size="sm" asChild variant="outline">
                      <Link href={`/application/${app.id}`}>Посмотреть</Link>
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {data.items.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="text-muted text-center py-8">
                  Заявок не найдено
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex items-center justify-between">
        <div className="text-xs text-muted">
          Страница {filters.page} · по {pageSize} на страницу
        </div>
        <div className="flex gap-2">
          <Button size="sm" disabled={filters.page === 1 || loading} onClick={() => setFilters({ ...filters, page: filters.page - 1 })}>
            Назад
          </Button>
          <Button size="sm" disabled={(filters.page - 1) * pageSize >= data.total || loading} onClick={() => setFilters({ ...filters, page: filters.page + 1 })}>
            Вперёд <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
