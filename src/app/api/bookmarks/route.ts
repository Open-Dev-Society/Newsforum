import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import * as schema from "@/db/schema";
import { getSavedStories } from "@/db/queries";
import { internalError, readJsonBody } from "@/lib/api-utils";
import {
  attachReaderCookie,
  getOrCreateReaderId,
  getReaderIdFromCookies,
} from "@/lib/reader";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const readerId = getReaderIdFromCookies();
    return NextResponse.json({ items: getSavedStories(readerId) });
  } catch (err: unknown) {
    return internalError("GET /api/bookmarks", err, "Failed to load saved stories.");
  }
}

export async function POST(request: Request) {
  try {
    const body = await readJsonBody<{ storyId?: unknown }>(request);
    if (!body) {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }

    const storyId = Number(body.storyId);
    if (!Number.isInteger(storyId) || storyId <= 0) {
      return NextResponse.json({ error: "Invalid storyId." }, { status: 400 });
    }

    const { db } = getDb();
    const storyExists = db
      .select({ id: schema.stories.id })
      .from(schema.stories)
      .where(eq(schema.stories.id, storyId))
      .get();
    if (!storyExists) {
      return NextResponse.json({ error: "Story not found." }, { status: 404 });
    }

    const { readerId, isNew } = getOrCreateReaderId();
    const existing = db
      .select({ id: schema.bookmarks.id })
      .from(schema.bookmarks)
      .where(and(eq(schema.bookmarks.readerId, readerId), eq(schema.bookmarks.storyId, storyId)))
      .get();

    let saved: boolean;
    if (existing) {
      db.delete(schema.bookmarks).where(eq(schema.bookmarks.id, existing.id)).run();
      saved = false;
    } else {
      db.insert(schema.bookmarks)
        .values({ readerId, storyId, createdAt: new Date().toISOString() })
        .run();
      saved = true;
    }

    const response = NextResponse.json({ saved, bookmarked: saved });
    return attachReaderCookie(response, readerId, isNew);
  } catch (err: unknown) {
    return internalError("POST /api/bookmarks", err, "Bookmark failed.");
  }
}
