import { NextResponse } from "next/server";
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

  return NextResponse.json({
    configured: true,
    user: {
      id: user.id,
      email: user.email ?? null,
      username:
        (user.user_metadata?.preferred_username as string | undefined) ??
        (user.user_metadata?.user_name as string | undefined) ??
        user.email?.split("@")[0] ??
        "member",
    },
  });
}
