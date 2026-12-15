import { NextResponse } from "next/server";
import { getWatchlistForUser, saveWatchlistForUser } from "@/db/repositories/community";
import { requireWriteActorContext, resolveReadActorId } from "@/lib/auth-actor";
import { CATEGORIES } from "@/lib/constants";
import { internalError, readJsonBody } from "@/lib/api-utils";
import { attachReaderCookie } from "@/lib/reader";
import type { StoryCategory } from "@/types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const readerId = await resolveReadActorId();
    const watchlist = await getWatchlistForUser(readerId);
    return NextResponse.json({ watchlist });
  } catch (err: unknown) {
    return internalError("GET /api/watchlist", err, "Failed to load watchlist.");
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireWriteActorContext();
    if (actor.errorResponse) return actor.errorResponse;

    const body = await readJsonBody<{ topics?: unknown; keywords?: unknown }>(request);
    if (!body) {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }

    const rawTopics = Array.isArray(body.topics) ? body.topics : [];
    const rawKeywords = Array.isArray(body.keywords) ? body.keywords : [];

    const topics: StoryCategory[] = Array.from(
      new Set(
        rawTopics.filter((t: unknown): t is StoryCategory =>
          CATEGORIES.includes(t as StoryCategory)
        )
      )
    );
    const keywords: string[] = Array.from(
      new Set(
        rawKeywords
          .map((k: unknown) => String(k).trim())
          .filter((k: string) => k.length >= 2 && k.length <= 32)
      )
    ).slice(0, 12);

    const saved = await saveWatchlistForUser(actor.actorId, topics, keywords);

    const response = NextResponse.json({ watchlist: saved });
    return attachReaderCookie(response, actor.actorId, actor.isReaderCookieNew);
  } catch (err: unknown) {
    return internalError("POST /api/watchlist", err, "Failed to save watchlist.");
  }
}
