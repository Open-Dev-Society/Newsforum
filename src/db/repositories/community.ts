import { and, desc, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import * as sqliteSchema from "@/db/schema";
import {
  getLastSyncInfo as getSqliteSyncInfo,
  getPolls as getSqlitePolls,
  getWatchlist as getSqliteWatchlist,
  saveWatchlist as saveSqliteWatchlist,
} from "@/db/queries";
import { getPgDb } from "@/db/pg";
import * as pgSchema from "@/db/pg/schema";
import {
  DEFAULT_WATCHLIST_KEYWORDS,
  DEFAULT_WATCHLIST_TOPICS,
} from "@/lib/constants";
import type {
  PollOption,
  PollRecord,
  StoryCategory,
  WatchlistConfig,
} from "@/types";
import { isPostgresActive, resolveTopicId } from "./helpers";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function listPolls(userIdOrReaderId?: string): Promise<PollRecord[]> {
  if (!isPostgresActive()) {
    return getSqlitePolls(userIdOrReaderId);
  }

  const { db } = getPgDb();
  const rows = await db
    .select()
    .from(pgSchema.polls)
    .orderBy(desc(pgSchema.polls.id));

  const voteMap = new Map<number, number>();
  if (userIdOrReaderId && UUID_RE.test(userIdOrReaderId)) {
    const votes = await db
      .select()
      .from(pgSchema.pollVotes)
      .where(eq(pgSchema.pollVotes.userId, userIdOrReaderId));
    for (const v of votes) {
      voteMap.set(v.pollId, v.optionIndex);
    }
  }

  return rows.map((r) => ({
    id: r.id,
    question: r.question,
    category: (r.category as StoryCategory) || "Tech",
    options: Array.isArray(r.optionsJson) ? r.optionsJson : [],
    totalVotes: r.totalVotes,
    myVoteIndex: voteMap.has(r.id) ? voteMap.get(r.id)! : null,
    createdAt:
      r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt),
  }));
}

export async function createPoll(params: {
  authorId?: string | null;
  question: string;
  category: StoryCategory;
  options: string[];
}): Promise<PollRecord> {
  if (!isPostgresActive()) {
    const { db } = getDb();
    const row = db
      .insert(sqliteSchema.polls)
      .values({
        question: params.question,
        category: params.category,
        optionsJson: JSON.stringify(params.options.map((label) => ({ label, votes: 0 }))),
        totalVotes: 0,
        createdAt: new Date().toISOString(),
      })
      .returning()
      .get();

    return {
      id: row.id,
      question: row.question,
      category: row.category as StoryCategory,
      options: JSON.parse(row.optionsJson) as PollOption[],
      totalVotes: row.totalVotes,
      myVoteIndex: null,
      createdAt: row.createdAt,
    };
  }

  const { db } = getPgDb();
  const topicId = await resolveTopicId(params.category);
  const initialOptions = params.options.map((label) => ({ label, votes: 0 }));

  const inserted = await db
    .insert(pgSchema.polls)
    .values({
      authorId: params.authorId ?? null,
      topicId,
      question: params.question,
      category: params.category,
      optionsJson: initialOptions,
      totalVotes: 0,
    })
    .returning();

  const row = inserted[0];
  return {
    id: row.id,
    question: row.question,
    category: (row.category as StoryCategory) || "Tech",
    options: initialOptions,
    totalVotes: row.totalVotes,
    myVoteIndex: null,
    createdAt:
      row.createdAt instanceof Date
        ? row.createdAt.toISOString()
        : String(row.createdAt),
  };
}

export async function voteInPoll(params: {
  pollId: number;
  userIdOrReaderId: string;
  optionIndex: number;
}): Promise<
  | { status: 200; poll: PollRecord }
  | { status: 400 | 404; error: string }
