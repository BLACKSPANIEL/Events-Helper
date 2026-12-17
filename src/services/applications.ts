"use server";

import { createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAuth, requirePermission } from "@/lib/auth";
import { hasPermission, canAccessServer, roleLabel } from "@/lib/permissions";
import { createNotification } from "@/services/notifications";
import { logAudit, auditAction } from "@/services/audit";
import { z } from "zod";
import type {
  Application,
  ApplicationStatus,
  ServerCode,
} from "@/types/database";

const DraftSchema = z.object({
  serverId: z.string().uuid("Неверный сервер"),
  applicantNickname: z.string().trim().min(2, "Ник слишком короткий"),
  applicantStaticId: z.string().trim().min(1, "Укажите статик-ID"),
  applicantDiscord: z.string().trim().min(1, "Укажите Discord"),
  applicantAge: z
    .string()
    .refine((v) => {
      const n = Number(v);
      return !isNaN(n) && n >= 18 && n <= 99;
    }, "Возраст должен быть от 18 до 99"),
});

const StepAnswerSchema = z.object({
  applicationId: z.string().uuid(),
  stepNumber: z.number().int().min(1).max(8),
  fieldName: z.string().min(1),
  fieldType: z.string().min(1),
  answerText: z.string().optional(),
  answerData: z.record(z.any()).optional().default({}),
});

const SubmitSchema = z.object({
  applicationId: z.string().uuid(),
});

const ChangeStatusSchema = z.object({
  applicationId: z.string().uuid(),
  status: z.enum([
    "draft",
    "submitted",
    "under_review",
    "needs_info",
    "interview_invited",
    "approved",
    "rejected",
    "withdrawn",
  ]),
  reason: z.string().optional(),
});

const CommentSchema = z.object({
  applicationId: z.string().uuid(),
  text: z.string().trim().min(1, "Комментарий не может быть пустым"),
});

const AssignSchema = z.object({
  applicationId: z.string().uuid(),
  checkerProfileId: z.string().uuid(),
});

/* ------------------------------------------------------------------ */
/*  Candidate flows                                                   */
/* ------------------------------------------------------------------ */

export async function createDraftApplication(formData: FormData) {
  const profile = await requireAuth();

  const raw = Object.fromEntries(formData.entries());
  const parsed = DraftSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: "Ошибка валидации", issues: parsed.error.flatten().fieldErrors };
  }
  const { serverId, ...rest } = parsed.data;

  // Server access check: candidate may only apply to servers they can access
  if (!canAccessServer(profile, serverId as ServerCode)) {
    return { error: "Нет доступа к выбранному серверу" };
  }

  // Prevent multiple active drafts/submissions per server+category
  const supabase = createServerClient();
  const { data: existing } = await supabase
    .from("applications")
    .select("id, status")
    .eq("applicant_profile_id", profile.id)
    .eq("server_id", serverId)
    .eq("category_id", (await getCategoryId()).id)
    .in("status", ["draft", "submitted", "under_review"]);

  if (existing && existing.length > 0) {
    return { error: "У вас уже есть активная заявка на этот сервер" };
  }

  const admin = createAdminClient();
  const categoryId = (await getCategoryId()).id;

  const { data, error } = await admin
    .from("applications")
    .insert({
      server_id: serverId,
      category_id: categoryId,
      applicant_profile_id: profile.id,
      status: "draft" as ApplicationStatus,
      applicant_nickname: rest.applicantNickname,
      applicant_static_id: rest.applicantStaticId,
      applicant_discord: rest.applicantDiscord,
      applicant_age: Number(rest.applicantAge),
      reglement_accepted: false,
      data_consent: false,
      secret_code_hash: "",
      secret_code_used: false,
      secret_code_attempts: 0,
      secret_code_max_attempts: 3,
    })
    .select()
    .single();

  if (error) {
    return { error: "Не удалось создать черновик: " + error.message };
  }

  // Save step-1 answers
  await saveAnswers(admin, data.id, 1, [
    { fieldName: "nickname", fieldType: "text", answerText: rest.applicantNickname },
    { fieldName: "static_id", fieldType: "text", answerText: rest.applicantStaticId },
    { fieldName: "discord", fieldType: "text", answerText: rest.applicantDiscord },
    { fieldName: "age", fieldType: "number", answerText: rest.applicantAge },
    { fieldName: "server_id", fieldType: "text", answerText: serverId },
  ]);

  await auditAction({
    action: "application_created",
    entityType: "application",
    entityId: data.id,
    details: { server_id: serverId, nickname: rest.applicantNickname },
  });

  return { success: true, application: data as Application };
}

