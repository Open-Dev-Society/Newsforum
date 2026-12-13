import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import * as schema from "@/db/schema";
import { internalError, readJsonBody } from "@/lib/api-utils";
import { attachReaderCookie, getOrCreateReaderId } from "@/lib/reader";
import type { ReactionKind } from "@/types";

export const dynamic = "force-dynamic";

const VALID_REACTIONS = new Set<ReactionKind>([
  "upvote",
  "fire",
  "mindblown",
  "bullish",
  "skeptic",
]);

export async function POST(request: Request) {
  try {
    const body = await readJsonBody<{ storyId?: unknown; reaction?: unknown }>(request);
    if (!body) {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }

    const storyId = Number(body.storyId);
    const reaction = body.reaction as ReactionKind;

    if (!Number.isInteger(storyId) || storyId <= 0 || !VALID_REACTIONS.has(reaction)) {
      return NextResponse.json({ error: "Invalid reaction request." }, { status: 400 });
    }

    const { db, sqlite } = getDb();
    const storyExists = db
      .select({ id: schema.stories.id })
      .from(schema.stories)
      .where(eq(schema.stories.id, storyId))
      .get();
    if (!storyExists) {
      return NextResponse.json({ error: "Story not found." }, { status: 404 });
    }

    const { readerId, isNew } = getOrCreateReaderId();
    const result = sqlite.transaction(() => {
      const existing = db
        .select({ id: schema.storyReactions.id })
        .from(schema.storyReactions)
        .where(
          and(
            eq(schema.storyReactions.readerId, readerId),
            eq(schema.storyReactions.storyId, storyId),
            eq(schema.storyReactions.reaction, reaction)
          )
        )
        .get();

      let active: boolean;
      if (existing) {
        db.delete(schema.storyReactions).where(eq(schema.storyReactions.id, existing.id)).run();
        active = false;
      } else {
        db.insert(schema.storyReactions)
          .values({
            readerId,
            storyId,
            reaction,
            createdAt: new Date().toISOString(),
          })
          .run();
        active = true;
      }

      const delta = active ? 1 : -1;
      if (reaction === "upvote") {
        db.update(schema.stories)
          .set({ upvotes: sql`MAX(0, ${schema.stories.upvotes} + ${delta})` })
          .where(eq(schema.stories.id, storyId))
          .run();
      } else if (reaction === "fire") {
        db.update(schema.stories)
          .set({ fireCount: sql`MAX(0, ${schema.stories.fireCount} + ${delta})` })
          .where(eq(schema.stories.id, storyId))
          .run();
      } else if (reaction === "mindblown") {
        db.update(schema.stories)
          .set({ mindblownCount: sql`MAX(0, ${schema.stories.mindblownCount} + ${delta})` })
          .where(eq(schema.stories.id, storyId))
          .run();
      } else if (reaction === "skeptic") {
        db.update(schema.stories)
          .set({ skepticCount: sql`MAX(0, ${schema.stories.skepticCount} + ${delta})` })
          .where(eq(schema.stories.id, storyId))
          .run();
      } else {
        db.update(schema.stories)
          .set({ bullishCount: sql`MAX(0, ${schema.stories.bullishCount} + ${delta})` })
          .where(eq(schema.stories.id, storyId))
          .run();
      }

      const updated = db
        .select({
          upvotes: schema.stories.upvotes,
          fireCount: schema.stories.fireCount,
          mindblownCount: schema.stories.mindblownCount,
          bullishCount: schema.stories.bullishCount,
          skepticCount: schema.stories.skepticCount,
        })
        .from(schema.stories)
        .where(eq(schema.stories.id, storyId))
        .get();

      return { active, counts: updated };
    })();

    const response = NextResponse.json(result);
    return attachReaderCookie(response, readerId, isNew);
  } catch (err: unknown) {
    return internalError("POST /api/reactions", err, "Failed to save reaction.");
  }
}
