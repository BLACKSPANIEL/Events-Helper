"use server";

import { headers } from "next/headers";
import { createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAuth, requirePermission } from "@/lib/auth";
import { canAccessServer } from "@/lib/permissions";
import { consumeRateLimit, getClientIp } from "@/lib/rate-limit";
import { createNotification } from "@/services/notifications";
import { notifyStaff } from "@/lib/notifications-server";
import { auditAction } from "@/services/audit";
import { z } from "zod";
import type { Application, ApplicationStatus, ServerCode } from "@/types/database";

/* ------------------------------------------------------------------ */
/*  Schemas                                                           */
/* ------------------------------------------------------------------ */

const DraftSchema = z.object({
  serverId: z.string().trim().min(2, "Неверный сервер").max(64),
  applicantNickname: z.string().trim().min(2, "Ник слишком короткий").max(64),
  applicantStaticId: z.string().trim().regex(/^\d{3,8}$/, "Статик-ID должен содержать от 3 до 8 цифр"),
  applicantDiscord: z.string().trim().min(1, "Укажите Discord").max(128),
  applicantAge: z.string().refine((v) => {
    const n = Number(v);
    return Number.isInteger(n) && n >= 18 && n <= 99;
  }, "Возраст должен быть от 18 до 99"),
  honeypot: z.string().max(0, "Honeypot must be empty").optional(),
});

const StepAnswerSchema = z.object({
  applicationId: z.string().uuid(),
  stepNumber: z.coerce.number().int().min(1).max(8),
  fieldName: z.string().min(1).max(64),
  fieldType: z.string().min(1).max(32),
  answerText: z.string().max(10000).optional(),
  answerData: z.record(z.any()).optional().default({}),
});

const SubmitSchema = z.object({
  applicationId: z.string().uuid(),
});

const ConsentSchema = z.object({
  applicationId: z.string().uuid(),
  reglement_accepted: z.enum(["true", "false"]).transform((v) => v === "true"),
  data_consent: z.enum(["true", "false"]).transform((v) => v === "true"),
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
  reason: z.string().max(1000).optional(),
});

const CommentSchema = z.object({
  applicationId: z.string().uuid(),
  text: z.string().trim().min(1, "Комментарий не может быть пустым").max(5000),
});

