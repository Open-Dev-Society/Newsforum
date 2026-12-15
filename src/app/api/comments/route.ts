import { NextResponse } from "next/server";
import {
  createComment,
  listStoryComments,
  upvoteComment,
} from "@/db/repositories/comments";
import { requireWriteActorContext } from "@/lib/auth-actor";
import { internalError, readJsonBody } from "@/lib/api-utils";
import { COMMENT_STANCES } from "@/lib/constants";
import { attachReaderCookie } from "@/lib/reader";
import type { CommentStance } from "@/types";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const storyId = Number(searchParams.get("storyId"));
    if (!Number.isInteger(storyId) || storyId <= 0) {
      return NextResponse.json({ error: "Invalid storyId." }, { status: 400 });
    }
    const comments = await listStoryComments(storyId);
    return NextResponse.json({ comments });
  } catch (err: unknown) {
    return internalError("GET /api/comments", err, "Failed to load comments.");
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireWriteActorContext();
    if (actor.errorResponse) return actor.errorResponse;

    const body = await readJsonBody<{
      storyId?: unknown;
      parentId?: unknown;
      authorName?: unknown;
      authorTag?: unknown;
      stance?: unknown;
      body?: unknown;
    }>(request);
    if (!body) {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }

    const storyId = Number(body.storyId);
    const rawParent = body.parentId;
    const parentId =
      rawParent === null || rawParent === undefined || rawParent === ""
        ? null
        : Number(rawParent);

    const fallbackName =
      actor.profile?.displayName || actor.profile?.username || "";
    const authorName = (String(body.authorName ?? "").trim() || fallbackName).slice(0, 50);
    const authorTag = (
      String(body.authorTag ?? "").trim() ||
      actor.profile?.rankTier ||
      "Member"
    ).slice(0, 40);
    const stance: CommentStance = COMMENT_STANCES.includes(body.stance as CommentStance)
      ? (body.stance as CommentStance)
      : "Builder";
    const text = String(body.body ?? "").trim();

    if (!Number.isInteger(storyId) || storyId <= 0) {
      return NextResponse.json({ error: "Invalid story." }, { status: 400 });
    }
    if (parentId !== null && (!Number.isInteger(parentId) || parentId <= 0)) {
      return NextResponse.json({ error: "Invalid parent comment." }, { status: 400 });
    }
    if (authorName.length < 2) {
      return NextResponse.json({ error: "Enter your name (2+ characters)." }, { status: 400 });
    }
    if (text.length < 3 || text.length > 3000) {
      return NextResponse.json({ error: "Comment must be 3–3000 characters." }, { status: 400 });
    }

    const outcome = await createComment({
      storyId,
      parentId,
      authorId: actor.user?.id ?? null,
      authorName,
      authorTag,
      stance,
      body: text,
    });

    if (outcome.status !== 201) {
      return NextResponse.json({ error: outcome.error }, { status: outcome.status });
    }

    const response = NextResponse.json({ comment: outcome.comment }, { status: 201 });
    return attachReaderCookie(response, actor.actorId, actor.isReaderCookieNew);
  } catch (err: unknown) {
    return internalError("POST /api/comments", err, "Failed to post comment.");
  }
}

export async function PATCH(request: Request) {
  try {
    const actor = await requireWriteActorContext();
    if (actor.errorResponse) return actor.errorResponse;

    const body = await readJsonBody<{ commentId?: unknown }>(request);
    if (!body) {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }

    const commentId = Number(body.commentId);
    if (!Number.isInteger(commentId) || commentId <= 0) {
      return NextResponse.json({ error: "Invalid commentId." }, { status: 400 });
    }

    const outcome = await upvoteComment({
      commentId,
      userId: actor.user?.id ?? null,
    });
    if (outcome.status !== 200) {
      return NextResponse.json({ error: outcome.error }, { status: outcome.status });
    }

    const response = NextResponse.json({
      comment: { id: outcome.commentId, upvotes: outcome.upvotes },
      active: outcome.active,
    });
    return attachReaderCookie(response, actor.actorId, actor.isReaderCookieNew);
  } catch (err: unknown) {
    return internalError("PATCH /api/comments", err, "Failed to upvote comment.");
  }
}
