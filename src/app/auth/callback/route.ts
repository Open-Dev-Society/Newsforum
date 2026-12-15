import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { isPostgresConfigured } from "@/db/pg";
import { ensureUserProfile } from "@/db/repositories/helpers";
import {
  getSupabasePublicConfig,
  isSafeInternalRedirect,
} from "@/lib/supabase/config";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const oauthError = searchParams.get("error_description") || searchParams.get("error");
  const nextPath = isSafeInternalRedirect(searchParams.get("next"));

  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto") || "https";
  const baseOrigin =
    forwardedHost && process.env.NODE_ENV !== "development"
      ? `${forwardedProto}://${forwardedHost}`
      : origin;

  if (oauthError) {
    return NextResponse.redirect(
      `${baseOrigin}/login?error_description=${encodeURIComponent(oauthError)}`
    );
  }

  const { url, anonKey, configured } = getSupabasePublicConfig();
  if (!configured || !code) {
    return NextResponse.redirect(`${baseOrigin}/login?error=auth_callback_unavailable`);
  }

  const redirectResponse = NextResponse.redirect(`${baseOrigin}${nextPath}`);

  try {
    const supabase = createServerClient(url, anonKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            redirectResponse.cookies.set(name, value, options);
          });
        },
      },
    });

    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error || !data.user) {
      return NextResponse.redirect(`${baseOrigin}/login?error=auth_exchange_failed`);
    }

    if (isPostgresConfigured()) {
      await ensureUserProfile(data.user).catch(() => undefined);
    }

    return redirectResponse;
  } catch {
    return NextResponse.redirect(`${baseOrigin}/login?error=auth_callback_error`);
  }
}
