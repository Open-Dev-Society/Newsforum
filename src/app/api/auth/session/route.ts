import { NextResponse } from "next/server";
import { isPostgresConfigured } from "@/db/pg";
import { ensureUserProfile } from "@/db/repositories/helpers";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthenticatedUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const configured = isSupabaseConfigured();
  if (!configured) {
    return NextResponse.json({ configured: false, user: null });
  }

  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ configured: true, user: null });
  }

  let profile: Awaited<ReturnType<typeof ensureUserProfile>> | null = null;
  if (isPostgresConfigured()) {
    profile = await ensureUserProfile(user).catch(() => null);
  }

  return NextResponse.json({
    configured: true,
    user: {
      id: user.id,
      email: user.email ?? null,
      username:
        profile?.username ??
        (user.user_metadata?.preferred_username as string | undefined) ??
        (user.user_metadata?.user_name as string | undefined) ??
        user.email?.split("@")[0] ??
        "member",
      displayName:
        profile?.displayName ??
        (user.user_metadata?.full_name as string | undefined) ??
        (user.user_metadata?.name as string | undefined) ??
        null,
      avatarUrl:
        profile?.avatarUrl ??
        (user.user_metadata?.avatar_url as string | undefined) ??
        (user.user_metadata?.picture as string | undefined) ??
        null,
      reputationScore: profile?.reputationScore ?? 0,
      rankTier: profile?.rankTier ?? "Observer",
    },
  });
}
