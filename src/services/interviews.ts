"use server";

import { createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAuth, requirePermission } from "@/lib/auth";
import { hasPermission, canAccessServer } from "@/lib/permissions";
import { createNotification } from "@/services/notifications";
import { auditAction } from "@/services/audit";
import { z } from "zod";
import type { InterviewStatus } from "@/types/database";

const CreateInterviewSchema = z.object({
  applicationId: z.string().uuid(),
  assignedTo: z.string().uuid().optional(),
  scheduledAt: z.string().datetime(),
  durationMinutes: z.string().refine((v) => {
    const n = Number(v);
    return !isNaN(n) && n > 0 && n <= 480;
  }, "Неверная длительность"),
});

const UpdateInterviewSchema = z.object({
  interviewId: z.string().uuid(),
  scheduledAt: z.string().datetime().optional(),
  durationMinutes: z.string().optional(),
  status: z.enum(["pending", "completed", "cancelled"]).optional(),
  outcomeText: z.string().optional(),
  interviewNotes: z.string().optional(),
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

  const supabase = createServerClient();
  const { data: app } = await supabase
    .from("applications")
    .select("id, status, applicant_profile_id, server_id, applicant_nickname")
    .eq("id", applicationId)
    .single();

  if (!app) return { error: "Заявка не найдена" };

  // Only submitted/under_review/interview_invited can get interview
  const allowed = ["submitted", "under_review", "interview_invited"];
  if (!allowed.includes(app.status)) {
    return { error: "Интервью можно назначить только на заявку в статусе отправлена/рассматривается/приглашён" };
  }

  // Server scope
  if (!canAccessServer(actor, app.server_id)) {
    return { error: "Нет доступа к серверу этой заявки" };
  }

  const admin = createAdminClient();
  const assigned = assignedTo ?? actor.id;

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

  if (error) return { error: error.message };

  // Move application to interview_invited if not already
  if (app.status !== "interview_invited") {
    await admin
      .from("applications")
      .update({ status: "interview_invited" as any, updated_at: new Date().toISOString() })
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

  await createNotification({
    userProfileId: app.applicant_profile_id || actor.id,
    type: "interview_scheduled",
    title: "Вас пригласили на собеседование",
    message: `Назначено собеседование по вашей заявке на ${new Date(scheduledAt).toLocaleString("ru-RU")}.`,
    entityType: "interview",
    entityId: data.id,
    deliveryMethod: "web",
  });

  await auditAction({
    action: "interview_scheduled",
    entityType: "interview",
    entityId: data.id,
    details: { application_id: applicationId, assigned_to: assigned, scheduled_at: scheduledAt },
  });

  return { success: true, interview: data };
}

export async function updateInterview(formData: FormData) {
  const actor = await requireAuth();
  await requirePermission("interviews.edit");

  const parsed = UpdateInterviewSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    return { error: "Ошибка валидации" };
  }
  const { interviewId, ...updates } = parsed.data;

  const admin = createAdminClient();
  const { data: existing } = await admin
    .from("interviews")
    .select("*, applications(server_id, applicant_profile_id, applicant_nickname)")
    .eq("id", interviewId)
    .single();

  if (!existing) return { error: "Интервью не найдено" };

  const app = existing.applications as any;
  if (!canAccessServer(actor, app.server_id)) {
    return { error: "Нет доступа к серверу этой заявки" };
  }

  const updateData: Record<string, any> = { ...updates, updated_at: new Date().toISOString() };
  if (updateData.durationMinutes) updateData.duration_minutes = Number(updateData.durationMinutes);
  delete updateData.durationMinutes;

  const { data, error } = await admin
    .from("interviews")
    .update(updateData)
    .eq("id", interviewId)
    .select()
    .single();

  if (error) return { error: error.message };

  await auditAction({
    action: "interview_updated",
    entityType: "interview",
    entityId: interviewId,
    details: updates,
  });

  return { success: true, interview: data };
}

export async function cancelInterview(formData: FormData) {
  const actor = await requireAuth();
  await requirePermission("interviews.cancel");

  const parsed = CancelInterviewSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { error: "Ошибка валидации" };
  const { interviewId } = parsed.data;

  const admin = createAdminClient();
  const { error } = await admin
    .from("interviews")
    .update({ status: "cancelled" as InterviewStatus, updated_at: new Date().toISOString() })
    .eq("id", interviewId);

  if (error) return { error: error.message };

  await auditAction({
    action: "interview_cancelled",
    entityType: "interview",
    entityId: interviewId,
  });

  return { success: true };
}

export async function getInterviewsForApplication(applicationId: string) {
  const profile = await requireAuth();
  await requirePermission("interviews.view");

  const supabase = createServerClient();
  const { data, error } = await supabase
    .from("interviews")
    .select("*, profiles(full_name, role, discord_tag)")
    .eq("application_id", applicationId)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data;
}

export async function getMyInterviews() {
  const profile = await requireAuth();
  const supabase = createServerClient();

  // Candidate: interviews for their own applications
  const { data: apps } = await supabase
    .from("applications")
    .select("id")
    .eq("applicant_profile_id", profile.id);

  const appIds = (apps ?? []).map((a) => a.id);
  if (appIds.length === 0) return [];

  const { data, error } = await supabase
    .from("interviews")
    .select("*, applications(applicant_nickname, status)")
    .in("application_id", appIds)
    .order("scheduled_at", { ascending: true });

  if (error) throw error;
  return data;
}
