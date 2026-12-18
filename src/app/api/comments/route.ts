import { requireMember } from "@/lib/member";
import { NextResponse } from "next/server";
import { community } from "@/db/community";
import { onNeon } from "@/db/pg/neon";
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
    return NextResponse.json({ comments: await getStoryComments(storyId) });
  } catch (err: unknown) {
    return internalError("GET /api/comments", err, "Failed to load comments.");
  }
}

export async function POST(request: Request) {
  try {
    const { member, error } = await requireMember(request);
    if (error) return error;
    const body = await readJsonBody<{
      storyId?: unknown;
      parentId?: unknown;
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
      rawParent === null || rawParent === undefined || rawParent === "" ? null : Number(rawParent);
    const authorName = member.username;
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
    if (text.length < 3 || text.length > 3000) {
      return NextResponse.json({ error: "Comment must be 3–3000 characters." }, { status: 400 });
    }

    const db = community();
    const storyExists = await db
      .selectFrom("stories")
      .select("id")
      .where("id", "=", storyId)
      .executeTakeFirst();
    if (!storyExists) {
      return NextResponse.json({ error: "Story not found." }, { status: 404 });
    }

    if (parentId !== null) {
      const parentExists = await db
        .selectFrom("comments")
        .select("id")
        .where("id", "=", parentId)
        .where("storyId", "=", storyId)
        .executeTakeFirst();
      if (!parentExists) {
        return NextResponse.json(
          { error: "Parent comment does not belong to this thread." },
          { status: 400 },
        );
      }
    }

    const created = await db.transaction().execute(async (db) => {
      const row = await db
        .insertInto("comments")
        .values({
          storyId,
          parentId,
          memberId: member.id,
          authorName: authorName.slice(0, 50),
          authorTag: authorTag.slice(0, 40),
          stance,
          body: text,
          upvotes: 1,
          createdAt: new Date().toISOString(),
        })
        .returningAll()
        .executeTakeFirstOrThrow();

      await db
        .updateTable("stories")
        .set((eb) => ({ commentCount: eb("commentCount", "+", 1) }))
        .where("id", "=", storyId)
        .execute();
      return row;
    });

    return NextResponse.json({ comment: { ...created, memberId: undefined } }, { status: 201 });
  } catch (err: unknown) {
    return internalError("POST /api/comments", err, "Failed to post comment.");
  }
}

export async function PATCH(request: Request) {
  try {
    const { member, error } = await requireMember(request);
    if (error) return error;
    const body = await readJsonBody<{ commentId?: unknown }>(request);
    if (!body) {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }

    const commentId = Number(body.commentId);
    if (!Number.isInteger(commentId) || commentId <= 0) {
      return NextResponse.json({ error: "Invalid commentId." }, { status: 400 });
    }

    const updated = await community()
      .transaction()
      .execute(async (tx) => {
        const row = await tx
          .selectFrom("comments")
          .select(["id", "upvotes"])
          .where("id", "=", commentId)
          .$if(onNeon(), (q) => q.forUpdate())
          .executeTakeFirst();
        if (!row) return null;
        const vote = await tx
          .insertInto("commentVotes")
          .values({ memberId: member.id, commentId })
          .onConflict((c) => c.doNothing())
          .returning("memberId")
          .executeTakeFirst();
        if (!vote) return row;
        return tx
          .updateTable("comments")
          .set({ upvotes: row.upvotes + 1 })
          .where("id", "=", commentId)
          .returning(["id", "upvotes"])
          .executeTakeFirst();
      });
    if (!updated) {
      return NextResponse.json({ error: "Comment not found." }, { status: 404 });
    }
    return NextResponse.json({ comment: updated });
  } catch (err: unknown) {
    return internalError("PATCH /api/comments", err, "Failed to upvote comment.");
  }
}
