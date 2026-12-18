import { requireMember } from "@/lib/member";
import { NextResponse } from "next/server";
import { community } from "@/db/community";
import { onNeon } from "@/db/pg/neon";
import { getSavedStories } from "@/db/queries";
import { internalError, readJsonBody } from "@/lib/api-utils";
import { getReaderIdFromCookies } from "@/lib/reader";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const readerId = await getReaderIdFromCookies();
    return NextResponse.json({ items: await getSavedStories(readerId) });
  } catch (err: unknown) {
    return internalError("GET /api/bookmarks", err, "Failed to load saved stories.");
  }
}

export async function POST(request: Request) {
  try {
    const { member, error } = await requireMember(request);
    if (error) return error;
    const body = await readJsonBody<{ storyId?: unknown }>(request);
    if (!body) {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }

    const storyId = Number(body.storyId);
    if (!Number.isInteger(storyId) || storyId <= 0) {
      return NextResponse.json({ error: "Invalid storyId." }, { status: 400 });
    }

    const readerId = "member:" + member.id;
    const result = await community()
      .transaction()
      .execute(async (tx) => {
        const story = await tx
          .selectFrom("stories")
          .selectAll()
          .where("id", "=", storyId)
          .$if(onNeon(), (q) => q.forUpdate())
          .executeTakeFirst();
        if (!story) return null;
        const removed = await tx
          .deleteFrom("bookmarks")
          .where("readerId", "=", readerId)
          .where("storyId", "=", storyId)
          .returning("id")
          .executeTakeFirst();
        if (!removed)
          await tx
            .insertInto("bookmarks")
            .values({ readerId, storyId, createdAt: new Date().toISOString() })
            .execute();
        return { saved: !removed, bookmarked: !removed };
      });
    return result
      ? NextResponse.json(result)
      : NextResponse.json({ error: "Story not found." }, { status: 404 });
  } catch (err: unknown) {
    return internalError("POST /api/bookmarks", err, "Bookmark failed.");
  }
}
