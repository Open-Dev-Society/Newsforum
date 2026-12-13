import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import * as schema from "@/db/schema";
import { getStoryComments } from "@/db/queries";
import { internalError, readJsonBody } from "@/lib/api-utils";
import { COMMENT_STANCES } from "@/lib/constants";
import type { CommentStance } from "@/types";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const storyId = Number(searchParams.get("storyId"));
    if (!Number.isInteger(storyId) || storyId <= 0) {
      return NextResponse.json({ error: "Invalid storyId." }, { status: 400 });
    }
    return NextResponse.json({ comments: getStoryComments(storyId) });
  } catch (err: unknown) {
    return internalError("GET /api/comments", err, "Failed to load comments.");
  }
}

export async function POST(request: Request) {
  try {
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
    const authorName = String(body.authorName ?? "").trim();
    const authorTag = String(body.authorTag ?? "Member").trim() || "Member";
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

    const { db, sqlite } = getDb();
    const storyExists = db
      .select({ id: schema.stories.id })
      .from(schema.stories)
      .where(eq(schema.stories.id, storyId))
      .get();
    if (!storyExists) {
      return NextResponse.json({ error: "Story not found." }, { status: 404 });
    }

    if (parentId !== null) {
      const parentExists = db
        .select({ id: schema.comments.id })
        .from(schema.comments)
        .where(
          and(eq(schema.comments.id, parentId), eq(schema.comments.storyId, storyId))
        )
        .get();
      if (!parentExists) {
        return NextResponse.json(
          { error: "Parent comment does not belong to this thread." },
          { status: 400 }
        );
      }
    }

    const created = sqlite.transaction(() => {
      const row = db
        .insert(schema.comments)
        .values({
          storyId,
          parentId,
          authorName: authorName.slice(0, 50),
          authorTag: authorTag.slice(0, 40),
          stance,
          body: text,
          upvotes: 1,
          createdAt: new Date().toISOString(),
        })
        .returning()
        .get();

      db.update(schema.stories)
        .set({ commentCount: sql`${schema.stories.commentCount} + 1` })
        .where(eq(schema.stories.id, storyId))
        .run();

      return row;
    })();

    return NextResponse.json({ comment: created }, { status: 201 });
  } catch (err: unknown) {
    return internalError("POST /api/comments", err, "Failed to post comment.");
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await readJsonBody<{ commentId?: unknown }>(request);
    if (!body) {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }

    const commentId = Number(body.commentId);
    if (!Number.isInteger(commentId) || commentId <= 0) {
      return NextResponse.json({ error: "Invalid commentId." }, { status: 400 });
    }

    const { db } = getDb();
    const updated = db
      .update(schema.comments)
      .set({ upvotes: sql`${schema.comments.upvotes} + 1` })
      .where(eq(schema.comments.id, commentId))
      .returning({ id: schema.comments.id, upvotes: schema.comments.upvotes })
      .get();

    if (!updated) {
      return NextResponse.json({ error: "Comment not found." }, { status: 404 });
    }
    return NextResponse.json({ comment: updated });
  } catch (err: unknown) {
    return internalError("PATCH /api/comments", err, "Failed to upvote comment.");
  }
}