const AssignSchema = z.object({
  applicationId: z.string().uuid(),
  checkerProfileId: z.string().uuid(),
});

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Only these answer fields may be saved by candidates (step 1 is created
// server-side together with the draft and never accepted from client input).
const ALLOWED_ANSWER_FIELDS: Record<number, string[]> = {
  2: ["rpExperience", "hoursPerDay"],
  3: ["regionRPExperience"],
  4: ["adminExperience"],
  5: ["eventExperience"],
  6: ["motivation"],
  7: ["additionalInfo", "conflictSituation"],
};

/* ------------------------------------------------------------------ */
/*  Helpers                                                           */
/* ------------------------------------------------------------------ */

async function getCategoryId(admin: ReturnType<typeof createAdminClient>) {
  const { data, error } = await admin
    .from("application_categories")
    .select("id, is_active")
    .eq("name", "event_helper")
    .single();
  if (error || !data) throw new Error("Категория event_helper не найдена");
  if (!data.is_active) throw new Error("Категория event_helper неактивна");
  return data;
}

/**
 * Resolve a server by UUID or by server code (nevsky/baltyisky), verify it is
 * active, and verify the category enrolment is open.
 */
async function getServerAndSetting(
  admin: ReturnType<typeof createAdminClient>,
  serverRef: string,
  categoryId: string
) {
  let query = admin.from("servers").select("id, code, name, is_active");
  query = UUID_RE.test(serverRef) ? query.eq("id", serverRef) : query.eq("code", serverRef);
  const { data: server, error: serverError } = await query.single();
  if (serverError || !server || !server.is_active) {
    throw new Error("Сервер не найден или неактивен");
  }

  const { data: setting, error: settingError } = await admin
    .from("application_settings")
    .select("is_open, close_date, close_message")
    .eq("server_id", server.id)
    .eq("category_id", categoryId)
    .single();
  if (settingError || !setting) throw new Error("Настройки набора не найдены");
  if (!setting.is_open) {
    throw new Error(setting.close_message || "Набор на этом сервере закрыт");
  }
  if (setting.close_date && new Date(setting.close_date) < new Date()) {
    throw new Error("Набор на этом сервере закрыт");
  }

  return { server, setting };
}

function requireAppSalt(): string {
  const salt = process.env.APP_SECRET_SALT;
  if (!salt || salt.length < 16) {
    throw new Error("APP_SECRET_SALT не настроен или слишком короткий (минимум 16 символов)");
  }
  return salt;
}

/** Remove secret-code fields and internal ownership fields before returning data. */
function sanitizeApplication(app: Record<string, any>) {
  const result: Record<string, any> = { ...app };
  delete result.secret_code_hash;
  delete result.secret_code_used;
  delete result.secret_code_attempts;
  delete result.secret_code_expires_at;
  delete result.secret_code_max_attempts;
  delete result.applicant_profile_id;
  return result;
}

async function saveAnswers(
  admin: ReturnType<typeof createAdminClient>,
  applicationId: string,
  step: number,
  answers: { fieldName: string; fieldType: string; answerText: string | undefined; answerData: any }[]
) {
  for (const a of answers) {
    const { error } = await admin.from("application_answers").upsert(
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
    if (error) throw error;
  }
}

function statusLabel(status: ApplicationStatus): string {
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

const ALLOWED_TRANSITIONS: Record<ApplicationStatus, ApplicationStatus[]> = {
  draft: ["submitted"],
  submitted: ["under_review", "needs_info", "rejected", "withdrawn"],
  under_review: ["interview_invited", "needs_info", "rejected", "withdrawn"],
  needs_info: ["submitted", "rejected", "withdrawn"],
  interview_invited: ["approved", "rejected", "needs_info", "withdrawn"],
  approved: [],
  rejected: [],
  withdrawn: [],
};

function isValidTransition(oldStatus: ApplicationStatus, newStatus: ApplicationStatus): boolean {
  return ALLOWED_TRANSITIONS[oldStatus]?.includes(newStatus) ?? false;
}

/* ------------------------------------------------------------------ */
/*  Candidate flows                                                   */
/* ------------------------------------------------------------------ */

export async function createDraftApplication(formData: FormData) {
  const profile = await requireAuth();

  const requestHeaders = headers();
  const rate = await consumeRateLimit(getClientIp(requestHeaders), "apply", 5, 600);
  if (!rate.allowed) {
    return {
      error: "Слишком много попыток. Попробуйте позже.",
      retryAfter: rate.retryAfter,
    };
  }

  const raw = Object.fromEntries(formData.entries());
  const parsed = DraftSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: "Ошибка валидации", issues: parsed.error.flatten().fieldErrors };
  }

  if (typeof raw.honeypot === "string" && raw.honeypot.length > 0) {
    return { error: "Ошибка валидации" };
  }

  const { serverId: serverRef, ...rest } = parsed.data;

  const admin = createAdminClient();
  const category = await getCategoryId(admin);
  const { server } = await getServerAndSetting(admin, serverRef, category.id);

  // Prevent multiple active applications per server + category.
  const { data: existing } = await admin
    .from("applications")
    .select("id, status")
    .eq("applicant_profile_id", profile.id)
    .eq("server_id", server.id)
    .eq("category_id", category.id)
    .in("status", ["draft", "submitted", "under_review", "needs_info", "interview_invited"]);

  if (existing && existing.length > 0) {
    return { error: "У вас уже есть активная заявка на этот сервер" };
  }

  let created: { data: any; error: { code?: string; message?: string } | null };
  try {
    created = await admin
      .from("applications")
      .insert({
        server_id: server.id,
        category_id: category.id,
        applicant_profile_id: profile.id,
        status: "draft" as ApplicationStatus,
        applicant_nickname: rest.applicantNickname,
        applicant_static_id: rest.applicantStaticId,
        applicant_discord: rest.applicantDiscord,
        applicant_age: Number(rest.applicantAge),
      })
      .select()
      .single();
  } catch (err) {
    console.error("Failed to create draft application", err);
    return { error: "Не удалось создать черновик. Попробуйте позже." };
  }

  const { data, error } = created;

  if (error || !data) {
    if (error?.code === "23505" || error?.message?.includes("duplicate key")) {
      if (error.message?.includes("unique_static_id_per_server")) {
        return { error: "Заявка с таким Static ID уже существует на этом сервере" };
      }
      if (error.message?.includes("one_active_per_server_category")) {
        return { error: "У вас уже есть активная заявка на этот сервер" };
      }
      return { error: "Такая заявка уже существует" };
    }
    console.error("Failed to create draft application", error);
    return { error: "Не удалось создать черновик. Попробуйте позже." };
  }

  // Step 1 metadata is persisted here (not accepted from later answer saves).
  try {
    await saveAnswers(admin, data.id, 1, [
      { fieldName: "nickname", fieldType: "text", answerText: rest.applicantNickname, answerData: {} },
      { fieldName: "static_id", fieldType: "text", answerText: rest.applicantStaticId, answerData: {} },
      { fieldName: "discord", fieldType: "text", answerText: rest.applicantDiscord, answerData: {} },
      { fieldName: "age", fieldType: "number", answerText: rest.applicantAge, answerData: {} },
      { fieldName: "server_code", fieldType: "text", answerText: server.code, answerData: {} },
    ]);
  } catch (err) {
    console.error("Failed to save step 1 answers; removing orphan draft", err);
    const { error: cleanupError } = await admin.from("applications").delete().eq("id", data.id);
    if (cleanupError) console.error("Failed to remove orphan draft", cleanupError);
    return { error: "Не удалось сохранить данные черновика. Попробуйте позже." };
  }

  await auditAction({
    action: "application_created",
    entityType: "application",
    entityId: data.id,
    details: {
      server_id: server.id,
      nickname: rest.applicantNickname,
      public_number: data.public_number,
    },
  });

  return {
    success: true,
    application: sanitizeApplication(data),
    publicNumber: data.public_number,
  };
}

export async function saveDraftAnswers(formData: FormData) {
  const profile = await requireAuth();
  const parsed = StepAnswerSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    return { error: "Ошибка валидации", issues: parsed.error.flatten().fieldErrors };
  }
  const { applicationId, stepNumber, fieldName, answerText } = parsed.data;

  if (!ALLOWED_ANSWER_FIELDS[stepNumber]?.includes(fieldName)) {
    return { error: "Недопустимое поле ответа" };
  }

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
  const { error } = await admin.from("application_answers").upsert(
    {
      application_id: applicationId,
      step_number: stepNumber,
      field_name: fieldName,
      field_type: fieldName === "hoursPerDay" || fieldName === "rpExperience" ? "text" : "textarea",
      answer_text: answerText ?? null,
      answer_data: {},
      is_valid: true,
    },
    { onConflict: "application_id, field_name" }
  );

  if (error) return { error: "Не удалось сохранить ответ: " + error.message };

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

  let salt: string;
  try {
    salt = requireAppSalt();
  } catch (err) {
    console.error("APP_SECRET_SALT is not configured", err);
    return { error: "Сервис временно недоступен. Попробуйте позже." };
  }

  const supabase = createServerClient();
  const { data: app } = await supabase
    .from("applications")
    .select("id, status, applicant_profile_id, reglement_accepted, data_consent, public_number, server_id")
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

  // Atomically lock the draft, generate the one-time secret token and move it
  // to submitted. Only its salted hash is stored.
  const { data: submitData, error: submitError } = await admin.rpc("submit_application", {
    p_application_id: applicationId,
    p_actor_id: profile.id,
    p_salt: salt,
  });

  if (submitError) {
    const lower = submitError.message.toLowerCase();
    if (lower.includes("only the applicant") || lower.includes("not found")) {
      return { error: "Заявка не найдена или нет доступа" };
    }
    if (lower.includes("not a draft")) {
      return { error: "Заявка уже отправлена или находится в рассмотрении" };
    }
    if (lower.includes("consent")) {
      return { error: "Подтвердите достоверность данных и согласие на обработку" };
    }
    console.error("Failed to submit application", submitError);
    return { error: "Не удалось отправить заявку. Попробуйте позже." };
  }

  const submitRow = Array.isArray(submitData) ? submitData[0] : submitData;
  const secretCode = submitRow?.secret_code as string | undefined;
  const expiresAt = submitRow?.expires_at as string | undefined;
  if (!secretCode || !expiresAt) {
    return { error: "Не удалось сгенерировать секретный код" };
  }

  const { data, error } = await admin
    .from("applications")
    .select("*")
    .eq("id", applicationId)
    .single();

  if (error || !data) {
    console.error("Application submitted but could not be reloaded", error);
    return { error: "Заявка отправлена, но не удалось загрузить её данные. Обновите страницу." };
  }

  // Notify staff about the new application (best effort after commit).
  try {
    await notifyStaff({
      type: "new_application",
      title: "Новая заявка",
      message: `Поступила новая заявка на должность Event Helper (${data.public_number ?? app.public_number}).`,
      entityType: "application",
      entityId: applicationId,
      deliveryMethod: "web",
    });
  } catch (notifyError) {
    console.error("Failed to notify staff about new application", notifyError);
  }

  await auditAction({
    action: "application_submitted",
    entityType: "application",
    entityId: applicationId,
    details: { status: "submitted", server_id: data.server_id, public_number: data.public_number },
  });

  // The secret token is returned exactly once, in this response.
  return {
    success: true,
    application: sanitizeApplication(data),
    secretToken: secretCode,
    expiresAt,
  };
}

