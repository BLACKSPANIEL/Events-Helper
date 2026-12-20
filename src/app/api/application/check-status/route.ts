import { createAdminClient } from "@/lib/supabase/admin";
import { NextResponse } from "next/server";
import { z } from "zod";

const schema = z.object({
  publicNumber: z.string().trim().regex(/^RP-\d{4}-\d{6}$/, "Неверный номер заявки"),
  secretCode: z.string().trim().min(1, "Укажите секретный код").max(256),
});

// Generic empty result — same for "wrong code" and "not found" to avoid revealing existence
function emptyResult() {
  return NextResponse.json({ verified: false, application: null }, { status: 200 });
}

export async function POST(request: Request) {
  const salt = process.env.APP_SECRET_SALT;
  if (!salt || salt.length < 16) {
    console.error("APP_SECRET_SALT is not configured");
    return NextResponse.json({ error: "Сервис временно недоступен" }, { status: 503 });
  }

  const forwarded = request.headers.get("x-forwarded-for") ?? "anon";
  const ip = forwarded.split(",")[0].trim() || "anon";

  const admin = createAdminClient();

  // Atomic IP rate limit: max 10 status checks per 10 minutes.
  const { data: limitData, error: limitError } = await admin.rpc("consume_rate_limit", {
    p_ip: ip,
    p_bucket: "check-status",
    p_limit: 10,
    p_window_seconds: 600,
  });
  if (limitError) {
    console.error("rate limit error", limitError);
    return NextResponse.json({ error: "Сервис временно недоступен" }, { status: 503 });
  }
  const limit = Array.isArray(limitData) ? limitData[0] : limitData;
  if (limit && limit.allowed === false) {
    return NextResponse.json(
      { error: "Слишком много попыток. Попробуйте позже." },
      { status: 429, headers: { "Retry-After": String(limit.retry_after ?? 60) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return emptyResult();
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return emptyResult();
  }

  const { publicNumber, secretCode } = parsed.data;

  // Salt is passed from the environment; EXECUTE is granted only to service_role.
  const { data, error } = await admin.rpc("check_application_status", {
    p_public_number: publicNumber,
    p_secret_code: secretCode,
    p_salt: salt,
  });

  if (error || !data) {
    if (error) console.error("check_application_status error", error);
    return emptyResult();
  }

  const rows = Array.isArray(data) ? data : [data];
  if (rows.length === 0 || !rows[0]?.id) {
    return emptyResult();
  }

  const row = rows[0];
  return NextResponse.json({
    verified: true,
    application: {
      id: row.id,
      public_number: row.public_number,
      status: row.status,
      nickname: row.nickname,
      server: row.server_code,
      category: row.category_name,
      submitted_at: row.submitted_at,
      reglement_accepted: row.reglement_accepted,
    },
  });
}
