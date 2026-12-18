import { NextResponse } from "next/server";
import { getLastSyncInfo } from "@/db/queries";
import { internalError } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const info = await getLastSyncInfo();
    return NextResponse.json({ ok: true, service: "dear-localhost", ...info });
  } catch (err: unknown) {
    return internalError("GET /api/health", err, "Health check failed.");
  }
}
