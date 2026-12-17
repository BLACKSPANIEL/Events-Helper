import { createAdminClient } from "@/lib/supabase/admin";
import { NextResponse } from "next/server";
import { z } from "zod";
import crypto from "node:crypto";

// В памяти rate-limit: максимум 5 попыток проверки кода с одного IP за 10 минут.
const attempts = new Map<
  string,
  { count: number; resetAt: number }
>();

function rateLimit(key: string): { allowed: boolean; retryAfter?: number } {
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || now > entry.resetAt) {
    attempts.set(key, { count: 1, resetAt: now + 10 * 60 * 1000 });
    return { allowed: true };
  }
  if (entry.count >= 5) {
    return { allowed: false, retryAfter: entry.resetAt - now };
  }
  entry.count += 1;
  return { allowed: true };
}

const schema = z.object({
  applicationId: z.string().uuid("Неверный идентификатор заявки"),
  secretCode: z.string().min(1, "Укажите секретный код"),
});

export async function POST(request: Request) {
  const ip = "anon"; // в проде можно взять из request.headers.get("x-forwarded-for")
  const limit = rateLimit(ip);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Слишком много попыток. Попробуйте позже." },
      { status: 429, headers: { "Retry-After": String(Math.ceil((limit.retryAfter ?? 600000) / 1000)) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Неверный JSON" }, { status: 400 });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Неверные данные", issues: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const { applicationId, secretCode } = parsed.data;
  const salt = process.env.APP_SECRET_SALT || "";
  const hash = crypto.createHash("sha256").update(secretCode + salt).digest("hex");

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("applications")
    .select(
      "id, status, applicant_nickname, secret_code_hash, secret_code_attempts, secret_code_max_attempts, submitted_at, servers(code, name)"
    )
    .eq("id", applicationId)
    .single();

  if (error || !data) {
    return NextResponse.json({ error: "Заявка не найдена" }, { status: 404 });
  }

  // Защита от перебора: если исчерпаны попытки — блокировка
  const attemptsUsed = data.secret_code_attempts ?? 0;
  const maxAttempts = data.secret_code_max_attempts ?? 3;
  if (attemptsUsed >= maxAttempts) {
    return NextResponse.json(
      { error: "Превышено количество попыток проверки кода" },
      { status: 403 }
    );
  }

  const verified = data.secret_code_hash === hash;

  // Инкрементируем счётчик попыток
  await admin
    .from("applications")
    .update({
      secret_code_attempts: attemptsUsed + 1,
      secret_code_used: true,
    })
    .eq("id", applicationId);

  if (!verified) {
    return NextResponse.json(
      { error: "Неверный секретный код" },
      { status: 401 }
    );
  }

  return NextResponse.json({
    verified: true,
    application: {
      id: data.id,
      status: data.status,
      nickname: data.applicant_nickname,
      server: data.servers,
      submitted_at: data.submitted_at,
    },
  });
}