export async function setConsent(formData: FormData) {
  const profile = await requireAuth();
  const parsed = ConsentSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    return { error: "Ошибка валидации" };
  }
  const { applicationId, reglement_accepted, data_consent } = parsed.data;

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
  const { data: updated, error } = await admin
    .from("applications")
    .update({
      reglement_accepted,
      data_consent,
      updated_at: new Date().toISOString(),
    })
    .eq("id", applicationId)
    .eq("applicant_profile_id", profile.id)
    .eq("status", "draft")
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("Failed to update application consent", error);
    return { error: "Не удалось сохранить согласие. Попробуйте позже." };
  }
  if (!updated) {
    return { error: "Согласие можно изменить только в черновике" };
  }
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
      `id, public_number, status, applicant_nickname, applicant_static_id, created_at, submitted_at,
       servers(code, name), application_history(created_at, old_status, new_status)`
    )
    .eq("applicant_profile_id", profile.id)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return (data ?? []) as unknown as Application[];
}

export async function getApplication(applicationId: string) {
  const profile = await requireAuth();
  const supabase = createServerClient();

  const { data: app, error } = await supabase
    .from("applications")
    .select(
      `id, public_number, status, applicant_nickname, applicant_static_id, applicant_age,
       reglement_accepted, data_consent, created_at, submitted_at, applicant_profile_id,
       servers(code, name), application_categories(name),
       application_answers(field_name, field_type, answer_text, created_at),
       application_history(created_at, old_status, new_status, change_reason),
       application_comments(*, profiles(full_name, role))`
    )
    .eq("id", applicationId)
    .single();

  if (error || !app) return { error: "Заявка не найдена" };

  const isOwner = app.applicant_profile_id === profile.id;
  const isStaff = ["owner", "main_admin", "category_head", "checker"].includes(profile.role);

  if (!isOwner && !isStaff) {
    return { error: "Нет доступа к этой заявке" };
  }

  const result: Record<string, any> = sanitizeApplication(app);
  delete result.applicant_profile_id;

  // Candidates never receive internal staff comments.
  if (isOwner) {
    result.application_comments = [];
  } else {
    result.application_comments = app.application_comments ?? [];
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
  await requireAuth();
  await requirePermission("applications.view");

  const { serverId, status, search, page = 1, pageSize = 20 } = input;
  const supabase = createServerClient();

  let query = supabase
    .from("applications")
    .select(
      `id, public_number, status, applicant_nickname, applicant_static_id, created_at, submitted_at,
       server_id, category_id, profiles(full_name, role), servers(code, name)`,
      { count: "exact" }
    );

  // Staff scoping is enforced by RLS (applications_select_accessible ->
  // public.is_staff_for_application(id)), so no client-side server_access
  // filtering is applied here.
  if (serverId) {
    if (!UUID_RE.test(serverId)) return { items: [], total: 0, page, pageSize };
    query = query.eq("server_id", serverId);
  }
  if (status) query = query.eq("status", status);
  if (search) {
    const safe = search.replace(/[%,()]/g, "").trim();
    if (safe.length > 0) {
      query = query.or(
        `applicant_nickname.ilike.%${safe}%,applicant_static_id.ilike.%${safe}%`
      );
    }
  }

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  query = query.order("created_at", { ascending: false }).range(from, to);

  const { data, error, count } = await query;
  if (error) throw error;

  return {
    items: (data ?? []) as unknown as Application[],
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

  // Server client + RLS checks that the actor's staff scope covers this application.
  const supabase = createServerClient();
  const { data: app } = await supabase
    .from("applications")
    .select("id, status, server_id, applicant_profile_id, public_number")
    .eq("id", applicationId)
    .single();

  if (!app) return { error: "Заявка не найдена или нет доступа" };

  const oldStatus = app.status as ApplicationStatus;
  if (oldStatus === status) {
    return { error: "Статус уже установлен" };
  }
  if (!isValidTransition(oldStatus, status)) {
    return {
      error: `Недопустимый переход со статуса "${statusLabel(oldStatus)}" на "${statusLabel(status)}"`,
    };
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("applications")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", applicationId)
    .eq("status", oldStatus)
    .select()
    .single();

  if (error || !data) {
    return { error: error?.message ?? "Не удалось изменить статус" };
  }

  await admin.from("application_history").insert({
    application_id: applicationId,
    old_status: oldStatus,
    new_status: status,
    changed_by: actor.id,
    change_reason: reason ?? null,
    change_context: "status_change",
  });

  if (app.applicant_profile_id) {
    try {
      await createNotification({
        userProfileId: app.applicant_profile_id,
        type: "status_change",
        title: "Статус заявки изменён",
        message: `Статус вашей заявки изменён на ${statusLabel(status)}.`,
        entityType: "application",
        entityId: applicationId,
        deliveryMethod: "web",
      });
    } catch (notifyError) {
      console.error("Failed to notify applicant about status change", notifyError);
    }
  }

  await auditAction({
    action: "application_status_changed",
    entityType: "application",
    entityId: applicationId,
    details: { old_status: oldStatus, new_status: status, reason },
  });

  return { success: true, application: sanitizeApplication(data) };
}

export async function addApplicationComment(formData: FormData) {
  const actor = await requireAuth();
  const parsed = CommentSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    return { error: "Ошибка валидации" };
  }
  const { applicationId, text } = parsed.data;

  await requirePermission("applications.comment");

  // RLS ensures the commenter has scope access to the application.
  const supabase = createServerClient();
  const { data: app } = await supabase
    .from("applications")
    .select("id")
    .eq("id", applicationId)
    .single();

  if (!app) return { error: "Заявка не найдена или нет доступа" };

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

  // RLS ensures the assigning staff member has scope access to the application.
  const supabase = createServerClient();
  const { data: app } = await supabase
    .from("applications")
    .select("id, server_id")
    .eq("id", applicationId)
    .single();

  if (!app) return { error: "Заявка не найдена или нет доступа" };

  const admin = createAdminClient();

  const { data: server } = await admin
    .from("servers")
    .select("code")
    .eq("id", app.server_id)
    .single();
  if (!server) return { error: "Сервер заявки не найден" };
  const serverCode = server.code as ServerCode;

  const { data: checkerProfile } = await admin
    .from("profiles")
    .select("role, server_access, category_access")
    .eq("id", checkerProfileId)
    .single();

  if (
    !checkerProfile ||
    !["checker", "category_head", "main_admin", "owner"].includes(checkerProfile.role)
  ) {
    return { error: "Назначенный должен быть хелпером или выше" };
  }

  if (!canAccessServer(checkerProfile as any, serverCode)) {
    return { error: "Назначенный не имеет доступа к серверу заявки" };
  }

  if (
    checkerProfile.role === "category_head" &&
    !(checkerProfile.category_access ?? []).includes("event_helper")
  ) {
    return { error: "Назначенный не имеет доступа к категории заявки" };
  }

  const { error } = await admin.from("application_assignments").upsert(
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
