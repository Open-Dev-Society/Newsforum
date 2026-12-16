import { and, desc, eq, like, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import * as schema from "@/db/schema";
import {
  DEFAULT_WATCHLIST_KEYWORDS,
  DEFAULT_WATCHLIST_TOPICS,
} from "@/lib/constants";
import { computeStoryHotScore } from "@/lib/ranking";
import { parseJson } from "@/lib/utils";
import type {
  CommentNode,
  CommentStance,
  CoverVariant,
  MarketSnapshot,
  PollOption,
  PollRecord,
  ReactionKind,
  RepoStats,
  ScienceDiscipline,
  StoryCategory,
  StoryRecord,
  WatchlistConfig,
} from "@/types";

function mapStory(
  row: typeof schema.stories.$inferSelect,
  reactionsByStory?: Map<number, ReactionKind[]>,
  bookmarkedSet?: Set<number>
): StoryRecord {
  const repoStats = parseJson<RepoStats>(row.repoStatsJson ?? "{}", {});
  const normalizedImageUrl = repoStats.imageUrl
    ? repoStats.imageUrl.replace(/&amp;|&#38;|&#x26;/gi, "&")
    : null;
  if (normalizedImageUrl) {
    repoStats.imageUrl = normalizedImageUrl;
  }

  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    crispyTake: parseJson<string[]>(row.crispyTakeJson, []),
    whyItMatters: row.whyItMatters,
    bullCase:
      row.bullCase ||
      "Reduces latency or unit cost immediately for production engineering teams.",
    bearCase:
      row.bearCase ||
      "Early-stage tooling risk; watch real-world reliability and total cost at scale.",
    signalScore: row.signalScore ?? 78,
    body: row.body,
    category: row.category as StoryCategory,
    sourceName: row.sourceName,
    sourceUrl: row.sourceUrl,
    domain: row.domain,
    author: row.author,
    readMinutes: row.readMinutes,
    coverVariant: row.coverVariant as CoverVariant,
    isFeatured: Boolean(row.isFeatured),
    isBreaking: Boolean(row.isBreaking),
    upvotes: row.upvotes,
    fireCount: row.fireCount,
    mindblownCount: row.mindblownCount,
    bullishCount: row.bullishCount,
    skepticCount: row.skepticCount ?? 0,
    commentCount: row.commentCount,
    repoStats,
    imageUrl: normalizedImageUrl,
    publishedAt: row.publishedAt,
    createdAt: row.createdAt,
    myReactions: reactionsByStory?.get(row.id) ?? [],
    hasBookmarked: bookmarkedSet ? bookmarkedSet.has(row.id) : false,
  };
}

function loadReaderState(readerId?: string): {
  reactionsByStory: Map<number, ReactionKind[]>;
  bookmarkedSet: Set<number>;
} {
  const reactionsByStory = new Map<number, ReactionKind[]>();
  const bookmarkedSet = new Set<number>();
  if (!readerId) return { reactionsByStory, bookmarkedSet };

  const { db } = getDb();
  const rRows = db
    .select()
    .from(schema.storyReactions)
    .where(eq(schema.storyReactions.readerId, readerId))
    .all();

  for (const r of rRows) {
    const arr = reactionsByStory.get(r.storyId) ?? [];
    arr.push(r.reaction as ReactionKind);
    reactionsByStory.set(r.storyId, arr);
  }

  const bRows = db
    .select({ storyId: schema.bookmarks.storyId })
    .from(schema.bookmarks)
    .where(eq(schema.bookmarks.readerId, readerId))
    .all();
  for (const b of bRows) {
    bookmarkedSet.add(b.storyId);
  }

  return { reactionsByStory, bookmarkedSet };
}

export function getStories(options?: {
  category?: string;
  discipline?: ScienceDiscipline;
  source?: string;
  sort?: "trending" | "latest" | "discussed" | "signal" | "top";
  query?: string;
  limit?: number;
  readerId?: string;
}): StoryRecord[] {
  const { db } = getDb();
  const conditions = [];

  if (options?.category && options.category !== "All" && options.category !== "Trending") {
    conditions.push(eq(schema.stories.category, options.category));
  }
  if (options?.discipline) {
    conditions.push(
      like(schema.stories.repoStatsJson, `%"scienceDiscipline":"${options.discipline}"%`)
    );
  }
  if (options?.source && options.source !== "All") {
    conditions.push(eq(schema.stories.sourceName, options.source));
  }
  if (options?.query && options.query.trim()) {
    const q = `%${options.query.trim()}%`;
    conditions.push(
      or(
        like(schema.stories.title, q),
        like(schema.stories.summary, q),
        like(schema.stories.category, q),
        like(schema.stories.sourceName, q)
      )
    );
  }

  const orderBy =
    options?.sort === "latest"
      ? desc(schema.stories.publishedAt)
      : options?.sort === "discussed"
      ? desc(schema.stories.commentCount)
      : options?.sort === "signal"
      ? desc(schema.stories.signalScore)
      : desc(schema.stories.upvotes);

  const rows = db
    .select()
    .from(schema.stories)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(orderBy, desc(schema.stories.publishedAt))
    .limit(options?.sort === "trending" || !options?.sort ? 250 : (options?.limit ?? 80))
    .all();

  const { reactionsByStory, bookmarkedSet } = loadReaderState(options?.readerId);
  const mapped = rows.map((r) => mapStory(r, reactionsByStory, bookmarkedSet));

  if (options?.sort === "trending" || !options?.sort) {
    const nowMs = Date.now();
    mapped.sort((a, b) => {
      const scoreA = computeStoryHotScore({
        upvotes: a.upvotes,
        commentCount: a.commentCount,
        publishedAt: a.publishedAt,
        hnComments: a.repoStats?.hnComments,
        nowMs,
      });
      const scoreB = computeStoryHotScore({
        upvotes: b.upvotes,
        commentCount: b.commentCount,
        publishedAt: b.publishedAt,
        hnComments: b.repoStats?.hnComments,
        nowMs,
      });
      return scoreB - scoreA || b.upvotes - a.upvotes;
    });
    return mapped.slice(0, options?.limit ?? 80);
  }

  return mapped;
}

export function getStoryBySlug(slug: string, readerId?: string): StoryRecord | null {
  const { db } = getDb();
  const row = db.select().from(schema.stories).where(eq(schema.stories.slug, slug)).get();
  if (!row) return null;
  const { reactionsByStory, bookmarkedSet } = loadReaderState(readerId);
  return mapStory(row, reactionsByStory, bookmarkedSet);
}

export function getMarketSnapshots(): MarketSnapshot[] {
  const { db } = getDb();
  const rows = db.select().from(schema.marketSnapshots).all();
  return rows.map((r) => ({
    id: r.id,
    symbol: r.symbol,
    name: r.name,
    price: r.price,
    changePct: r.changePct,
    kind: r.kind as "crypto" | "tech" | "index",
    sparkline: parseJson<number[]>(r.sparklineJson, []),
    isLive: Boolean(r.isLive),
    updatedAt: r.updatedAt,
  }));
}

export function getPolls(readerId?: string): PollRecord[] {
  const { db } = getDb();
  const rows = db.select().from(schema.polls).orderBy(desc(schema.polls.id)).all();
  const voteMap = new Map<number, number>();
  if (readerId) {
    const votes = db
      .select()
      .from(schema.pollVotes)
      .where(eq(schema.pollVotes.readerId, readerId))
      .all();
    for (const v of votes) {
      voteMap.set(v.pollId, v.optionIndex);
    }
  }
  return rows.map((r) => ({
    id: r.id,
    question: r.question,
    category: r.category as StoryCategory,
    options: parseJson<PollOption[]>(r.optionsJson, []),
    totalVotes: r.totalVotes,
    myVoteIndex: voteMap.has(r.id) ? voteMap.get(r.id)! : null,
    createdAt: r.createdAt,
  }));
}

export function getStoryComments(storyId: number): CommentNode[] {
  const { db } = getDb();
  const rows = db
    .select()
    .from(schema.comments)
    .where(eq(schema.comments.storyId, storyId))
    .orderBy(schema.comments.createdAt)
    .all();

  const map = new Map<number, CommentNode>();
  const roots: CommentNode[] = [];

  for (const r of rows) {
    map.set(r.id, {
      id: r.id,
      storyId: r.storyId,
      parentId: r.parentId ?? null,
      authorName: r.authorName,
      authorTag: r.authorTag,
      stance: (r.stance as CommentStance) || "Member",
      body: r.body,
      upvotes: r.upvotes,
      createdAt: r.createdAt,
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

export function getSavedStories(readerId?: string): StoryRecord[] {
  if (!readerId) return [];
  const { db } = getDb();
  const bRows = db
    .select()
    .from(schema.bookmarks)
    .where(eq(schema.bookmarks.readerId, readerId))
    .orderBy(desc(schema.bookmarks.createdAt))
    .all();

  if (bRows.length === 0) return [];
  const ids = new Set(bRows.map((b) => b.storyId));
  return getStories({ readerId, limit: 100 }).filter((s) => ids.has(s.id));
}

export function getWatchlist(readerId?: string): WatchlistConfig {
  if (!readerId) {
    return {
      topics: DEFAULT_WATCHLIST_TOPICS,
      keywords: DEFAULT_WATCHLIST_KEYWORDS,
      updatedAt: new Date().toISOString(),
    };
  }
  const { db } = getDb();
  const row = db
    .select()
    .from(schema.watchlists)
    .where(eq(schema.watchlists.readerId, readerId))
    .get();
  if (!row) {
    return {
      topics: DEFAULT_WATCHLIST_TOPICS,
      keywords: DEFAULT_WATCHLIST_KEYWORDS,
      updatedAt: new Date().toISOString(),
    };
  }
  return {
    topics: parseJson<StoryCategory[]>(row.topicsJson, DEFAULT_WATCHLIST_TOPICS),
    keywords: parseJson<string[]>(row.keywordsJson, DEFAULT_WATCHLIST_KEYWORDS),
    updatedAt: row.updatedAt,
  };
}

export function saveWatchlist(
  readerId: string,
  topics: StoryCategory[],
  keywords: string[]
): WatchlistConfig {
  const { db } = getDb();
  const now = new Date().toISOString();
  const existing = db
    .select({ id: schema.watchlists.id })
    .from(schema.watchlists)
    .where(eq(schema.watchlists.readerId, readerId))
    .get();

  if (existing) {
    db.update(schema.watchlists)
      .set({
        topicsJson: JSON.stringify(topics),
        keywordsJson: JSON.stringify(keywords),
        updatedAt: now,
      })
      .where(eq(schema.watchlists.id, existing.id))
      .run();
  } else {
    db.insert(schema.watchlists)
      .values({
        readerId,
        topicsJson: JSON.stringify(topics),
        keywordsJson: JSON.stringify(keywords),
        updatedAt: now,
      })
      .run();
  }

  return { topics, keywords, updatedAt: now };
}

export function getRecentForumHighlights(limit = 6): Array<{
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
}> {
  const { db } = getDb();
  const recent = db
    .select()
    .from(schema.comments)
    .orderBy(desc(schema.comments.upvotes), desc(schema.comments.createdAt))
    .limit(limit * 2)
    .all();

  const allStories = db.select().from(schema.stories).all();
  const storyMap = new Map(allStories.map((s) => [s.id, s]));

  const out: Array<{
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
  }> = [];

  for (const c of recent) {
    if (out.length >= limit) break;
    const s = storyMap.get(c.storyId);
    if (!s) continue;
    out.push({
      commentId: c.id,
      authorName: c.authorName,
      authorTag: c.authorTag,
      stance: (c.stance as CommentStance) || "Member",
      body: c.body,
      upvotes: c.upvotes,
      createdAt: c.createdAt,
      storyTitle: s.title,
      storySlug: s.slug,
      category: s.category as StoryCategory,
    });
  }

  return out;
}

export function getLastSyncInfo(): {
  lastSyncedAt: string | null;
  lastSource: string | null;
  totalStories: number;
  totalComments: number;
} {
  const { db } = getDb();
  const last = db
    .select()
    .from(schema.syncRuns)
    .orderBy(desc(schema.syncRuns.id))
    .limit(1)
    .get();
  const totalStories =
    db.select({ v: sql<number>`count(*)` }).from(schema.stories).get()?.v ?? 0;
  const totalComments =
    db.select({ v: sql<number>`count(*)` }).from(schema.comments).get()?.v ?? 0;

  return {
    lastSyncedAt: last?.createdAt ?? null,
    lastSource: last?.source ?? null,
    totalStories: Number(totalStories),
    totalComments: Number(totalComments),
  };
}

export interface CommentPreview {
  commentId: number;
  storyId: number;
  authorName: string;
  authorTag: string;
  stance: CommentStance;
  body: string;
  upvotes: number;
  createdAt: string;
}

export function getTopCommentPreviews(): Record<number, CommentPreview> {
  const { db } = getDb();
  const rows = db
    .select()
    .from(schema.comments)
    .orderBy(desc(schema.comments.upvotes), desc(schema.comments.createdAt))
    .all();

  const previews: Record<number, CommentPreview> = {};
  for (const r of rows) {
    if (previews[r.storyId]) continue;
    previews[r.storyId] = {
      commentId: r.id,
      storyId: r.storyId,
      authorName: r.authorName,
      authorTag: r.authorTag,
      stance: (r.stance as CommentStance) || "Member",
      body: r.body,
      upvotes: r.upvotes,
      createdAt: r.createdAt,
    };
  }
  return previews;
}