export async function saveDraftAnswers(formData: FormData) {
  const profile = await requireAuth();
  const parsed = StepAnswerSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    return { error: "Ошибка валидации", issues: parsed.error.flatten().fieldErrors };
  }
  const { applicationId, stepNumber, fieldName, fieldType, answerText, answerData } = parsed.data;

  const supabase = createServerClient();
  const { data: app } = await supabase
    .from("applications")
    .select("id, status, applicant_profile_id")
    .eq("id", applicationId)
    .single();

  if (!app || app.applicant_profile_id !== profile.id) {
    return { error: "Заявка не найдена или нет доступа" };
  }
  if (app.status !== "draft") {
    return { error: "Черновик можно редактировать только до отправки" };
  }

  const admin = createAdminClient();
  const { error } = await admin
    .from("application_answers")
    .upsert(
      {
        application_id: applicationId,
        step_number: stepNumber,
        field_name: fieldName,
        field_type: fieldType,
        answer_text: answerText ?? null,
        answer_data: answerData ?? {},
        is_valid: true,
      },
      { onConflict: "application_id, field_name" }
    );

  if (error) return { error: "Не удалось сохранить ответ: " + error.message };

  // Also mirror common fields into the applications table for quick reads
  await mirrorAnswerToApplication(admin, applicationId, fieldName, answerText);

  await auditAction({
    action: "application_updated",
    entityType: "application",
    entityId: applicationId,
    details: { step: stepNumber, field: fieldName },
  });

  return { success: true };
}

export async function submitApplication(formData: FormData) {
  const profile = await requireAuth();
  const parsed = SubmitSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    return { error: "Ошибка валидации" };
  }
  const { applicationId } = parsed.data;

  const supabase = createServerClient();
  const { data: app } = await supabase
    .from("applications")
    .select("*, server_id, category_id, applicant_profile_id, reglement_accepted, data_consent")
    .eq("id", applicationId)
    .single();

  if (!app || app.applicant_profile_id !== profile.id) {
    return { error: "Заявка не найдена или нет доступа" };
  }
  if (app.status !== "draft") {
    return { error: "Заявка уже отправлена или находится в рассмотрении" };
  }
  if (!app.reglement_accepted || !app.data_consent) {
    return { error: "Подтвердите достоверность данных и согласие на обработку" };
  }

  const admin = createAdminClient();

  // Generate secret code token + hash
  const crypto = await import("node:crypto");
  const token = crypto.randomBytes(32).toString("hex");
  const salt = process.env.APP_SECRET_SALT || "";
  const hash = crypto.createHash("sha256").update(token + salt).digest("hex");

  const { data, error } = await admin
    .from("applications")
    .update({
      status: "submitted" as ApplicationStatus,
      submitted_at: new Date().toISOString(),
      secret_code_hash: hash,
      secret_code_used: false,
      secret_code_attempts: 0,
      updated_at: new Date().toISOString(),
    })
    .eq("id", applicationId)
    .select()
    .single();

  if (error) return { error: "Не удалось отправить заявку: " + error.message };

  // Notify staff (new application)
  await createNotification({
    userProfileId: app.applicant_profile_id,
    type: "status_change",
    title: "Заявка отправлена",
    message: `Ваша заявка на должность Event Helper отправлена на рассмотрение.`,
    entityType: "application",
    entityId: applicationId,
    deliveryMethod: "web",
  });

  await auditAction({
    action: "application_submitted",
    entityType: "application",
    entityId: applicationId,
    details: { status: "submitted", server_id: app.server_id },
  });

  // Return the secret token ONCE to show to the candidate
  return { success: true, application: data as Application, secretToken: token };
}

