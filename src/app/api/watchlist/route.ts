import { NextResponse } from "next/server";
import { getWatchlist, saveWatchlist } from "@/db/queries";
import { CATEGORIES } from "@/lib/constants";
import { internalError, readJsonBody } from "@/lib/api-utils";
import {
  attachReaderCookie,
  getOrCreateReaderId,
  getReaderIdFromCookies,
} from "@/lib/reader";
import type { StoryCategory } from "@/types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const readerId = getReaderIdFromCookies();
    return NextResponse.json({ watchlist: getWatchlist(readerId) });
  } catch (err: unknown) {
    return internalError("GET /api/watchlist", err, "Failed to load watchlist.");
  }
}

export async function POST(request: Request) {
  try {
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

    const { readerId, isNew } = getOrCreateReaderId();
    const saved = saveWatchlist(readerId, topics, keywords);

    const response = NextResponse.json({ watchlist: saved });
    return attachReaderCookie(response, readerId, isNew);
  } catch (err: unknown) {
    return internalError("POST /api/watchlist", err, "Failed to save watchlist.");
  }
}
