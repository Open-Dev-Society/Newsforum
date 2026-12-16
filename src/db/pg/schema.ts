import {
  bigint,
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

export const profiles = pgTable(
  "profiles",
  {
    id: uuid("id").primaryKey(),
    username: text("username").notNull().unique(),
    displayName: text("display_name").notNull(),
    avatarUrl: text("avatar_url"),
    bio: text("bio").notNull().default(""),
    reputationScore: integer("reputation_score").notNull().default(0),
    rankTier: text("rank_tier").notNull().default("Observer"),
    contributionCount: integer("contribution_count").notNull().default(0),
    role: text("role").notNull().default("member"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    reputationIdx: index("idx_profiles_reputation").on(t.reputationScore),
  })
);

export const topics = pgTable("topics", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  accentHex: text("accent_hex").notNull().default("#D94E28"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const posts = pgTable(
  "posts",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedByDefaultAsIdentity(),
    slug: text("slug").notNull().unique(),
    authorId: uuid("author_id").references(() => profiles.id, { onDelete: "set null" }),
    topicId: integer("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "restrict" }),
    title: text("title").notNull(),
    summary: text("summary").notNull(),
    body: text("body").notNull().default(""),
    crispyTakeJson: jsonb("crispy_take_json").$type<string[]>().notNull().default([]),
    whyItMatters: text("why_it_matters").notNull().default(""),
    bullCase: text("bull_case").notNull().default(""),
    bearCase: text("bear_case").notNull().default(""),
    signalScore: integer("signal_score").notNull().default(78),
    sourceName: text("source_name").notNull(),
    sourceUrl: text("source_url").notNull().unique(),
    domain: text("domain").notNull(),
    authorLabel: text("author_label").notNull().default("Dear Localhost Desk"),
    readMinutes: integer("read_minutes").notNull().default(2),
    coverVariant: text("cover_variant").notNull().default("neural-orb"),
    isFeatured: boolean("is_featured").notNull().default(false),
    isBreaking: boolean("is_breaking").notNull().default(false),
    status: text("status").notNull().default("published"),
    approvalRewarded: boolean("approval_rewarded").notNull().default(false),
    upvoteCount: integer("upvote_count").notNull().default(0),
    downvoteCount: integer("downvote_count").notNull().default(0),
    voteScore: integer("vote_score").notNull().default(0),
    commentCount: integer("comment_count").notNull().default(0),
    bookmarkCount: integer("bookmark_count").notNull().default(0),
    hotScore: doublePrecision("hot_score").notNull().default(0),
    repoStatsJson: jsonb("repo_stats_json").$type<Record<string, unknown>>().notNull().default({}),
    publishedAt: timestamp("published_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => ({
    feedHotIdx: index("idx_posts_status_hot").on(t.status, t.hotScore),
    feedLatestIdx: index("idx_posts_status_published").on(t.status, t.publishedAt),
    topicScoreIdx: index("idx_posts_topic_score").on(t.topicId, t.voteScore),
    authorIdx: index("idx_posts_author").on(t.authorId, t.publishedAt),
  })
);

export const postVotes = pgTable(
  "post_votes",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedByDefaultAsIdentity(),
    postId: bigint("post_id", { mode: "number" })
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    value: smallint("value").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    uniquePostVote: uniqueIndex("idx_pg_post_votes_unique").on(t.postId, t.userId),
    userVotesIdx: index("idx_pg_post_votes_user").on(t.userId, t.createdAt),
  })
);

export const comments = pgTable(
  "comments",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedByDefaultAsIdentity(),
    postId: bigint("post_id", { mode: "number" })
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    parentCommentId: bigint("parent_comment_id", { mode: "number" }).references(
      (): AnyPgColumn => comments.id,
      { onDelete: "cascade" }
    ),
    authorId: uuid("author_id").references(() => profiles.id, { onDelete: "set null" }),
    authorName: text("author_name").notNull(),
    authorTag: text("author_tag").notNull().default("Member"),
    stance: text("stance").notNull().default("Member"),
    body: text("body").notNull(),
    upvoteCount: integer("upvote_count").notNull().default(0),
    downvoteCount: integer("downvote_count").notNull().default(0),
    voteScore: integer("vote_score").notNull().default(0),
    isDeleted: boolean("is_deleted").notNull().default(false),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    postCommentsIdx: index("idx_pg_comments_post").on(t.postId, t.createdAt),
    parentCommentsIdx: index("idx_pg_comments_parent").on(t.parentCommentId),
    authorCommentsIdx: index("idx_pg_comments_author").on(t.authorId, t.createdAt),
  })
);

