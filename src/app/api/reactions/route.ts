import { requireMember } from "@/lib/member";
import { NextResponse } from "next/server";
import { community } from "@/db/community";
import { onNeon } from "@/db/pg/neon";
import { internalError, readJsonBody } from "@/lib/api-utils";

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
    const { member, error } = await requireMember(request);
    if (error) return error;
    const body = await readJsonBody<{ storyId?: unknown; reaction?: unknown }>(request);
    if (!body) {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }

    const storyId = Number(body.storyId);
    const reaction = body.reaction as ReactionKind;

    if (!Number.isInteger(storyId) || storyId <= 0 || !VALID_REACTIONS.has(reaction)) {
      return NextResponse.json({ error: "Invalid reaction request." }, { status: 400 });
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
          .deleteFrom("storyReactions")
          .where("readerId", "=", readerId)
          .where("storyId", "=", storyId)
          .where("reaction", "=", reaction)
          .returning("id")
          .executeTakeFirst();
        if (!removed)
          await tx
            .insertInto("storyReactions")
            .values({ readerId, storyId, reaction, createdAt: new Date().toISOString() })
            .execute();
        const fields = {
          upvote: "upvotes",
          fire: "fireCount",
          bullish: "bullishCount",
          skeptic: "skepticCount",
          mindblown: "mindblownCount",
        } as const;
        const field = fields[reaction];
        const counts = await tx
          .updateTable("stories")
          .set(field, Math.max(0, story[field] + (removed ? -1 : 1)))
          .where("id", "=", storyId)
          .returning(Object.values(fields))
          .executeTakeFirstOrThrow();
        return { active: !removed, counts };
      });
    return result
      ? NextResponse.json(result)
      : NextResponse.json({ error: "Story not found." }, { status: 404 });
  } catch (err: unknown) {
    return internalError("POST /api/reactions", err, "Failed to save reaction.");
  }
}
