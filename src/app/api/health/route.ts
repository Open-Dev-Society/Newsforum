import { NextResponse } from "next/server";
import { isPostgresConfigured } from "@/db/pg";
import { getLastSyncMetadata } from "@/db/repositories/community";
import { internalError } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const info = await getLastSyncMetadata();
    return NextResponse.json({
      ok: true,
      service: "dear-localhost",
      database: isPostgresConfigured() ? "supabase-postgres" : "sqlite-fallback",
      ...info,
    });
  } catch (err: unknown) {
    return internalError("GET /api/health", err, "Health check failed.");
  }
}
