import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import { getDb } from "@/db";
import * as sqliteSchema from "@/db/schema";
import {
  getRecentForumHighlights as getSqliteHighlights,
  getStoryComments as getSqliteComments,
  getTopCommentPreviews as getSqlitePreviews,
  type CommentPreview,
} from "@/db/queries";
import { getPgDb } from "@/db/pg";
import * as pgSchema from "@/db/pg/schema";
import type { CommentNode, CommentStance, StoryCategory } from "@/types";
import { awardReputation, isPostgresActive, topicNameFromSlug } from "./helpers";

export async function listStoryComments(storyId: number): Promise<CommentNode[]> {
  if (!isPostgresActive()) {
    return getSqliteComments(storyId);
  }

  const { db } = getPgDb();
  const rows = await db
    .select()
    .from(pgSchema.comments)
    .where(
      and(eq(pgSchema.comments.postId, storyId), eq(pgSchema.comments.isDeleted, false))
    )
    .orderBy(asc(pgSchema.comments.createdAt));

  const map = new Map<number, CommentNode>();
  const roots: CommentNode[] = [];

  for (const r of rows) {
    map.set(r.id, {
      id: r.id,
      storyId: r.postId,
      parentId: r.parentCommentId ?? null,
      authorName: r.authorName,
      authorTag: r.authorTag,
      stance: (r.stance as CommentStance) || "Member",
      body: r.body,
      upvotes: r.upvoteCount,
      createdAt:
        r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt),
      replies: [],
    });
  }

  for (const node of Array.from(map.values())) {
    if (node.parentId && map.has(node.parentId)) {
      map.get(node.parentId)!.replies.push(node);
    } else {
      roots.push(node);
    }
  }

  return roots;
}

export async function listRecentForumHighlights(limit = 6): Promise<
  Array<{
    commentId: number;
    authorName: string;
    authorTag: string;
    stance: CommentStance;
    body: string;
    upvotes: number;
    createdAt: string;
    storyTitle: string;
    storySlug: string;
    category: StoryCategory;
  }>
> {
  if (!isPostgresActive()) {
    return getSqliteHighlights(limit);
  }

  const { db } = getPgDb();
  const rows = await db
    .select({
      comment: pgSchema.comments,
      postTitle: pgSchema.posts.title,
      postSlug: pgSchema.posts.slug,
      topicSlug: pgSchema.topics.slug,
    })
    .from(pgSchema.comments)
    .innerJoin(pgSchema.posts, eq(pgSchema.comments.postId, pgSchema.posts.id))
    .innerJoin(pgSchema.topics, eq(pgSchema.posts.topicId, pgSchema.topics.id))
    .where(
      and(
        eq(pgSchema.comments.isDeleted, false),
        eq(pgSchema.posts.status, "published"),
        isNull(pgSchema.posts.deletedAt)
      )
    )
    .orderBy(desc(pgSchema.comments.upvoteCount), desc(pgSchema.comments.createdAt))
    .limit(limit);

  return rows.map((r) => ({
    commentId: r.comment.id,
    authorName: r.comment.authorName,
    authorTag: r.comment.authorTag,
    stance: (r.comment.stance as CommentStance) || "Member",
    body: r.comment.body,
    upvotes: r.comment.upvoteCount,
    createdAt:
      r.comment.createdAt instanceof Date
        ? r.comment.createdAt.toISOString()
        : String(r.comment.createdAt),
    storyTitle: r.postTitle,
    storySlug: r.postSlug,
    category: topicNameFromSlug(r.topicSlug),
  }));
}

export async function listTopCommentPreviews(): Promise<Record<number, CommentPreview>> {
  if (!isPostgresActive()) {
    return getSqlitePreviews();
  }

  const { db } = getPgDb();
  const rows = await db
    .select()
    .from(pgSchema.comments)
    .where(eq(pgSchema.comments.isDeleted, false))
    .orderBy(desc(pgSchema.comments.upvoteCount), desc(pgSchema.comments.createdAt))
    .limit(200);

  const previews: Record<number, CommentPreview> = {};
  for (const r of rows) {
    if (previews[r.postId]) continue;
    previews[r.postId] = {
      commentId: r.id,
      storyId: r.postId,
      authorName: r.authorName,
      authorTag: r.authorTag,
      stance: (r.stance as CommentStance) || "Member",
      body: r.body,
      upvotes: r.upvoteCount,
      createdAt:
        r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt),
    };
  }
  return previews;
}

export async function createComment(params: {
  storyId: number;
  parentId: number | null;
  authorId?: string | null;
  authorName: string;
  authorTag: string;
  stance: CommentStance;
  body: string;
}): Promise<
  | { status: 201; comment: CommentNode }
  | { status: 400 | 404; error: string }
