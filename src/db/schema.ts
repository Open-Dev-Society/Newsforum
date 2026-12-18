import { integer, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const stories = sqliteTable("stories", {
  memberId: text("member_id"),
  id: integer("id").primaryKey({ autoIncrement: true }),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  summary: text("summary").notNull(),
  crispyTakeJson: text("crispy_take_json").notNull().default("[]"),
  whyItMatters: text("why_it_matters").notNull().default(""),
  bullCase: text("bull_case").notNull().default(""),
  bearCase: text("bear_case").notNull().default(""),
  signalScore: integer("signal_score").notNull().default(78),
  body: text("body").notNull().default(""),
  category: text("category").notNull().default("Tech"),
  sourceName: text("source_name").notNull(),
  sourceUrl: text("source_url").notNull(),
  domain: text("domain").notNull(),
  author: text("author").notNull().default("Dear Localhost Desk"),
  readMinutes: integer("read_minutes").notNull().default(2),
  coverVariant: text("cover_variant").notNull().default("neural-orb"),
  isFeatured: integer("is_featured", { mode: "boolean" }).notNull().default(false),
  isBreaking: integer("is_breaking", { mode: "boolean" }).notNull().default(false),
  upvotes: integer("upvotes").notNull().default(1),
  fireCount: integer("fire_count").notNull().default(0),
  mindblownCount: integer("mindblown_count").notNull().default(0),
  bullishCount: integer("bullish_count").notNull().default(0),
  skepticCount: integer("skeptic_count").notNull().default(0),
  commentCount: integer("comment_count").notNull().default(0),
  repoStatsJson: text("repo_stats_json").notNull().default("{}"),
  publishedAt: text("published_at").notNull(),
  createdAt: text("created_at").notNull(),
});

export const marketSnapshots = sqliteTable("market_snapshots", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  symbol: text("symbol").notNull().unique(),
  name: text("name").notNull(),
  price: real("price").notNull(),
  changePct: real("change_pct").notNull(),
  kind: text("kind").notNull().default("crypto"),
  sparklineJson: text("sparkline_json").notNull().default("[]"),
  isLive: integer("is_live", { mode: "boolean" }).notNull().default(false),
  updatedAt: text("updated_at").notNull(),
});

export const polls = sqliteTable("polls", {
  memberId: text("member_id"),
  id: integer("id").primaryKey({ autoIncrement: true }),
  question: text("question").notNull(),
  category: text("category").notNull().default("Tech"),
  optionsJson: text("options_json").notNull().default("[]"),
  totalVotes: integer("total_votes").notNull().default(0),
  createdAt: text("created_at").notNull(),
});

export const pollVotes = sqliteTable(
  "poll_votes",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    readerId: text("reader_id").notNull(),
    pollId: integer("poll_id")
      .notNull()
      .references(() => polls.id, { onDelete: "cascade" }),
    optionIndex: integer("option_index").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => ({
    uniquePollVote: uniqueIndex("idx_poll_votes_unique").on(table.readerId, table.pollId),
  }),
);

export const comments = sqliteTable("comments", {
  memberId: text("member_id"),
  id: integer("id").primaryKey({ autoIncrement: true }),
  storyId: integer("story_id")
    .notNull()
    .references(() => stories.id, { onDelete: "cascade" }),
  parentId: integer("parent_id"),
  authorName: text("author_name").notNull(),
  authorTag: text("author_tag").notNull().default("Member"),
  stance: text("stance").notNull().default("Member"),
  body: text("body").notNull(),
  upvotes: integer("upvotes").notNull().default(1),
  createdAt: text("created_at").notNull(),
});

export const storyReactions = sqliteTable(
  "story_reactions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    readerId: text("reader_id").notNull(),
    storyId: integer("story_id")
      .notNull()
      .references(() => stories.id, { onDelete: "cascade" }),
    reaction: text("reaction").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => ({
    uniqueReaction: uniqueIndex("idx_story_reactions_unique").on(
      table.readerId,
      table.storyId,
      table.reaction,
    ),
  }),
);

export const bookmarks = sqliteTable(
  "bookmarks",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    readerId: text("reader_id").notNull(),
    storyId: integer("story_id")
      .notNull()
      .references(() => stories.id, { onDelete: "cascade" }),
    createdAt: text("created_at").notNull(),
  },
  (table) => ({
    uniqueBookmark: uniqueIndex("idx_bookmarks_unique").on(table.readerId, table.storyId),
  }),
);

export const watchlists = sqliteTable("watchlists", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  readerId: text("reader_id").notNull().unique(),
  topicsJson: text("topics_json").notNull().default('["AI","Dev","Markets"]'),
  keywordsJson: text("keywords_json").notNull().default('["Reasoning","Silicon","Agents"]'),
  updatedAt: text("updated_at").notNull(),
});

export const subscribers = sqliteTable("subscribers", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  email: text("email").notNull().unique(),
  source: text("source").notNull().default("website"),
  topicsJson: text("topics_json").notNull().default('["AI","Tech","Markets"]'),
  status: text("status").notNull().default("active"),
  createdAt: text("created_at").notNull(),
});

export const sponsorInquiries = sqliteTable("sponsor_inquiries", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  company: text("company").notNull(),
  email: text("email").notNull(),
  brief: text("brief").notNull(),
  createdAt: text("created_at").notNull(),
});

export const syncRuns = sqliteTable("sync_runs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  source: text("source").notNull(),
  insertedCount: integer("inserted_count").notNull().default(0),
  status: text("status").notNull().default("ok"),
  message: text("message").notNull().default(""),
  createdAt: text("created_at").notNull(),
});
