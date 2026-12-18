import { authFeatures, useBetterAuth } from "@/lib/auth/config";
import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { currentMember, localAccountsEnabled } from "@/lib/member";

export const dynamic = "force-dynamic";
export async function GET() {
  return NextResponse.json(
    {
      configured: useBetterAuth()
        ? authFeatures().available
        : isSupabaseConfigured() || (await localAccountsEnabled()),
      user: await currentMember(),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
