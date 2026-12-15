import { NextResponse } from "next/server";
import { listMarketSnapshots } from "@/db/repositories/markets";
import { syncLiveMarketsIfStale } from "@/lib/live-sync";
import { internalError } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await syncLiveMarketsIfStale(120_000);
    const markets = await listMarketSnapshots();
    return NextResponse.json({ markets });
  } catch (err: unknown) {
    return internalError("GET /api/markets", err, "Failed to load market quotes.");
  }
}
