import { NextResponse } from "next/server";
import { getMarketSnapshots } from "@/db/queries";
import { syncLiveMarketsIfStale } from "@/lib/live-sync";
import { internalError } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await syncLiveMarketsIfStale(120_000);
    const markets = getMarketSnapshots();
    return NextResponse.json({ markets });
  } catch (err: unknown) {
    return internalError("GET /api/markets", err, "Failed to load market quotes.");
  }
}
