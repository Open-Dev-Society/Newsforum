import { NextResponse } from "next/server";
import { getLastSyncMetadata } from "@/db/repositories/community";
import { listMarketSnapshots } from "@/db/repositories/markets";
import { listStories } from "@/db/repositories/stories";
import { resolveReadActorId } from "@/lib/auth-actor";
import { internalError } from "@/lib/api-utils";
import { syncLiveEverything, syncLiveIfStale } from "@/lib/live-sync";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const auto = searchParams.get("auto") === "1";
    const includeFeed = searchParams.get("includeFeed") === "1";

    let staleRes = {
      triggered: false,
      insertedStories: 0,
      updatedMarkets: 0,
      lastSyncedAt: null as string | null,
    };

    if (auto) {
      staleRes = await syncLiveIfStale(60_000);
    }

    const readerId = await resolveReadActorId();
    const [info, markets, stories] = await Promise.all([
      getLastSyncMetadata(),
      listMarketSnapshots(),
      staleRes.triggered || includeFeed
        ? listStories({ sort: "trending", limit: 350, readerId })
        : Promise.resolve(undefined),
    ]);

    return NextResponse.json({
      ok: true,
      ...info,
      triggered: staleRes.triggered,
      insertedStories: staleRes.insertedStories,
      updatedMarkets: staleRes.updatedMarkets,
      markets,
      ...(stories ? { stories } : {}),
    });
  } catch (err: unknown) {
    return internalError("GET /api/sync", err, "Failed to read live sync status.");
  }
}

export async function POST() {
  try {
    const result = await syncLiveEverything();
    const readerId = await resolveReadActorId();
    const [stories, markets] = await Promise.all([
      listStories({ sort: "trending", limit: 350, readerId }),
      listMarketSnapshots(),
    ]);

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
