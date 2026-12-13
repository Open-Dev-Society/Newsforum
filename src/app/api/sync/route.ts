import { NextResponse } from "next/server";
import { syncLiveEverything } from "@/lib/live-sync";
import { getMarketSnapshots, getStories } from "@/db/queries";
import { internalError } from "@/lib/api-utils";
import { getReaderIdFromCookies } from "@/lib/reader";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const result = await syncLiveEverything();
    const readerId = getReaderIdFromCookies();
    const stories = getStories({ sort: "latest", limit: 40, readerId });
    const markets = getMarketSnapshots();

    return NextResponse.json({
      ok: true,
      ...result,
      stories,
      markets,
      syncedAt: new Date().toISOString(),
    });
  } catch (err: unknown) {
    return internalError("POST /api/sync", err, "Live sync failed.");
  }
}
