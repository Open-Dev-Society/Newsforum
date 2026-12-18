import { authFeatures, useBetterAuth } from "@/lib/auth/config";
import { cookies } from "next/headers";
import { getDb } from "@/db";
import { localAccountsEnabled, sessionCookie, digest, sameOrigin } from "@/lib/member";
import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return new NextResponse(null, { status: 403 });
  if (useBetterAuth()) {
    if (!authFeatures().available) return new Response(null, { status: 503 });
    const { getAuth } = await import("@/lib/auth/server");
    return getAuth().api.signOut({ headers: request.headers, asResponse: true });
  }
  if ((await localAccountsEnabled())) {
    const token = (await cookies()).get(sessionCookie)?.value;
    if (token)
      getDb().sqlite.prepare("DELETE FROM dev_sessions WHERE digest = ?").run(digest(token));
    const response = NextResponse.json({ ok: true });
    response.cookies.delete(sessionCookie);
    return response;
  }
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ ok: true });
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to sign out." }, { status: 500 });
  }
}