export const commentVotes = pgTable(
  "comment_votes",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedByDefaultAsIdentity(),
    commentId: bigint("comment_id", { mode: "number" })
      .notNull()
      .references(() => comments.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    value: smallint("value").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    uniqueCommentVote: uniqueIndex("idx_pg_comment_votes_unique").on(t.commentId, t.userId),
  })
);

export const bookmarks = pgTable(
  "bookmarks",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedByDefaultAsIdentity(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    postId: bigint("post_id", { mode: "number" })
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    uniqueBookmark: uniqueIndex("idx_pg_bookmarks_unique").on(t.userId, t.postId),
    userBookmarksIdx: index("idx_pg_bookmarks_user").on(t.userId, t.createdAt),
  })
);

export const reputationEvents = pgTable(
  "reputation_events",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedByDefaultAsIdentity(),
    recipientUserId: uuid("recipient_user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    actorUserId: uuid("actor_user_id").references(() => profiles.id, {
      onDelete: "set null",
    }),
    eventType: text("event_type").notNull(),
    targetType: text("target_type").notNull(),
    targetId: bigint("target_id", { mode: "number" }).notNull(),
    delta: integer("delta").notNull(),
    idempotencyKey: text("idempotency_key").notNull().unique(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    recipientIdx: index("idx_pg_rep_recipient").on(t.recipientUserId, t.createdAt),
    targetIdx: index("idx_pg_rep_target").on(t.targetType, t.targetId),
  })
);

export const badges = pgTable("badges", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  iconKey: text("icon_key").notNull().default("award"),
  tier: text("tier").notNull().default("bronze"),
  criteriaJson: jsonb("criteria_json").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const userBadges = pgTable(
  "user_badges",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedByDefaultAsIdentity(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    badgeId: integer("badge_id")
      .notNull()
      .references(() => badges.id, { onDelete: "cascade" }),
    isFeatured: boolean("is_featured").notNull().default(false),
    awardedAt: timestamp("awarded_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    uniqueUserBadge: uniqueIndex("idx_pg_user_badges_unique").on(t.userId, t.badgeId),
  })
);

export const topicFollows = pgTable(
  "topic_follows",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedByDefaultAsIdentity(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    topicId: integer("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    uniqueTopicFollow: uniqueIndex("idx_pg_topic_follows_unique").on(t.userId, t.topicId),
  })
);

export const userFollows = pgTable(
  "user_follows",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedByDefaultAsIdentity(),
    followerId: uuid("follower_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    followingId: uuid("following_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    uniqueUserFollow: uniqueIndex("idx_pg_user_follows_unique").on(
      t.followerId,
      t.followingId
    ),
  })
);

export const notifications = pgTable(
  "notifications",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedByDefaultAsIdentity(),
    recipientId: uuid("recipient_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    actorId: uuid("actor_id").references(() => profiles.id, { onDelete: "set null" }),
    kind: text("kind").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: bigint("entity_id", { mode: "number" }).notNull(),
    payloadJson: jsonb("payload_json").$type<Record<string, unknown>>().notNull().default({}),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    recipientIdx: index("idx_pg_notifications_recipient").on(t.recipientId, t.createdAt),
  })
);