export async function setConsent(formData: FormData) {
  const profile = await requireAuth();
  const applicationId = formData.get("applicationId") as string;
  const reglement = formData.get("reglement_accepted") === "true";
  const consent = formData.get("data_consent") === "true";

  const supabase = createServerClient();
  const { data: app } = await supabase
    .from("applications")
    .select("id, applicant_profile_id, status")
    .eq("id", applicationId)
    .single();

  if (!app || app.applicant_profile_id !== profile.id) {
    return { error: "Нет доступа" };
  }
  if (app.status !== "draft") {
    return { error: "Согласие можно изменить только в черновике" };
  }

  const admin = createAdminClient();
  const { error } = await admin
    .from("applications")
    .update({ reglement_accepted: reglement, data_consent: consent })
    .eq("id", applicationId);

  if (error) return { error: error.message };
  return { success: true };
}

/* ------------------------------------------------------------------ */
/*  Candidate reads                                                   */
/* ------------------------------------------------------------------ */

export async function getMyApplications() {
  const profile = await requireAuth();
  const supabase = createServerClient();

  const { data, error } = await supabase
    .from("applications")
    .select(
      `*,
      servers(code, name),
      application_history(*, profiles(full_name, role))`
    )
    .eq("applicant_profile_id", profile.id)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data as Application[];
}

export async function getApplication(applicationId: string) {
  const profile = await requireAuth();
  const supabase = createServerClient();

  const { data: app, error } = await supabase
    .from("applications")
    .select(
      `*,
      servers(*),
      application_categories(*),
      application_answers(*),
      application_history(*, profiles(full_name, role)),
      interviews(*),
      application_comments(*, profiles(full_name, role))`
    )
    .eq("id", applicationId)
    .single();

  if (error || !app) return { error: "Заявка не найдена" };

  const isOwner = app.applicant_profile_id === profile.id;
  const staffRoles = ["owner", "main_admin", "category_head", "checker"];
  const isStaff = staffRoles.includes(profile.role);

  // Candidate: only own application, and hide internal comments
  if (!isOwner && !isStaff) {
    return { error: "Нет доступа к этой заявке" };
  }

  const result: any = { ...app };
  if (!isOwner) {
    result.application_comments = (app.application_comments ?? []).filter(
      (c: any) => c.visibility !== "staff_only"
    );
  }

  return { application: result };
}

/* ------------------------------------------------------------------ */
/*  Staff flows                                                       */
/* ------------------------------------------------------------------ */

export async function listApplications(input: {
  serverId?: string;
  status?: ApplicationStatus;
  search?: string;
  page?: number;
  pageSize?: number;
}) {
  const profile = await requireAuth();
  await requirePermission("applications.view");

  const { serverId, status, search, page = 1, pageSize = 20 } = input;
  const supabase = createServerClient();

  let query = supabase
    .from("applications")
    .select(
      `*, profiles(applicant_nickname, full_name, discord_tag), servers(code, name)`,
      { count: "exact" }
    );

  // Scope by server access unless ГК
  if (profile.role !== "owner" && profile.role !== "main_admin") {
    const access = profile.server_access ?? [];
    if (access.length > 0) {
      query = query.in("server_id", access);
    } else {
      return { items: [], total: 0 };
    }
  }

  if (serverId) query = query.eq("server_id", serverId);
  if (status) query = query.eq("status", status);
  if (search) {
    query = query.ilike("applicant_nickname", `%${search}%`);
  }

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  query = query.order("created_at", { ascending: false }).range(from, to);

  const { data, error, count } = await query;
  if (error) throw error;

  return {
    items: (data ?? []) as Application[],
    total: count ?? 0,
    page,
    pageSize,
  };
}

export async function changeApplicationStatus(formData: FormData) {
  const actor = await requireAuth();
  const parsed = ChangeStatusSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    return { error: "Ошибка валидации", issues: parsed.error.flatten().fieldErrors };
  }
  const { applicationId, status, reason } = parsed.data;

  await requirePermission("applications.change_status");

  const supabase = createServerClient();
  const { data: app } = await supabase
    .from("applications")
    .select("*, applicant_profile_id, server_id")
    .eq("id", applicationId)
    .single();

  if (!app) return { error: "Заявка не найдена" };

  // Server scope
  if (!canAccessServer(actor, app.server_id)) {
    return { error: "Нет доступа к серверу этой заявки" };
  }

  const oldStatus = app.status;
  if (oldStatus === status) {
    return { error: "Статус уже установлен" };
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("applications")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", applicationId)
    .select()
    .single();

  if (error) return { error: error.message };

  // History
  await admin.from("application_history").insert({
    application_id: applicationId,
    old_status: oldStatus,
    new_status: status,
    changed_by: actor.id,
    change_reason: reason ?? null,
    change_context: "status_change",
  });

  // Notify applicant
  await createNotification({
    userProfileId: app.applicant_profile_id || actor.id,
    type: "status_change",
    title: "Статус заявки изменён",
    message: `Статус вашей заявки изменён на ${roleLabelStatus(status)}.`,
    entityType: "application",
    entityId: applicationId,
    deliveryMethod: "web",
  });

  await auditAction({
    action: "application_status_changed",
    entityType: "application",
    entityId: applicationId,
    details: { old_status: oldStatus, new_status: status, reason },
  });

  return { success: true, application: data as Application };
}