> {
  if (!isPostgresActive()) {
    const { db, sqlite } = getDb();
    const storyExists = db
      .select({ id: sqliteSchema.stories.id })
      .from(sqliteSchema.stories)
      .where(eq(sqliteSchema.stories.id, params.storyId))
      .get();
    if (!storyExists) return { status: 404, error: "Story not found." };

    if (params.parentId !== null) {
      const parentExists = db
        .select({ id: sqliteSchema.comments.id })
        .from(sqliteSchema.comments)
        .where(
          and(
            eq(sqliteSchema.comments.id, params.parentId),
            eq(sqliteSchema.comments.storyId, params.storyId)
          )
        )
        .get();
      if (!parentExists) {
        return { status: 400, error: "Parent comment does not belong to this thread." };
      }
    }

    const created = sqlite.transaction(() => {
      const row = db
        .insert(sqliteSchema.comments)
        .values({
          storyId: params.storyId,
          parentId: params.parentId,
          authorName: params.authorName,
          authorTag: params.authorTag,
          stance: params.stance,
          body: params.body,
          upvotes: 1,
          createdAt: new Date().toISOString(),
        })
        .returning()
        .get();

      db.update(sqliteSchema.stories)
        .set({ commentCount: sql`${sqliteSchema.stories.commentCount} + 1` })
        .where(eq(sqliteSchema.stories.id, params.storyId))
        .run();

      return row;
    })();

    return {
      status: 201,
      comment: {
        id: created.id,
        storyId: created.storyId,
        parentId: created.parentId ?? null,
        authorName: created.authorName,
        authorTag: created.authorTag,
        stance: (created.stance as CommentStance) || "Member",
        body: created.body,
        upvotes: created.upvotes,
        createdAt: created.createdAt,
        replies: [],
      },
    };
  }

  const { db } = getPgDb();
  const postRows = await db
    .select({ id: pgSchema.posts.id })
    .from(pgSchema.posts)
    .where(and(eq(pgSchema.posts.id, params.storyId), isNull(pgSchema.posts.deletedAt)))
    .limit(1);
  if (!postRows[0]) return { status: 404, error: "Story not found." };

  if (params.parentId !== null) {
    const parentRows = await db
      .select({ id: pgSchema.comments.id })
      .from(pgSchema.comments)
      .where(
        and(
          eq(pgSchema.comments.id, params.parentId),
          eq(pgSchema.comments.postId, params.storyId)
        )
      )
      .limit(1);
    if (!parentRows[0]) {
      return { status: 400, error: "Parent comment does not belong to this thread." };
    }
  }

  const inserted = await db
    .insert(pgSchema.comments)
    .values({
      postId: params.storyId,
      parentCommentId: params.parentId,
      authorId: params.authorId ?? null,
      authorName: params.authorName,
      authorTag: params.authorTag,
      stance: params.stance,
      body: params.body,
      upvoteCount: 1,
      voteScore: 1,
    })
    .returning();

  await db
    .update(pgSchema.posts)
    .set({ commentCount: sql`${pgSchema.posts.commentCount} + 1` })
    .where(eq(pgSchema.posts.id, params.storyId));

  const row = inserted[0];
  return {
    status: 201,
    comment: {
      id: row.id,
      storyId: row.postId,
      parentId: row.parentCommentId ?? null,
      authorName: row.authorName,
      authorTag: row.authorTag,
      stance: (row.stance as CommentStance) || "Member",
      body: row.body,
      upvotes: row.upvoteCount,
      createdAt:
        row.createdAt instanceof Date
          ? row.createdAt.toISOString()
          : String(row.createdAt),
      replies: [],
    },
  };
}

export async function upvoteComment(params: {
  commentId: number;
  userId?: string | null;
}): Promise<
  | { status: 200; commentId: number; upvotes: number; active: boolean }
  | { status: 404; error: string }
> {
  if (!isPostgresActive()) {
    const { db } = getDb();
    const updated = db
      .update(sqliteSchema.comments)
      .set({ upvotes: sql`${sqliteSchema.comments.upvotes} + 1` })
      .where(eq(sqliteSchema.comments.id, params.commentId))
      .returning({ id: sqliteSchema.comments.id, upvotes: sqliteSchema.comments.upvotes })
      .get();

    if (!updated) return { status: 404, error: "Comment not found." };
    return { status: 200, commentId: updated.id, upvotes: updated.upvotes, active: true };
  }

  const { db } = getPgDb();
  const rows = await db
    .select()
    .from(pgSchema.comments)
    .where(
      and(eq(pgSchema.comments.id, params.commentId), eq(pgSchema.comments.isDeleted, false))
    )
    .limit(1);

  const comment = rows[0];
  if (!comment) return { status: 404, error: "Comment not found." };

  let active = true;
  if (params.userId) {
    const existing = await db
      .select()
      .from(pgSchema.commentVotes)
      .where(
        and(
          eq(pgSchema.commentVotes.commentId, params.commentId),
          eq(pgSchema.commentVotes.userId, params.userId)
        )
      )
      .limit(1);

    if (existing[0]) {
      await db
        .delete(pgSchema.commentVotes)
        .where(eq(pgSchema.commentVotes.id, existing[0].id));
      active = false;
    } else {
      await db.insert(pgSchema.commentVotes).values({
        commentId: params.commentId,
        userId: params.userId,
        value: 1,
      });
      active = true;
    }
  }

  const delta = active ? 1 : -1;
  const updated = await db
    .update(pgSchema.comments)
    .set({
      upvoteCount: sql`GREATEST(0, ${pgSchema.comments.upvoteCount} + ${delta})`,
      voteScore: sql`${pgSchema.comments.voteScore} + ${delta}`,
    })
    .where(eq(pgSchema.comments.id, params.commentId))
    .returning({
      id: pgSchema.comments.id,
      upvoteCount: pgSchema.comments.upvoteCount,
    });

  if (params.userId) {
    await awardReputation({
      recipientUserId: comment.authorId,
      actorUserId: params.userId,
      eventType: active ? "comment_upvoted" : "comment_upvote_removed",
      targetType: "comment",
      targetId: params.commentId,
      delta: active ? 2 : -2,
      idempotencyKey: `comment-upvote:${params.commentId}:${params.userId}:${active ? "on" : "off"}:${Date.now()}`,
    });
  }

  return {
    status: 200,
    commentId: params.commentId,
    upvotes: updated[0]?.upvoteCount ?? comment.upvoteCount,
    active,
  };
}
