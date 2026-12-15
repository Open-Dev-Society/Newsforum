import { NextResponse } from "next/server";
import { createPoll, listPolls, voteInPoll } from "@/db/repositories/community";
import { requireWriteActorContext, resolveReadActorId } from "@/lib/auth-actor";
import { internalError, readJsonBody } from "@/lib/api-utils";
import { CATEGORIES } from "@/lib/constants";
import { attachReaderCookie } from "@/lib/reader";
import type { StoryCategory } from "@/types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const readerId = await resolveReadActorId();
    const polls = await listPolls(readerId);
    return NextResponse.json({ polls });
  } catch (err: unknown) {
    return internalError("GET /api/polls", err, "Failed to load polls.");
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireWriteActorContext();
    if (actor.errorResponse) return actor.errorResponse;

    const body = await readJsonBody<{
      action?: unknown;
      question?: unknown;
      options?: unknown;
      category?: unknown;
      pollId?: unknown;
      optionIndex?: unknown;
    }>(request);
    if (!body) {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }

    if (body.action === "create") {
      const question = String(body.question ?? "").trim().slice(0, 200);
      const rawOptions = Array.isArray(body.options) ? body.options : [];
      const cleanOptions = Array.from(
        new Set(
          rawOptions
            .map((o: unknown) => String(o).trim().slice(0, 80))
            .filter(Boolean)
        )
      ).slice(0, 4);
      const category: StoryCategory = CATEGORIES.includes(body.category as StoryCategory)
        ? (body.category as StoryCategory)
        : "Tech";

      if (question.length < 8 || cleanOptions.length < 2) {
        return NextResponse.json(
          { error: "Provide a poll question (8+ chars) and 2–4 unique options." },
          { status: 400 }
        );
      }

      const created = await createPoll({
        authorId: actor.user?.id ?? null,
        question,
        category,
        options: cleanOptions,
      });

      const response = NextResponse.json({ poll: created }, { status: 201 });
      return attachReaderCookie(response, actor.actorId, actor.isReaderCookieNew);
    }

    const pollId = Number(body.pollId);
    const optionIndex = Number(body.optionIndex);
    if (
      !Number.isInteger(pollId) ||
      pollId <= 0 ||
      !Number.isInteger(optionIndex) ||
      optionIndex < 0
    ) {
      return NextResponse.json({ error: "Invalid poll vote." }, { status: 400 });
    }

    const outcome = await voteInPoll({
      pollId,
      userIdOrReaderId: actor.actorId,
      optionIndex,
    });

    if (outcome.status !== 200) {
      return NextResponse.json({ error: outcome.error }, { status: outcome.status });
    }

    const response = NextResponse.json({ poll: outcome.poll });
    return attachReaderCookie(response, actor.actorId, actor.isReaderCookieNew);
  } catch (err: unknown) {
    return internalError("POST /api/polls", err, "Failed to update poll.");
  }
}