export const reports = pgTable(
  "reports",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedByDefaultAsIdentity(),
    reporterId: uuid("reporter_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    targetType: text("target_type").notNull(),
    targetId: bigint("target_id", { mode: "number" }).notNull(),
    reason: text("reason").notNull(),
    details: text("details").notNull().default(""),
    status: text("status").notNull().default("open"),
    resolvedBy: uuid("resolved_by").references(() => profiles.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    uniqueReport: uniqueIndex("idx_pg_reports_unique").on(
      t.reporterId,
      t.targetType,
      t.targetId
    ),
  })
);

export const polls = pgTable("polls", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedByDefaultAsIdentity(),
  authorId: uuid("author_id").references(() => profiles.id, { onDelete: "set null" }),
  topicId: integer("topic_id").references(() => topics.id, { onDelete: "set null" }),
  question: text("question").notNull(),
  category: text("category").notNull().default("Tech"),
  optionsJson: jsonb("options_json")
    .$type<Array<{ label: string; votes: number }>>()
    .notNull()
    .default([]),
  totalVotes: integer("total_votes").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const pollVotes = pgTable(
  "poll_votes",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedByDefaultAsIdentity(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    pollId: bigint("poll_id", { mode: "number" })
      .notNull()
      .references(() => polls.id, { onDelete: "cascade" }),
    optionIndex: integer("option_index").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    uniquePollVote: uniqueIndex("idx_pg_poll_votes_unique").on(t.userId, t.pollId),
  })
);

export const marketSnapshots = pgTable("market_snapshots", {
  id: serial("id").primaryKey(),
  symbol: text("symbol").notNull().unique(),
  name: text("name").notNull(),
  price: doublePrecision("price").notNull(),
  changePct: doublePrecision("change_pct").notNull(),
  kind: text("kind").notNull().default("crypto"),
  sparklineJson: jsonb("sparkline_json").$type<number[]>().notNull().default([]),
  isLive: boolean("is_live").notNull().default(false),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const subscribers = pgTable("subscribers", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  topicsJson: jsonb("topics_json").$type<string[]>().notNull().default(["AI", "Tech", "Markets"]),
  status: text("status").notNull().default("active"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const syncRuns = pgTable("sync_runs", {
  id: serial("id").primaryKey(),
  source: text("source").notNull(),
  insertedCount: integer("inserted_count").notNull().default(0),
  status: text("status").notNull().default("ok"),
  message: text("message").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const legacyAnonymousEngagements = pgTable(
  "legacy_anonymous_engagements",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedByDefaultAsIdentity(),
    sourceTable: text("source_table").notNull(),
    legacyReaderId: text("legacy_reader_id").notNull(),
    targetId: bigint("target_id", { mode: "number" }).notNull().default(0),
    subKey: text("sub_key").notNull().default(""),
    payloadJson: jsonb("payload_json").$type<Record<string, unknown>>().notNull().default({}),
    originalCreatedAt: timestamp("original_created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    migratedAt: timestamp("migrated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    uniqueLegacyRecord: uniqueIndex("idx_pg_legacy_anon_unique").on(
      t.sourceTable,
      t.legacyReaderId,
      t.targetId,
      t.subKey
    ),
    readerIdx: index("idx_pg_legacy_anon_reader").on(t.legacyReaderId),
  })
);

export const postReactions = pgTable(
  "post_reactions",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedByDefaultAsIdentity(),
    postId: bigint("post_id", { mode: "number" })
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    reaction: text("reaction").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    uniquePostReaction: uniqueIndex("idx_pg_post_reactions_unique").on(
      t.postId,
      t.userId,
      t.reaction
    ),
    userReactionsIdx: index("idx_pg_post_reactions_user").on(t.userId, t.createdAt),
  })
);

export const userWatchlists = pgTable("user_watchlists", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => profiles.id, { onDelete: "cascade" }),
  topicsJson: jsonb("topics_json").$type<string[]>().notNull().default(["AI", "Dev", "Markets"]),
  keywordsJson: jsonb("keywords_json")
    .$type<string[]>()
    .notNull()
    .default(["Reasoning", "Silicon", "Agents", "Rust"]),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