export async function addApplicationComment(formData: FormData) {
  const actor = await requireAuth();
  const parsed = CommentSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    return { error: "Ошибка валидации" };
  }
  const { applicationId, text } = parsed.data;

  await requirePermission("applications.comment");

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("application_comments")
    .insert({
      application_id: applicationId,
      commented_by: actor.id,
      comment_text: text,
      comment_type: "internal",
      visibility: "staff_only",
    })
    .select()
    .single();

  if (error) return { error: error.message };

  await auditAction({
    action: "application_comment",
    entityType: "application",
    entityId: applicationId,
    details: { comment_type: "internal" },
  });

  return { success: true, comment: data };
}

export async function assignApplication(formData: FormData) {
  const actor = await requireAuth();
  const parsed = AssignSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    return { error: "Ошибка валидации" };
  }
  const { applicationId, checkerProfileId } = parsed.data;

  await requirePermission("applications.assign");

  const admin = createAdminClient();
  const { error } = await admin
    .from("application_assignments")
    .upsert(
      {
        application_id: applicationId,
        checker_profile_id: checkerProfileId,
        assigned_by: actor.id,
      },
      { onConflict: "application_id" }
    );

  if (error) return { error: error.message };

  await auditAction({
    action: "application_assigned",
    entityType: "application",
    entityId: applicationId,
    details: { checker_profile_id: checkerProfileId },
  });

  return { success: true };
}

/* ------------------------------------------------------------------ */
/*  Helpers                                                           */
/* ------------------------------------------------------------------ */

async function getCategoryId() {
  const admin = createAdminClient();
  const { data } = await admin
    .from("application_categories")
    .select("id")
    .eq("name", "event_helper")
    .single();
  if (!data) throw new Error("Категория event_helper не найдена");
  return data;
}

async function saveAnswers(admin: ReturnType<typeof createAdminClient>, applicationId: string, step: number, answers: any[]) {
  for (const a of answers) {
    await admin.from("application_answers").upsert(
      {
        application_id: applicationId,
        step_number: step,
        field_name: a.fieldName,
        field_type: a.fieldType,
        answer_text: a.answerText ?? null,
        answer_data: a.answerData ?? {},
        is_valid: true,
      },
      { onConflict: "application_id, field_name" }
    );
  }
}

async function mirrorAnswerToApplication(
  admin: ReturnType<typeof createAdminClient>,
  applicationId: string,
  fieldName: string,
  answerText: string | undefined
) {
  if (!answerText) return;
  const updates: Record<string, any> = {};
  if (fieldName === "nickname") updates.applicant_nickname = answerText;
  if (fieldName === "static_id") updates.applicant_static_id = answerText;
  if (fieldName === "discord") updates.applicant_discord = answerText;
  if (fieldName === "age") updates.applicant_age = Number(answerText);
  if (Object.keys(updates).length > 0) {
    updates.updated_at = new Date().toISOString();
    await admin.from("applications").update(updates).eq("id", applicationId);
  }
}

function roleLabelStatus(status: ApplicationStatus): string {
  const map: Record<ApplicationStatus, string> = {
    draft: "Черновик",
    submitted: "Отправлена",
    under_review: "На рассмотрении",
    needs_info: "Требуется дополнительная информация",
    interview_invited: "Приглашён на собеседование",
    approved: "Одобрена",
    rejected: "Отклонена",
    withdrawn: "Отозвана",
  };
  return map[status] ?? status;
}
