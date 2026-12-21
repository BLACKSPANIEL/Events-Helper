import { createServerClient } from "@/lib/supabase/server";
import { getSafeRedirectPath } from "@/lib/redirect";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const nextParam =
    requestUrl.searchParams.get("next") ??
    requestUrl.searchParams.get("redirectTo");
  const redirectPath = getSafeRedirectPath(nextParam);
  const loginUrl = new URL("/login?error=auth", requestUrl.origin);

  if (!code) {
    return NextResponse.redirect(loginUrl);
  }

  const supabase = createServerClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    console.error("auth callback exchange error", error.message);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.redirect(new URL(redirectPath, requestUrl.origin));
}
