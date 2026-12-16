import { and, desc, eq, ilike, inArray, isNull, like, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import * as sqliteSchema from "@/db/schema";
import {
  getSavedStories as getSqliteSavedStories,
  getStories as getSqliteStories,
  getStoryBySlug as getSqliteStoryBySlug,
} from "@/db/queries";
import { getPgDb } from "@/db/pg";
import * as pgSchema from "@/db/pg/schema";
import { CATEGORY_STYLE } from "@/lib/constants";
import { extractDomain, slugify } from "@/lib/utils";
import type {
  CoverVariant,
  ReactionKind,
  RepoStats,
  ScienceDiscipline,
  StoryCategory,
  StoryRecord,
} from "@/types";
import {
  awardReputation,
  computeHotScore,
  isPostgresActive,
  mapPgPostToStoryRecord,
  resolveTopicId,
  toTopicSlug,
} from "./helpers";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function loadPgUserEngagement(
  userId: string | undefined,
  postIds: number[]
): Promise<{
  reactionsByPost: Map<number, ReactionKind[]>;
  bookmarkedSet: Set<number>;
}> {
  const reactionsByPost = new Map<number, ReactionKind[]>();
  const bookmarkedSet = new Set<number>();
  if (!userId || !UUID_RE.test(userId) || postIds.length === 0) {
    return { reactionsByPost, bookmarkedSet };
  }

  const { db } = getPgDb();
  const [votes, reactions, bookmarks] = await Promise.all([
    db
      .select({ postId: pgSchema.postVotes.postId, value: pgSchema.postVotes.value })
      .from(pgSchema.postVotes)
      .where(
        and(
          eq(pgSchema.postVotes.userId, userId),
          inArray(pgSchema.postVotes.postId, postIds)
        )
      ),
    db
      .select({
        postId: pgSchema.postReactions.postId,
        reaction: pgSchema.postReactions.reaction,
      })
      .from(pgSchema.postReactions)
      .where(
        and(
          eq(pgSchema.postReactions.userId, userId),
          inArray(pgSchema.postReactions.postId, postIds)
        )
      ),
    db
      .select({ postId: pgSchema.bookmarks.postId })
      .from(pgSchema.bookmarks)
      .where(
        and(
          eq(pgSchema.bookmarks.userId, userId),
          inArray(pgSchema.bookmarks.postId, postIds)
        )
      ),
  ]);

  for (const v of votes) {
    if (v.value === 1) {
      const arr = reactionsByPost.get(v.postId) ?? [];
      arr.push("upvote");
      reactionsByPost.set(v.postId, arr);
    }
  }
  for (const r of reactions) {
    const arr = reactionsByPost.get(r.postId) ?? [];
    arr.push(r.reaction as ReactionKind);
    reactionsByPost.set(r.postId, arr);
  }
  for (const b of bookmarks) {
    bookmarkedSet.add(b.postId);
  }

  return { reactionsByPost, bookmarkedSet };
}

export async function listStories(options?: {
  category?: string;
  discipline?: ScienceDiscipline;
  source?: string;
  sort?: "trending" | "latest" | "discussed" | "signal" | "top";
  query?: string;
  limit?: number;
  readerId?: string;
}): Promise<StoryRecord[]> {
  if (!isPostgresActive()) {
    return getSqliteStories(options);
  }

  const { db } = getPgDb();
  const conditions = [
    eq(pgSchema.posts.status, "published"),
    isNull(pgSchema.posts.deletedAt),
  ];

  if (options?.category && options.category !== "All" && options.category !== "Trending") {
    conditions.push(eq(pgSchema.topics.slug, toTopicSlug(options.category)));
  }
  if (options?.discipline) {
    conditions.push(
      sql`${pgSchema.posts.repoStatsJson}->>'scienceDiscipline' = ${options.discipline}`
    );
  }
  if (options?.source && options.source !== "All") {
    conditions.push(eq(pgSchema.posts.sourceName, options.source));
  }
  if (options?.query && options.query.trim()) {
    const q = `%${options.query.trim()}%`;
    conditions.push(
      or(
        ilike(pgSchema.posts.title, q),
        ilike(pgSchema.posts.summary, q),
        ilike(pgSchema.posts.sourceName, q),
        ilike(pgSchema.topics.name, q)
      )!
    );
  }

  const orderBy =
    options?.sort === "latest"
      ? desc(pgSchema.posts.publishedAt)
      : options?.sort === "discussed"
      ? desc(pgSchema.posts.commentCount)
      : options?.sort === "signal"
      ? desc(pgSchema.posts.signalScore)
      : options?.sort === "top"
      ? desc(pgSchema.posts.upvoteCount)
      : desc(pgSchema.posts.hotScore);

  const rows = await db
    .select({
      post: pgSchema.posts,
      topicSlug: pgSchema.topics.slug,
    })
    .from(pgSchema.posts)
    .innerJoin(pgSchema.topics, eq(pgSchema.posts.topicId, pgSchema.topics.id))
    .where(and(...conditions))
    .orderBy(orderBy, desc(pgSchema.posts.upvoteCount), desc(pgSchema.posts.publishedAt))
    .limit(options?.limit ?? 80);

  const { reactionsByPost, bookmarkedSet } = await loadPgUserEngagement(
    options?.readerId,
    rows.map((r) => r.post.id)
  );

  return rows.map((r) =>
    mapPgPostToStoryRecord(
      r.post,
      r.topicSlug,
      reactionsByPost.get(r.post.id) ?? [],
      bookmarkedSet.has(r.post.id)
    )
  );
}

export async function findStoryBySlug(
  slug: string,
  readerId?: string
): Promise<StoryRecord | null> {
  if (!isPostgresActive()) {
    const exact = getSqliteStoryBySlug(slug, readerId);
    if (exact) return exact;
    const baseSlug = slug.replace(/-\d{4}-\d+$/, "");
    if (!baseSlug) return null;
    const { db } = getDb();
    const candidates = db
      .select({ slug: sqliteSchema.stories.slug })
      .from(sqliteSchema.stories)
      .where(like(sqliteSchema.stories.slug, `${baseSlug.slice(0, 32)}%`))
      .limit(8)
      .all();
    for (const c of candidates) {
      if (c.slug === slug || c.slug.replace(/-\d{4}-\d+$/, "") === baseSlug) {
        return getSqliteStoryBySlug(c.slug, readerId);
      }
    }
    return null;
  }

  const { db } = getPgDb();
  const baseSlug = slug.replace(/-\d{4}-\d+$/, "");

  const exactRows = await db
    .select({ post: pgSchema.posts, topicSlug: pgSchema.topics.slug })
    .from(pgSchema.posts)
    .innerJoin(pgSchema.topics, eq(pgSchema.posts.topicId, pgSchema.topics.id))
    .where(and(eq(pgSchema.posts.slug, slug), isNull(pgSchema.posts.deletedAt)))
    .limit(1);

  let match: (typeof exactRows)[number] | undefined = exactRows[0];
  if (!match && baseSlug) {
    const prefixRows = await db
      .select({ post: pgSchema.posts, topicSlug: pgSchema.topics.slug })
      .from(pgSchema.posts)
      .innerJoin(pgSchema.topics, eq(pgSchema.posts.topicId, pgSchema.topics.id))
      .where(
        and(
          like(pgSchema.posts.slug, `${baseSlug.slice(0, 32)}%`),
          isNull(pgSchema.posts.deletedAt)
        )
      )
      .limit(8);
    match = prefixRows.find(
      (r) =>
        r.post.slug === slug || r.post.slug.replace(/-\d{4}-\d+$/, "") === baseSlug
    );
  }

  if (!match) return null;

  const { reactionsByPost, bookmarkedSet } = await loadPgUserEngagement(readerId, [
    match.post.id,
  ]);
  return mapPgPostToStoryRecord(
    match.post,
    match.topicSlug,
    reactionsByPost.get(match.post.id) ?? [],
    bookmarkedSet.has(match.post.id)
  );
}

export async function listSavedStories(readerId?: string): Promise<StoryRecord[]> {
  if (!isPostgresActive()) {
    return getSqliteSavedStories(readerId);
  }
  if (!readerId || !UUID_RE.test(readerId)) return [];

  const { db } = getPgDb();
  const rows = await db
    .select({
      post: pgSchema.posts,
      topicSlug: pgSchema.topics.slug,
    })
    .from(pgSchema.bookmarks)
    .innerJoin(pgSchema.posts, eq(pgSchema.bookmarks.postId, pgSchema.posts.id))
    .innerJoin(pgSchema.topics, eq(pgSchema.posts.topicId, pgSchema.topics.id))
    .where(
      and(
        eq(pgSchema.bookmarks.userId, readerId),
        eq(pgSchema.posts.status, "published"),
        isNull(pgSchema.posts.deletedAt)
      )
    )
    .orderBy(desc(pgSchema.bookmarks.createdAt))
    .limit(100);

  const { reactionsByPost, bookmarkedSet } = await loadPgUserEngagement(
    readerId,
    rows.map((r) => r.post.id)
  );
  return rows.map((r) =>
    mapPgPostToStoryRecord(
      r.post,
      r.topicSlug,
      reactionsByPost.get(r.post.id) ?? [],
      bookmarkedSet.has(r.post.id)
    )
  );
}

export async function createUserStory(params: {
  authorId?: string | null;
  title: string;
  summary: string;
  sourceUrl: string;
  author: string;
  category: StoryCategory;
  whyItMatters: string;
  bullCase: string;
  bearCase: string;
  crispyTake: string[];
  sourceName: string;
}): Promise<StoryRecord> {
  const baseSlug = slugify(params.title).slice(0, 60) || `post-${Date.now()}`;
  const now = new Date().toISOString();

  if (!isPostgresActive()) {
    const { db } = getDb();
    const existingSlug = db
      .select({ id: sqliteSchema.stories.id })
      .from(sqliteSchema.stories)
      .where(eq(sqliteSchema.stories.slug, baseSlug))
      .get();
    const slug = existingSlug ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;

    const created = db
      .insert(sqliteSchema.stories)
      .values({
        slug,
        title: params.title,
        summary: params.summary,
        crispyTakeJson: JSON.stringify(params.crispyTake),
        whyItMatters: params.whyItMatters,
        bullCase: params.bullCase,
        bearCase: params.bearCase,
        signalScore: 80,
        body: `${params.summary}\n\n${params.whyItMatters}`,
        category: params.category,
        sourceName: params.sourceName,
        sourceUrl: params.sourceUrl,
        domain: extractDomain(params.sourceUrl),
        author: params.author,
        readMinutes: 2,
        coverVariant: CATEGORY_STYLE[params.category].cover,
        isFeatured: false,
        isBreaking: true,
        upvotes: 1,
        fireCount: 1,
        mindblownCount: 0,
        bullishCount: 1,
        skepticCount: 0,
        commentCount: 0,
        repoStatsJson: "{}",
        publishedAt: now,
        createdAt: now,
      })
      .returning()
      .get();

    return {
      id: created.id,
      slug: created.slug,
      title: created.title,
      summary: created.summary,
      crispyTake: params.crispyTake,
      whyItMatters: created.whyItMatters,
      bullCase: created.bullCase,
      bearCase: created.bearCase,
      signalScore: created.signalScore,
      body: created.body,
      category: params.category,
      sourceName: created.sourceName,
      sourceUrl: created.sourceUrl,
      domain: created.domain,
      author: created.author,
      readMinutes: created.readMinutes,
      coverVariant: created.coverVariant as CoverVariant,
      isFeatured: false,
      isBreaking: true,
      upvotes: created.upvotes,
      fireCount: created.fireCount,
      mindblownCount: created.mindblownCount,
      bullishCount: created.bullishCount,
      skepticCount: created.skepticCount,
      commentCount: 0,
      repoStats: {},
      imageUrl: null,
      publishedAt: created.publishedAt,
      createdAt: created.createdAt,
      myReactions: [],
      hasBookmarked: false,
    };
  }

  const { db } = getPgDb();
  const topicId = await resolveTopicId(params.category);

  const existingSlug = await db
    .select({ id: pgSchema.posts.id })
    .from(pgSchema.posts)
    .where(eq(pgSchema.posts.slug, baseSlug))
    .limit(1);
  const slug = existingSlug[0] ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;

  // User-submitted threads need a unique source_url in Postgres (`source_url UNIQUE`)
  const existingUrl = await db
    .select({ id: pgSchema.posts.id })
    .from(pgSchema.posts)
    .where(eq(pgSchema.posts.sourceUrl, params.sourceUrl))
    .limit(1);
  const uniqueSourceUrl = existingUrl[0]
    ? `${params.sourceUrl}${params.sourceUrl.includes("?") ? "&" : "?"}kyber_thread=${slug}`
    : params.sourceUrl;

  const inserted = await db
    .insert(pgSchema.posts)
    .values({
      slug,
      authorId: params.authorId ?? null,
      topicId,
      title: params.title,
      summary: params.summary,
      body: `${params.summary}\n\n${params.whyItMatters}`,
      crispyTakeJson: params.crispyTake,
      whyItMatters: params.whyItMatters,
      bullCase: params.bullCase,
      bearCase: params.bearCase,
      signalScore: 80,
      sourceName: params.sourceName,
      sourceUrl: uniqueSourceUrl,
      domain: extractDomain(params.sourceUrl),
      authorLabel: params.author,
      readMinutes: 2,
      coverVariant: CATEGORY_STYLE[params.category].cover,
      isFeatured: false,
      isBreaking: true,
      status: "published",
      upvoteCount: 1,
      voteScore: 1,
      hotScore: computeHotScore(1, 0, now),
      repoStatsJson: {
        legacyReactions: { fireCount: 1, mindblownCount: 0, bullishCount: 1, skepticCount: 0 },
      },
    })
    .returning();

  return mapPgPostToStoryRecord(inserted[0], toTopicSlug(params.category));
}

export async function toggleStoryReaction(params: {
  storyId: number;
  userIdOrReaderId: string;
  reaction: ReactionKind;
}): Promise<
  | {
      status: 200;
      active: boolean;
      counts: {
        upvotes: number;
        fireCount: number;
        mindblownCount: number;
        bullishCount: number;
        skepticCount: number;
      };
    }
  | { status: 404; error: string }
> {
  if (!isPostgresActive()) {
    const { db, sqlite } = getDb();
    const storyExists = db
      .select({ id: sqliteSchema.stories.id })
      .from(sqliteSchema.stories)
      .where(eq(sqliteSchema.stories.id, params.storyId))
      .get();
    if (!storyExists) return { status: 404, error: "Story not found." };

    const result = sqlite.transaction(() => {
      const existing = db
        .select({ id: sqliteSchema.storyReactions.id })
        .from(sqliteSchema.storyReactions)
        .where(
          and(
            eq(sqliteSchema.storyReactions.readerId, params.userIdOrReaderId),
            eq(sqliteSchema.storyReactions.storyId, params.storyId),
            eq(sqliteSchema.storyReactions.reaction, params.reaction)
          )
        )
        .get();

      let active: boolean;
      if (existing) {
        db.delete(sqliteSchema.storyReactions)
          .where(eq(sqliteSchema.storyReactions.id, existing.id))
          .run();
        active = false;
      } else {
        db.insert(sqliteSchema.storyReactions)
          .values({
            readerId: params.userIdOrReaderId,
            storyId: params.storyId,
            reaction: params.reaction,
            createdAt: new Date().toISOString(),
          })
          .run();
        active = true;
      }

      const delta = active ? 1 : -1;
      if (params.reaction === "upvote") {
        db.update(sqliteSchema.stories)
          .set({ upvotes: sql`MAX(0, ${sqliteSchema.stories.upvotes} + ${delta})` })
          .where(eq(sqliteSchema.stories.id, params.storyId))
          .run();
      } else if (params.reaction === "fire") {
        db.update(sqliteSchema.stories)
          .set({ fireCount: sql`MAX(0, ${sqliteSchema.stories.fireCount} + ${delta})` })
          .where(eq(sqliteSchema.stories.id, params.storyId))
          .run();
      } else if (params.reaction === "mindblown") {
        db.update(sqliteSchema.stories)
          .set({
            mindblownCount: sql`MAX(0, ${sqliteSchema.stories.mindblownCount} + ${delta})`,
          })
          .where(eq(sqliteSchema.stories.id, params.storyId))
          .run();
      } else if (params.reaction === "skeptic") {
        db.update(sqliteSchema.stories)
          .set({
            skepticCount: sql`MAX(0, ${sqliteSchema.stories.skepticCount} + ${delta})`,
          })
          .where(eq(sqliteSchema.stories.id, params.storyId))
          .run();
      } else {
        db.update(sqliteSchema.stories)
          .set({
            bullishCount: sql`MAX(0, ${sqliteSchema.stories.bullishCount} + ${delta})`,
          })
          .where(eq(sqliteSchema.stories.id, params.storyId))
          .run();
      }

      const updated = db
        .select({
          upvotes: sqliteSchema.stories.upvotes,
          fireCount: sqliteSchema.stories.fireCount,
          mindblownCount: sqliteSchema.stories.mindblownCount,
          bullishCount: sqliteSchema.stories.bullishCount,
          skepticCount: sqliteSchema.stories.skepticCount,
        })
        .from(sqliteSchema.stories)
        .where(eq(sqliteSchema.stories.id, params.storyId))
        .get()!;

      return { active, counts: updated };
    })();

    return { status: 200, ...result };
  }

  const { db } = getPgDb();
  const postRows = await db
    .select()
    .from(pgSchema.posts)
    .where(and(eq(pgSchema.posts.id, params.storyId), isNull(pgSchema.posts.deletedAt)))
    .limit(1);

  const post = postRows[0];
  if (!post) return { status: 404, error: "Story not found." };

  if (params.reaction === "upvote") {
    const existing = await db
      .select()
      .from(pgSchema.postVotes)
      .where(
        and(
          eq(pgSchema.postVotes.postId, params.storyId),
          eq(pgSchema.postVotes.userId, params.userIdOrReaderId)
        )
      )
      .limit(1);

    let active: boolean;
    if (existing[0] && existing[0].value === 1) {
      await db
        .delete(pgSchema.postVotes)
        .where(eq(pgSchema.postVotes.id, existing[0].id));
      active = false;
    } else if (existing[0]) {
      await db
        .update(pgSchema.postVotes)
        .set({ value: 1, updatedAt: new Date() })
        .where(eq(pgSchema.postVotes.id, existing[0].id));
      active = true;
    } else {
      await db.insert(pgSchema.postVotes).values({
        postId: params.storyId,
        userId: params.userIdOrReaderId,
        value: 1,
      });
      active = true;
    }

    const delta = active ? 1 : -1;
    const nextUpvotes = Math.max(0, post.upvoteCount + delta);
    const hnComments = Number(
      ((post.repoStatsJson ?? {}) as Record<string, unknown>).hnComments ?? 0
    );
    const nextHotScore = computeHotScore(
      nextUpvotes,
      post.commentCount,
      post.publishedAt,
      hnComments
    );
    const updated = await db
      .update(pgSchema.posts)
      .set({
        upvoteCount: sql`GREATEST(0, ${pgSchema.posts.upvoteCount} + ${delta})`,
        voteScore: sql`${pgSchema.posts.voteScore} + ${delta}`,
        hotScore: nextHotScore,
      })
      .where(eq(pgSchema.posts.id, params.storyId))
      .returning();

    await awardReputation({
      recipientUserId: post.authorId,
      actorUserId: params.userIdOrReaderId,
      eventType: active ? "post_upvoted" : "post_upvote_removed",
      targetType: "post",
      targetId: params.storyId,
      delta: active ? 2 : -2,
      idempotencyKey: `post-upvote:${params.storyId}:${params.userIdOrReaderId}:${active ? "on" : "off"}:${Date.now()}`,
    });

    const row = updated[0] ?? post;
    const lr = ((row.repoStatsJson ?? {}) as Record<string, unknown>).legacyReactions as
      | Record<string, number>
      | undefined;

    return {
      status: 200,
      active,
      counts: {
        upvotes: row.upvoteCount,
        fireCount: Number(lr?.fireCount ?? 0),
        mindblownCount: Number(lr?.mindblownCount ?? 0),
        bullishCount: Number(lr?.bullishCount ?? 0),
        skepticCount: Number(lr?.skepticCount ?? 0),
      },
    };
  }

  // Secondary reaction (fire, mindblown, bullish, skeptic)
  const existing = await db
    .select()
    .from(pgSchema.postReactions)
    .where(
      and(
        eq(pgSchema.postReactions.postId, params.storyId),
        eq(pgSchema.postReactions.userId, params.userIdOrReaderId),
        eq(pgSchema.postReactions.reaction, params.reaction)
      )
    )
    .limit(1);

  let active: boolean;
  if (existing[0]) {
    await db
      .delete(pgSchema.postReactions)
      .where(eq(pgSchema.postReactions.id, existing[0].id));
    active = false;
  } else {
    await db.insert(pgSchema.postReactions).values({
      postId: params.storyId,
      userId: params.userIdOrReaderId,
      reaction: params.reaction,
    });
    active = true;
  }

  const delta = active ? 1 : -1;
  const rawStats = { ...((post.repoStatsJson ?? {}) as Record<string, unknown>) };
  const lr = {
    fireCount: Number((rawStats.legacyReactions as Record<string, number> | undefined)?.fireCount ?? 0),
    mindblownCount: Number(
      (rawStats.legacyReactions as Record<string, number> | undefined)?.mindblownCount ?? 0
    ),
    bullishCount: Number(
      (rawStats.legacyReactions as Record<string, number> | undefined)?.bullishCount ?? 0
    ),
    skepticCount: Number(
      (rawStats.legacyReactions as Record<string, number> | undefined)?.skepticCount ?? 0
    ),
  };

  if (params.reaction === "fire") lr.fireCount = Math.max(0, lr.fireCount + delta);
  else if (params.reaction === "mindblown")
    lr.mindblownCount = Math.max(0, lr.mindblownCount + delta);
  else if (params.reaction === "bullish")
    lr.bullishCount = Math.max(0, lr.bullishCount + delta);
  else lr.skepticCount = Math.max(0, lr.skepticCount + delta);

  rawStats.legacyReactions = lr;
  await db
    .update(pgSchema.posts)
    .set({ repoStatsJson: rawStats })
    .where(eq(pgSchema.posts.id, params.storyId));

  return {
    status: 200,
    active,
    counts: {
      upvotes: post.upvoteCount,
      ...lr,
    },
  };
}

export async function toggleStoryBookmark(params: {
  storyId: number;
  userIdOrReaderId: string;
}): Promise<
  | { status: 200; saved: boolean; bookmarked: boolean }
  | { status: 404; error: string }
> {
  if (!isPostgresActive()) {
    const { db } = getDb();
    const storyExists = db
      .select({ id: sqliteSchema.stories.id })
      .from(sqliteSchema.stories)
      .where(eq(sqliteSchema.stories.id, params.storyId))
      .get();
    if (!storyExists) return { status: 404, error: "Story not found." };

    const existing = db
      .select({ id: sqliteSchema.bookmarks.id })
      .from(sqliteSchema.bookmarks)
      .where(
        and(
          eq(sqliteSchema.bookmarks.readerId, params.userIdOrReaderId),
          eq(sqliteSchema.bookmarks.storyId, params.storyId)
        )
      )
      .get();

    let saved: boolean;
    if (existing) {
      db.delete(sqliteSchema.bookmarks).where(eq(sqliteSchema.bookmarks.id, existing.id)).run();
      saved = false;
    } else {
      db.insert(sqliteSchema.bookmarks)
        .values({
          readerId: params.userIdOrReaderId,
          storyId: params.storyId,
          createdAt: new Date().toISOString(),
        })
        .run();
      saved = true;
    }
    return { status: 200, saved, bookmarked: saved };
  }

  const { db } = getPgDb();
  const postRows = await db
    .select({ id: pgSchema.posts.id })
    .from(pgSchema.posts)
    .where(and(eq(pgSchema.posts.id, params.storyId), isNull(pgSchema.posts.deletedAt)))
    .limit(1);
  if (!postRows[0]) return { status: 404, error: "Story not found." };

  const existing = await db
    .select({ id: pgSchema.bookmarks.id })
    .from(pgSchema.bookmarks)
    .where(
      and(
        eq(pgSchema.bookmarks.userId, params.userIdOrReaderId),
        eq(pgSchema.bookmarks.postId, params.storyId)
      )
    )
    .limit(1);

  let saved: boolean;
  if (existing[0]) {
    await db.delete(pgSchema.bookmarks).where(eq(pgSchema.bookmarks.id, existing[0].id));
    saved = false;
  } else {
    await db.insert(pgSchema.bookmarks).values({
      userId: params.userIdOrReaderId,
      postId: params.storyId,
    });
    saved = true;
  }

  const delta = saved ? 1 : -1;
  await db
    .update(pgSchema.posts)
    .set({
      bookmarkCount: sql`GREATEST(0, ${pgSchema.posts.bookmarkCount} + ${delta})`,
    })
    .where(eq(pgSchema.posts.id, params.storyId));

  return { status: 200, saved, bookmarked: saved };
}

export interface ExistingSyncEntry {
  id: number;
  sourceName: string;
  summary: string;
  upvotes: number;
  commentCount: number;
  publishedAt: string;
  repoStats: Record<string, unknown>;
}

export async function getExistingSyncStoryIndex(): Promise<{
  existingByUrl: Map<string, ExistingSyncEntry>;
  existingSlugs: Set<string>;
}> {
  if (!isPostgresActive()) {
    const { db } = getDb();
    const rows = db
      .select({
        id: sqliteSchema.stories.id,
        sourceName: sqliteSchema.stories.sourceName,
        sourceUrl: sqliteSchema.stories.sourceUrl,
        summary: sqliteSchema.stories.summary,
        upvotes: sqliteSchema.stories.upvotes,
        commentCount: sqliteSchema.stories.commentCount,
        publishedAt: sqliteSchema.stories.publishedAt,
        repoStatsJson: sqliteSchema.stories.repoStatsJson,
        slug: sqliteSchema.stories.slug,
      })
      .from(sqliteSchema.stories)
      .all();

    const existingByUrl = new Map<string, ExistingSyncEntry>();
    const existingSlugs = new Set<string>();
    for (const r of rows) {
      existingSlugs.add(r.slug);
      let repoStats: Record<string, unknown> = {};
      try {
        repoStats = JSON.parse(r.repoStatsJson || "{}");
      } catch {
        repoStats = {};
      }
      existingByUrl.set(r.sourceUrl, {
        id: r.id,
        sourceName: r.sourceName,
        summary: r.summary,
        upvotes: r.upvotes,
        commentCount: r.commentCount,
        publishedAt: r.publishedAt,
        repoStats,
      });
    }
    return { existingByUrl, existingSlugs };
  }

  const { db } = getPgDb();
  const rows = await db
    .select({
      id: pgSchema.posts.id,
      sourceName: pgSchema.posts.sourceName,
      sourceUrl: pgSchema.posts.sourceUrl,
      summary: pgSchema.posts.summary,
      upvoteCount: pgSchema.posts.upvoteCount,
      commentCount: pgSchema.posts.commentCount,
      publishedAt: pgSchema.posts.publishedAt,
      repoStatsJson: pgSchema.posts.repoStatsJson,
      slug: pgSchema.posts.slug,
    })
    .from(pgSchema.posts);

  const existingByUrl = new Map<string, ExistingSyncEntry>();
  const existingSlugs = new Set<string>();
  for (const r of rows) {
    existingSlugs.add(r.slug);
    existingByUrl.set(r.sourceUrl, {
      id: r.id,
      sourceName: r.sourceName,
      summary: r.summary,
      upvotes: r.upvoteCount,
      commentCount: r.commentCount,
      publishedAt:
        r.publishedAt instanceof Date ? r.publishedAt.toISOString() : String(r.publishedAt),
      repoStats: (r.repoStatsJson ?? {}) as Record<string, unknown>,
    });
  }
  return { existingByUrl, existingSlugs };
}

export async function refreshSyncedStorySnapshot(params: {
  storyId: number;
  prevSummary: string;
  nextSummary?: string;
  prevStats: Record<string, unknown>;
  nextStats: RepoStats;
  nextUpstreamUpvotes: number;
  commentCount: number;
  publishedAt: string;
}): Promise<void> {
  const mergedStats: Record<string, unknown> = {
    ...params.prevStats,
    ...params.nextStats,
    imageUrl: params.prevStats.imageUrl || params.nextStats.imageUrl,
    scienceDiscipline: params.prevStats.scienceDiscipline || params.nextStats.scienceDiscipline,
  };

  const shouldRefreshSummary =
    Boolean(params.nextSummary) &&
    params.prevSummary.startsWith("Ranked among top engineering discussions on Hacker News (");

  if (!isPostgresActive()) {
    const { db } = getDb();
    db.update(sqliteSchema.stories)
      .set({
        upvotes: Math.max(1, params.nextUpstreamUpvotes),
        repoStatsJson: JSON.stringify(mergedStats),
        ...(shouldRefreshSummary ? { summary: params.nextSummary } : {}),
      })
      .where(eq(sqliteSchema.stories.id, params.storyId))
      .run();
    return;
  }

  const { db } = getPgDb();
  const voteRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(pgSchema.postVotes)
    .where(and(eq(pgSchema.postVotes.postId, params.storyId), eq(pgSchema.postVotes.value, 1)));
  const localVotes = Number(voteRows[0]?.count ?? 0);
  const nextUpvoteCount = Math.max(1, params.nextUpstreamUpvotes) + localVotes;
  const nextHot = computeHotScore(
    nextUpvoteCount,
    params.commentCount,
    params.publishedAt,
    Number(mergedStats.hnComments ?? 0)
  );

  await db
    .update(pgSchema.posts)
    .set({
      upvoteCount: nextUpvoteCount,
      voteScore: nextUpvoteCount,
      hotScore: nextHot,
      repoStatsJson: mergedStats,
      ...(shouldRefreshSummary ? { summary: params.nextSummary } : {}),
      updatedAt: new Date(),
    })
    .where(eq(pgSchema.posts.id, params.storyId));
}

export async function recomputeAllHotScores(): Promise<void> {
  if (!isPostgresActive()) return;
  const { db } = getPgDb();
  await db.execute(sql`
    UPDATE posts
    SET hot_score = ROUND(
      (
        (
          GREATEST(vote_score, 0)
          + LEAST(GREATEST(comment_count, 0), 50) * 1.5
          + LEAST(
              GREATEST(COALESCE((repo_stats_json->>'hnComments')::int, 0), 0),
              400
            ) * 0.15
          + 1
        )
        / POWER(GREATEST(EXTRACT(EPOCH FROM (NOW() - published_at)) / 3600.0, 0) + 24, 1.5)
      )::numeric,
      4
    )::double precision
    WHERE status = 'published' AND deleted_at IS NULL
  `);
}

export async function insertSyncedStory(params: {
  slug: string;
  title: string;
  summary: string;
  crispyTake: string[];
  whyItMatters: string;
  bullCase: string;
  bearCase: string;
  signalScore: number;
  body: string;
  category: StoryCategory;
  sourceName: string;
  sourceUrl: string;
  domain: string;
  author: string;
  readMinutes: number;
  coverVariant: CoverVariant;
  upvotes: number;
  fireCount: number;
  mindblownCount: number;
  bullishCount: number;
  skepticCount: number;
  repoStats: RepoStats;
  publishedAt: string;
  createdAt: string;
}): Promise<void> {
  if (!isPostgresActive()) {
    const { db } = getDb();
    db.insert(sqliteSchema.stories)
      .values({
        slug: params.slug,
        title: params.title,
        summary: params.summary,
        crispyTakeJson: JSON.stringify(params.crispyTake),
        whyItMatters: params.whyItMatters,
        bullCase: params.bullCase,
        bearCase: params.bearCase,
        signalScore: params.signalScore,
        body: params.body,
        category: params.category,
        sourceName: params.sourceName,
        sourceUrl: params.sourceUrl,
        domain: params.domain,
        author: params.author,
        readMinutes: params.readMinutes,
        coverVariant: params.coverVariant,
        isFeatured: false,
        isBreaking: true,
        upvotes: params.upvotes,
        fireCount: params.fireCount,
        mindblownCount: params.mindblownCount,
        bullishCount: params.bullishCount,
        skepticCount: params.skepticCount,
        commentCount: 0,
        repoStatsJson: JSON.stringify(params.repoStats),
        publishedAt: params.publishedAt,
        createdAt: params.createdAt,
      })
      .run();
    return;
  }

  const { db } = getPgDb();
  const topicId = await resolveTopicId(params.category);
  const safePublished = new Date(params.publishedAt);
  const publishedDate = Number.isNaN(safePublished.getTime())
    ? new Date()
    : safePublished;

  await db
    .insert(pgSchema.posts)
    .values({
      slug: params.slug,
      topicId,
      title: params.title.slice(0, 240),
      summary: params.summary,
      body: params.body,
      crispyTakeJson: params.crispyTake,
      whyItMatters: params.whyItMatters,
      bullCase: params.bullCase,
      bearCase: params.bearCase,
      signalScore: params.signalScore,
      sourceName: params.sourceName,
      sourceUrl: params.sourceUrl,
      domain: params.domain,
      authorLabel: params.author || "Dear Localhost Desk",
      readMinutes: params.readMinutes,
      coverVariant: params.coverVariant,
      isFeatured: false,
      isBreaking: true,
      status: "published",
      upvoteCount: params.upvotes,
      voteScore: params.upvotes,
      hotScore: computeHotScore(
        params.upvotes,
        0,
        publishedDate,
        params.repoStats.hnComments ?? 0
      ),
      repoStatsJson: {
        ...params.repoStats,
        legacyReactions: {
          fireCount: params.fireCount,
          mindblownCount: params.mindblownCount,
          bullishCount: params.bullishCount,
          skepticCount: params.skepticCount,
        },
      },
      publishedAt: publishedDate,
      createdAt: new Date(params.createdAt),
    })
    .onConflictDoNothing({ target: pgSchema.posts.sourceUrl });
}
