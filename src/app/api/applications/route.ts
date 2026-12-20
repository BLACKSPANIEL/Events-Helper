import { NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";
import { z } from "zod";
import { createDraftApplication } from "@/services/applications";

const ApplicationSchema = z.object({
  serverId: z.string().trim().min(2).max(64),
  applicantNickname: z.string().trim().min(2, "Ник слишком короткий").max(64),
  applicantStaticId: z.string().trim().regex(/^\d{3,8}$/, "Статик-ID должен содержать от 3 до 8 цифр"),
  applicantDiscord: z.string().trim().min(1, "Укажите Discord").max(128),
  applicantAge: z
    .string()
    .refine((v) => {
      const n = Number(v);
      return Number.isInteger(n) && n >= 18 && n <= 99;
    }, "Возраст должен быть от 18 до 99"),
  honeypot: z.string().max(0, "Honeypot must be empty").optional(),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Неверный JSON" }, { status: 400 });
  }

  const parsed = ApplicationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Ошибка валидации", issues: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  if (parsed.data.honeypot) {
    return NextResponse.json({ error: "Ошибка валидации" }, { status: 400 });
  }

  // Authenticate via session cookie (server client).
  const supabase = createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Требуется авторизация" }, { status: 401 });
  }

  const { serverId, applicantNickname, applicantStaticId, applicantDiscord, applicantAge } =
    parsed.data;

  const formData = new FormData();
  formData.append("serverId", serverId);
  formData.append("applicantNickname", applicantNickname);
  formData.append("applicantStaticId", applicantStaticId);
  formData.append("applicantDiscord", applicantDiscord);
  formData.append("applicantAge", applicantAge);

  // Single validation/creation/rate-limit path shared with the web form.
  const result: any = await createDraftApplication(formData);

  if (result?.error) {
    if (typeof result.retryAfter === "number") {
      return NextResponse.json(
        { error: result.error, retryAfter: result.retryAfter },
        { status: 429 }
      );
    }
    return NextResponse.json(
      { error: result.error, issues: result.issues },
      { status: 400 }
    );
  }

  return NextResponse.json({
    success: true,
    applicationId: result.application.id,
    publicNumber: result.publicNumber,
  });
}
