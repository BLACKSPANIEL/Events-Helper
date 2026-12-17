"use server";

import { createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { hasPermission } from "@/lib/permissions";
import type { Profile } from "@/types/database";

/** Get the current authenticated user's profile (server-side). */
export async function getCurrentProfile(): Promise<Profile | null> {
  const supabase = createServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return null;

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (profileError || !profile) return null;
  return profile as Profile;
}

/** Require authentication; throws if no session. */
export async function requireAuth(): Promise<Profile> {
  const profile = await getCurrentProfile();
  if (!profile) {
    const err: any = new Error("Unauthorized");
    err.status = 401;
    throw err;
  }
  return profile;
}

/** Require a specific permission; throws 403 if missing. */
export async function requirePermission(
  permission: string,
  ctx?: { serverId?: string; applicationId?: string }
): Promise<Profile> {
  const profile = await requireAuth();
  const ok = hasPermission(
    profile,
    permission as any,
    ctx as any
  );
  if (!ok) {
    const err: any = new Error("Forbidden");
    err.status = 403;
    throw err;
  }
  return profile;
}

/* ------------------------------------------------------------------ */
/*  Auth actions                                                      */
/* ------------------------------------------------------------------ */

export async function signInWithPassword(formData: FormData) {
  const email = formData.get("email") as string;
  const password = formData.get("password") as string;
  const supabase = createServerClient();

  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    return { error: error.message || "Ошибка входа" };
  }

  redirect("/dashboard");
}

export async function signUp(formData: FormData) {
  const email = formData.get("email") as string;
  const password = formData.get("password") as string;
  const fullName = formData.get("full_name") as string;
  const supabase = createServerClient();

  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName } },
  });
  if (error) {
    return { error: error.message || "Ошибка регистрации" };
  }

  return { success: true, message: "Проверьте почту для подтверждения" };
}

export async function signOut() {
  const supabase = createServerClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function requestPasswordReset(formData: FormData) {
  const email = formData.get("email") as string;
  const supabase = createServerClient();

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/login?reset=true`,
  });
  if (error) return { error: error.message };
  return { success: true, message: "Инструкции отправлены на почту" };
}

export async function updatePassword(formData: FormData) {
  const password = formData.get("password") as string;
  const supabase = createServerClient();

  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: error.message };
  return { success: true, message: "Пароль обновлён" };
}

export async function getSession() {
  const supabase = createServerClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return session;
}
