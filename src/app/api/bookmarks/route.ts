import { NextResponse } from "next/server";
import { listSavedStories, toggleStoryBookmark } from "@/db/repositories/stories";
import { requireWriteActorContext, resolveReadActorId } from "@/lib/auth-actor";
import { internalError, readJsonBody } from "@/lib/api-utils";
import { attachReaderCookie } from "@/lib/reader";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const readerId = await resolveReadActorId();
    const items = await listSavedStories(readerId);
    return NextResponse.json({ items });
  } catch (err: unknown) {
    return internalError("GET /api/bookmarks", err, "Failed to load saved stories.");
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireWriteActorContext();
    if (actor.errorResponse) return actor.errorResponse;

    const body = await readJsonBody<{ storyId?: unknown }>(request);
    if (!body) {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }

    const storyId = Number(body.storyId);
    if (!Number.isInteger(storyId) || storyId <= 0) {
      return NextResponse.json({ error: "Invalid storyId." }, { status: 400 });
    }

    const outcome = await toggleStoryBookmark({
      storyId,
      userIdOrReaderId: actor.actorId,
    });
    if (outcome.status !== 200) {
      return NextResponse.json({ error: outcome.error }, { status: outcome.status });
    }

    const response = NextResponse.json({
      saved: outcome.saved,
      bookmarked: outcome.bookmarked,
    });
    return attachReaderCookie(response, actor.actorId, actor.isReaderCookieNew);
  } catch (err: unknown) {
    return internalError("POST /api/bookmarks", err, "Bookmark failed.");
  }
}
