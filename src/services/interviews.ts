"use server";

import { createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAuth, requirePermission } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { createNotification } from "@/services/notifications";
import { auditAction } from "@/services/audit";
import { z } from "zod";
import type { ApplicationStatus, InterviewStatus, Profile } from "@/types/database";

const CreateInterviewSchema = z.object({
  applicationId: z.string().uuid(),
  assignedTo: z.string().uuid().optional(),
  scheduledAt: z.string().datetime(),
  durationMinutes: z.string().refine((v) => {
    const n = Number(v);
    return Number.isInteger(n) && n > 0 && n <= 480;
  }, "Неверная длительность"),
});

const UpdateInterviewSchema = z.object({
  interviewId: z.string().uuid(),
  scheduledAt: z.string().datetime().optional(),
  durationMinutes: z.string().optional(),
  status: z.enum(["pending", "completed", "cancelled"]).optional(),
  outcomeText: z.string().max(5000).optional(),
  interviewNotes: z.string().max(10000).optional(),
});

const CancelInterviewSchema = z.object({
  interviewId: z.string().uuid(),
});

export async function createInterview(formData: FormData) {
  const actor = await requireAuth();
  await requirePermission("interviews.create");

  const parsed = CreateInterviewSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    return { error: "Ошибка валидации", issues: parsed.error.flatten().fieldErrors };
  }
  const { applicationId, assignedTo, scheduledAt, durationMinutes } = parsed.data;

  // Server client + RLS restricts the application to the actor's staff scope.
  const supabase = createServerClient();
  const { data: app } = await supabase
    .from("applications")
    .select(
      "id, status, applicant_profile_id, server_id, applicant_nickname, servers(code), application_categories(name)"
    )
    .eq("id", applicationId)
    .single();

  if (!app) return { error: "Заявка не найдена или нет доступа" };

  const allowed: ApplicationStatus[] = ["submitted", "under_review", "interview_invited"];
  if (!allowed.includes(app.status as ApplicationStatus)) {
    return {
      error:
        "Интервью можно назначить только на заявку в статусе отправлена/рассматривается/приглашён",
    };
  }

  const admin = createAdminClient();
  const assigned = assignedTo ?? actor.id;

  const appServer = app.servers as unknown as { code?: string } | null;
  const appCategory = app.application_categories as unknown as { name?: string } | null;
  const scope = {
    serverCode: appServer?.code as any,
    categoryName: appCategory?.name,
  };

  if (assignedTo) {
    const { data: assignee } = await admin
      .from("profiles")
      .select("id, role, server_access, category_access")
      .eq("id", assignedTo)
      .single();
    if (
      !assignee ||
      !hasPermission(assignee as unknown as Profile, "interviews.view", scope)
    ) {
      return { error: "Назначенный сотрудник не найден или не имеет доступа к этой заявке" };
    }
  }

  const { data, error } = await admin
    .from("interviews")
    .insert({
      application_id: applicationId,
      assigned_to: assigned,
      scheduled_at: scheduledAt,
      duration_minutes: Number(durationMinutes),
      status: "pending" as InterviewStatus,
      created_by: actor.id,
    })
    .select()
    .single();

  if (error || !data) {
    return { error: error?.message ?? "Не удалось создать собеседование" };
  }

  if (app.status !== "interview_invited") {
    const now = new Date().toISOString();
    await admin
      .from("applications")
      .update({ status: "interview_invited" as ApplicationStatus, updated_at: now })
      .eq("id", applicationId);

    await admin.from("application_history").insert({
      application_id: applicationId,
      old_status: app.status,
      new_status: "interview_invited",
      changed_by: actor.id,
      change_reason: "Интервью назначено",
      change_context: "interview_scheduled",
    });
  }

  if (app.applicant_profile_id) {
    try {
      await createNotification({
        userProfileId: app.applicant_profile_id,
        type: "interview_scheduled",
        title: "Вас пригласили на собеседование",
        message: `Назначено собеседование по вашей заявке на ${new Date(scheduledAt).toLocaleString("ru-RU")}.`,
        entityType: "interview",
        entityId: data.id,
        deliveryMethod: "web",
      });
    } catch (notifyError) {
      console.error("Failed to notify applicant about interview", notifyError);
    }
  }

  await auditAction({
    action: "interview_scheduled",
    entityType: "interview",
    entityId: data.id,
    details: { application_id: applicationId, assigned_to: assigned, scheduled_at: scheduledAt },
  });

  return { success: true, interview: data };
}

