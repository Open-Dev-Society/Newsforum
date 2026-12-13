import { NextResponse } from "next/server";
import { isSafeInternalRedirect, isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const nextPath = isSafeInternalRedirect(searchParams.get("next"));

  if (!isSupabaseConfigured() || !code) {
    return NextResponse.redirect(`${origin}/login?error=auth_callback_unavailable`);
  }

  try {
    const supabase = createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      return NextResponse.redirect(`${origin}/login?error=auth_exchange_failed`);
    }
    return NextResponse.redirect(`${origin}${nextPath}`);
  } catch {
    return NextResponse.redirect(`${origin}/login?error=auth_callback_error`);
  }
}
