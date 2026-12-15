import { NextResponse } from "next/server";
import { toggleStoryReaction } from "@/db/repositories/stories";
import { requireWriteActorContext } from "@/lib/auth-actor";
import { internalError, readJsonBody } from "@/lib/api-utils";
import { attachReaderCookie } from "@/lib/reader";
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
    const actor = await requireWriteActorContext();
    if (actor.errorResponse) return actor.errorResponse;

    const body = await readJsonBody<{ storyId?: unknown; reaction?: unknown }>(request);
    if (!body) {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }

    const storyId = Number(body.storyId);
    const reaction = body.reaction as ReactionKind;

    if (!Number.isInteger(storyId) || storyId <= 0 || !VALID_REACTIONS.has(reaction)) {
      return NextResponse.json({ error: "Invalid reaction request." }, { status: 400 });
    }

    const outcome = await toggleStoryReaction({
      storyId,
      userIdOrReaderId: actor.actorId,
      reaction,
    });
    if (outcome.status !== 200) {
      return NextResponse.json({ error: outcome.error }, { status: outcome.status });
    }

    const response = NextResponse.json({
      active: outcome.active,
      counts: outcome.counts,
    });
    return attachReaderCookie(response, actor.actorId, actor.isReaderCookieNew);
  } catch (err: unknown) {
    return internalError("POST /api/reactions", err, "Failed to save reaction.");
  }
}