export async function updateInterview(formData: FormData) {
  await requireAuth();
  await requirePermission("interviews.edit");

  const parsed = UpdateInterviewSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    return { error: "Ошибка валидации" };
  }
  const { interviewId, scheduledAt, durationMinutes, status, outcomeText, interviewNotes } =
    parsed.data;

  const updateData: Record<string, any> = { updated_at: new Date().toISOString() };

  if (scheduledAt !== undefined) updateData.scheduled_at = scheduledAt;
  if (durationMinutes !== undefined) {
    const n = Number(durationMinutes);
    if (!Number.isInteger(n) || n <= 0 || n > 480) {
      return { error: "Неверная длительность" };
    }
    updateData.duration_minutes = n;
  }
  if (status !== undefined) updateData.status = status;
  if (outcomeText !== undefined) updateData.outcome_text = outcomeText;
  if (interviewNotes !== undefined) updateData.interview_notes = interviewNotes;

  // RLS on interviews verifies the actor's scope for the interview's application.
  const supabase = createServerClient();
  const { data: existing } = await supabase
    .from("interviews")
    .select("id")
    .eq("id", interviewId)
    .single();

  if (!existing) return { error: "Интервью не найдено или нет доступа" };

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("interviews")
    .update(updateData)
    .eq("id", interviewId)
    .select()
    .single();

  if (error || !data) return { error: error?.message ?? "Не удалось обновить интервью" };

  await auditAction({
    action: "interview_updated",
    entityType: "interview",
    entityId: interviewId,
    details: { fields: Object.keys(updateData).filter((k) => k !== "updated_at") },
  });

  return { success: true, interview: data };
}

export async function cancelInterview(formData: FormData) {
  await requireAuth();
  await requirePermission("interviews.cancel");

  const parsed = CancelInterviewSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { error: "Ошибка валидации" };
  const { interviewId } = parsed.data;

  // RLS verifies scope before the administrative update.
  const supabase = createServerClient();
  const { data: existing } = await supabase
    .from("interviews")
    .select("id, application_id")
    .eq("id", interviewId)
    .single();

  if (!existing) return { error: "Интервью не найдено или нет доступа" };

  const admin = createAdminClient();
  const { data: updated, error } = await admin
    .from("interviews")
    .update({ status: "cancelled" as InterviewStatus, updated_at: new Date().toISOString() })
    .eq("id", interviewId)
    .select("id, application_id")
    .single();

  if (error || !updated) return { error: error?.message ?? "Не удалось отменить интервью" };

  const { data: app } = await admin
    .from("applications")
    .select("applicant_profile_id")
    .eq("id", existing.application_id)
    .single();

  if (app?.applicant_profile_id) {
    try {
      await createNotification({
        userProfileId: app.applicant_profile_id,
        type: "interview_cancelled",
        title: "Собеседование отменено",
        message: "Собеседование по вашей заявке было отменено.",
        entityType: "interview",
        entityId: interviewId,
        deliveryMethod: "web",
      });
    } catch (notifyError) {
      console.error("Failed to notify applicant about cancellation", notifyError);
    }
  }

  await auditAction({
    action: "interview_cancelled",
    entityType: "interview",
    entityId: interviewId,
  });

  return { success: true };
}

export async function getInterviewsForApplication(applicationId: string) {
  await requireAuth();
  await requirePermission("interviews.view");

  const supabase = createServerClient();
  const { data, error } = await supabase
    .from("interviews")
    .select(
      "*, assigned_profile:profiles!interviews_assigned_to_fkey(full_name, role, discord_tag)"
    )
    .eq("application_id", applicationId)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data;
}

export async function getMyInterviews() {
  const profile = await requireAuth();
  const admin = createAdminClient();

  // Candidate: only schedule-safe fields for their own applications.
  // Internal notes/outcomes are never selected.
  const { data: apps, error: appsError } = await admin
    .from("applications")
    .select("id")
    .eq("applicant_profile_id", profile.id);

  if (appsError) throw appsError;

  const appIds = (apps ?? []).map((a) => a.id);
  if (appIds.length === 0) return [];

  const { data, error } = await admin
    .from("interviews")
    .select(
      `id, scheduled_at, duration_minutes, status, created_at, updated_at,
       applications(applicant_nickname, public_number, status)`
    )
    .in("application_id", appIds)
    .order("scheduled_at", { ascending: true });

  if (error) throw error;
  return data;
}