> {
  if (!isPostgresActive()) {
    const { db, sqlite } = getDb();
    return sqlite.transaction(() => {
      const poll = db
        .select()
        .from(sqliteSchema.polls)
        .where(eq(sqliteSchema.polls.id, params.pollId))
        .get();
      if (!poll) return { status: 404 as const, error: "Poll not found." };

      const options = JSON.parse(poll.optionsJson) as PollOption[];
      if (!Array.isArray(options) || params.optionIndex >= options.length) {
        return { status: 400 as const, error: "Invalid option." };
      }

      const existing = db
        .select()
        .from(sqliteSchema.pollVotes)
        .where(
          and(
            eq(sqliteSchema.pollVotes.readerId, params.userIdOrReaderId),
            eq(sqliteSchema.pollVotes.pollId, params.pollId)
          )
        )
        .get();

      if (existing) {
        if (existing.optionIndex === params.optionIndex) {
          return {
            status: 200 as const,
            poll: {
              id: poll.id,
              question: poll.question,
              category: poll.category as StoryCategory,
              options,
              totalVotes: poll.totalVotes,
              myVoteIndex: params.optionIndex,
              createdAt: poll.createdAt,
            },
          };
        }
        if (options[existing.optionIndex]) {
          options[existing.optionIndex].votes = Math.max(
            0,
            options[existing.optionIndex].votes - 1
          );
        }
        options[params.optionIndex].votes += 1;
        db.update(sqliteSchema.pollVotes)
          .set({ optionIndex: params.optionIndex })
          .where(eq(sqliteSchema.pollVotes.id, existing.id))
          .run();
      } else {
        options[params.optionIndex].votes += 1;
        db.insert(sqliteSchema.pollVotes)
          .values({
            readerId: params.userIdOrReaderId,
            pollId: params.pollId,
            optionIndex: params.optionIndex,
            createdAt: new Date().toISOString(),
          })
          .run();
      }

      const totalVotes = options.reduce((sum, o) => sum + o.votes, 0);
      db.update(sqliteSchema.polls)
        .set({ optionsJson: JSON.stringify(options), totalVotes })
        .where(eq(sqliteSchema.polls.id, params.pollId))
        .run();

      return {
        status: 200 as const,
        poll: {
          id: poll.id,
          question: poll.question,
          category: poll.category as StoryCategory,
          options,
          totalVotes,
          myVoteIndex: params.optionIndex,
          createdAt: poll.createdAt,
        },
      };
    })();
  }

  const { db } = getPgDb();
  const rows = await db
    .select()
    .from(pgSchema.polls)
    .where(eq(pgSchema.polls.id, params.pollId))
    .limit(1);

  const poll = rows[0];
  if (!poll) return { status: 404, error: "Poll not found." };

  const options: PollOption[] = Array.isArray(poll.optionsJson)
    ? poll.optionsJson.map((o) => ({ ...o }))
    : [];
  if (params.optionIndex < 0 || params.optionIndex >= options.length) {
    return { status: 400, error: "Invalid option." };
  }

  const existing = await db
    .select()
    .from(pgSchema.pollVotes)
    .where(
      and(
        eq(pgSchema.pollVotes.userId, params.userIdOrReaderId),
        eq(pgSchema.pollVotes.pollId, params.pollId)
      )
    )
    .limit(1);

  if (existing[0]) {
    if (existing[0].optionIndex === params.optionIndex) {
      return {
        status: 200,
        poll: {
          id: poll.id,
          question: poll.question,
          category: (poll.category as StoryCategory) || "Tech",
          options,
          totalVotes: poll.totalVotes,
          myVoteIndex: params.optionIndex,
          createdAt:
            poll.createdAt instanceof Date
              ? poll.createdAt.toISOString()
              : String(poll.createdAt),
        },
      };
    }

    if (options[existing[0].optionIndex]) {
      options[existing[0].optionIndex].votes = Math.max(
        0,
        options[existing[0].optionIndex].votes - 1
      );
    }
    options[params.optionIndex].votes += 1;

    await db
      .update(pgSchema.pollVotes)
      .set({ optionIndex: params.optionIndex })
      .where(eq(pgSchema.pollVotes.id, existing[0].id));
  } else {
    options[params.optionIndex].votes += 1;
    await db.insert(pgSchema.pollVotes).values({
      userId: params.userIdOrReaderId,
      pollId: params.pollId,
      optionIndex: params.optionIndex,
    });
  }

  const totalVotes = options.reduce((sum, o) => sum + o.votes, 0);
  await db
    .update(pgSchema.polls)
    .set({ optionsJson: options, totalVotes })
    .where(eq(pgSchema.polls.id, params.pollId));

  return {
    status: 200,
    poll: {
      id: poll.id,
      question: poll.question,
      category: (poll.category as StoryCategory) || "Tech",
      options,
      totalVotes,
      myVoteIndex: params.optionIndex,
      createdAt:
        poll.createdAt instanceof Date
          ? poll.createdAt.toISOString()
          : String(poll.createdAt),
    },
  };
}

