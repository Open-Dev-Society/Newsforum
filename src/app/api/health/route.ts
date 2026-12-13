import { NextResponse } from "next/server";
import { getLastSyncInfo } from "@/db/queries";
import { internalError } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const info = getLastSyncInfo();
    return NextResponse.json({ ok: true, service: "kyber", ...info });
  } catch (err: unknown) {
    return internalError("GET /api/health", err, "Health check failed.");
  }
}