export async function getWatchlistForUser(
  userIdOrReaderId?: string
): Promise<WatchlistConfig> {
  if (!isPostgresActive()) {
    return getSqliteWatchlist(userIdOrReaderId);
  }

  if (!userIdOrReaderId || !UUID_RE.test(userIdOrReaderId)) {
    return {
      topics: DEFAULT_WATCHLIST_TOPICS,
      keywords: DEFAULT_WATCHLIST_KEYWORDS,
      updatedAt: new Date().toISOString(),
    };
  }

  const { db } = getPgDb();
  const rows = await db
    .select()
    .from(pgSchema.userWatchlists)
    .where(eq(pgSchema.userWatchlists.userId, userIdOrReaderId))
    .limit(1);

  if (!rows[0]) {
    return {
      topics: DEFAULT_WATCHLIST_TOPICS,
      keywords: DEFAULT_WATCHLIST_KEYWORDS,
      updatedAt: new Date().toISOString(),
    };
  }

  return {
    topics: Array.isArray(rows[0].topicsJson)
      ? (rows[0].topicsJson as StoryCategory[])
      : DEFAULT_WATCHLIST_TOPICS,
    keywords: Array.isArray(rows[0].keywordsJson)
      ? rows[0].keywordsJson
      : DEFAULT_WATCHLIST_KEYWORDS,
    updatedAt:
      rows[0].updatedAt instanceof Date
        ? rows[0].updatedAt.toISOString()
        : String(rows[0].updatedAt),
  };
}

export async function saveWatchlistForUser(
  userIdOrReaderId: string,
  topics: StoryCategory[],
  keywords: string[]
): Promise<WatchlistConfig> {
  if (!isPostgresActive()) {
    return saveSqliteWatchlist(userIdOrReaderId, topics, keywords);
  }

  const { db } = getPgDb();
  const now = new Date();
  await db
    .insert(pgSchema.userWatchlists)
    .values({
      userId: userIdOrReaderId,
      topicsJson: topics,
      keywordsJson: keywords,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: pgSchema.userWatchlists.userId,
      set: {
        topicsJson: topics,
        keywordsJson: keywords,
        updatedAt: now,
      },
    });

  return {
    topics,
    keywords,
    updatedAt: now.toISOString(),
  };
}

export async function upsertNewsletterSubscriber(params: {
  email: string;
  topics: StoryCategory[];
}): Promise<void> {
  if (!isPostgresActive()) {
    const { db } = getDb();
    const existing = db
      .select({ id: sqliteSchema.subscribers.id })
      .from(sqliteSchema.subscribers)
      .where(eq(sqliteSchema.subscribers.email, params.email))
      .get();

    if (existing) {
      db.update(sqliteSchema.subscribers)
        .set({ topicsJson: JSON.stringify(params.topics), status: "active" })
        .where(eq(sqliteSchema.subscribers.id, existing.id))
        .run();
    } else {
      db.insert(sqliteSchema.subscribers)
        .values({
          email: params.email,
          topicsJson: JSON.stringify(params.topics),
          status: "active",
          createdAt: new Date().toISOString(),
        })
        .run();
    }
    return;
  }

  const { db } = getPgDb();
  await db
    .insert(pgSchema.subscribers)
    .values({
      email: params.email,
      topicsJson: params.topics,
      status: "active",
    })
    .onConflictDoUpdate({
      target: pgSchema.subscribers.email,
      set: {
        topicsJson: params.topics,
        status: "active",
      },
    });
}

export async function getLastSyncMetadata(): Promise<{
  lastSyncedAt: string | null;
  lastSource: string | null;
  totalStories: number;
  totalComments: number;
}> {
  if (!isPostgresActive()) {
    return getSqliteSyncInfo();
  }

  const { db } = getPgDb();
  const [lastRows, storyCountRows, commentCountRows] = await Promise.all([
    db
      .select()
      .from(pgSchema.syncRuns)
      .orderBy(desc(pgSchema.syncRuns.id))
      .limit(1),
    db
      .select({ v: sql<number>`count(*)::int` })
      .from(pgSchema.posts)
      .where(eq(pgSchema.posts.status, "published")),
    db
      .select({ v: sql<number>`count(*)::int` })
      .from(pgSchema.comments)
      .where(eq(pgSchema.comments.isDeleted, false)),
  ]);

  const last = lastRows[0];
  return {
    lastSyncedAt: last?.createdAt
      ? last.createdAt instanceof Date
        ? last.createdAt.toISOString()
        : String(last.createdAt)
      : null,
    lastSource: last?.source ?? null,
    totalStories: Number(storyCountRows[0]?.v ?? 0),
    totalComments: Number(commentCountRows[0]?.v ?? 0),
  };
}

export async function recordSyncRun(params: {
  source: string;
  insertedCount: number;
  status: string;
  message: string;
  now: string;
}): Promise<void> {
  if (!isPostgresActive()) {
    const { db } = getDb();
    db.insert(sqliteSchema.syncRuns)
      .values({
        source: params.source,
        insertedCount: params.insertedCount,
        status: params.status,
        message: params.message,
        createdAt: params.now,
      })
      .run();
    return;
  }

  const { db } = getPgDb();
  await db.insert(pgSchema.syncRuns).values({
    source: params.source,
    insertedCount: params.insertedCount,
    status: params.status,
    message: params.message,
    createdAt: new Date(params.now),
  });
}
