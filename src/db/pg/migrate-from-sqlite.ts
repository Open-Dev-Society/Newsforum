import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { getPgDb, isPostgresConfigured } from "./index";

export type PgQueryFn = (
  sqlText: string,
  params?: unknown[]
) => Promise<Array<Record<string, unknown>>>;

export interface SqliteSnapshot {
  stories: Array<{
    id: number;
    slug: string;
    title: string;
    summary: string;
    crispyTakeJson: string;
    whyItMatters: string;
    bullCase: string;
    bearCase: string;
    signalScore: number;
    body: string;
    category: string;
    sourceName: string;
    sourceUrl: string;
    domain: string;
    author: string;
    readMinutes: number;
    coverVariant: string;
    isFeatured: number;
    isBreaking: number;
    upvotes: number;
    fireCount: number;
    mindblownCount: number;
    bullishCount: number;
    skepticCount: number;
    commentCount: number;
    repoStatsJson: string;
    publishedAt: string;
    createdAt: string;
  }>;
  comments: Array<{
    id: number;
    storyId: number;
    parentId: number | null;
    authorName: string;
    authorTag: string;
    stance: string;
    body: string;
    upvotes: number;
    createdAt: string;
  }>;
  marketSnapshots: Array<{
    id: number;
    symbol: string;
    name: string;
    price: number;
    changePct: number;
    kind: string;
    sparklineJson: string;
    isLive: number;
    updatedAt: string;
  }>;
  polls: Array<{
    id: number;
    question: string;
    category: string;
    optionsJson: string;
    totalVotes: number;
    createdAt: string;
  }>;
  subscribers: Array<{
    id: number;
    email: string;
    topicsJson: string;
    status: string;
    createdAt: string;
  }>;
  syncRuns: Array<{
    id: number;
    source: string;
    insertedCount: number;
    status: string;
    message: string;
    createdAt: string;
  }>;
  storyReactions: Array<{
    id: number;
    readerId: string;
    storyId: number;
    reaction: string;
    createdAt: string;
  }>;
  pollVotes: Array<{
    id: number;
    readerId: string;
    pollId: number;
    optionIndex: number;
    createdAt: string;
  }>;
  bookmarks: Array<{
    id: number;
    readerId: string;
    storyId: number;
    createdAt: string;
  }>;
  watchlists: Array<{
    id: number;
    readerId: string;
    topicsJson: string;
    keywordsJson: string;
    updatedAt: string;
  }>;
}

export interface TransformedPgBundle {
  posts: Array<{
    id: number;
    slug: string;
    topicSlug: string;
    title: string;
    summary: string;
    body: string;
    crispyTakeJson: string[];
    whyItMatters: string;
    bullCase: string;
    bearCase: string;
    signalScore: number;
    sourceName: string;
    sourceUrl: string;
    domain: string;
    authorLabel: string;
    readMinutes: number;
    coverVariant: string;
    isFeatured: boolean;
    isBreaking: boolean;
    status: "published";
    approvalRewarded: boolean;
    upvoteCount: number;
    downvoteCount: number;
    voteScore: number;
    commentCount: number;
    bookmarkCount: number;
    hotScore: number;
    repoStatsJson: Record<string, unknown>;
    publishedAt: Date;
    createdAt: Date;
  }>;
  comments: Array<{
    id: number;
    postId: number;
    parentCommentId: number | null;
    authorName: string;
    authorTag: string;
    stance: "Builder" | "Skeptic" | "Analyst" | "Member";
    body: string;
    upvoteCount: number;
    downvoteCount: number;
    voteScore: number;
    createdAt: Date;
  }>;
  marketSnapshots: Array<{
    symbol: string;
    name: string;
    price: number;
    changePct: number;
    kind: string;
    sparklineJson: number[];
    isLive: boolean;
    updatedAt: Date;
  }>;
  polls: Array<{
    id: number;
    question: string;
    category: string;
    optionsJson: Array<{ label: string; votes: number }>;
    totalVotes: number;
    createdAt: Date;
  }>;
  subscribers: Array<{
    email: string;
    topicsJson: string[];
    status: string;
    createdAt: Date;
  }>;
  syncRuns: Array<{
    id: number;
    source: string;
    insertedCount: number;
    status: string;
    message: string;
    createdAt: Date;
  }>;
  legacyAnonymousEngagements: Array<{
    sourceTable: "story_reactions" | "poll_votes" | "bookmarks" | "watchlists";
    legacyReaderId: string;
    targetId: number;
    subKey: string;
    payloadJson: Record<string, unknown>;
    originalCreatedAt: Date;
  }>;
}

export function loadEnvLocalIfPresent(envFilePath = path.resolve(process.cwd(), ".env.local")): boolean {
  if (!fs.existsSync(envFilePath)) return false;
  const content = fs.readFileSync(envFilePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    if (!key || process.env[key] !== undefined) continue;
    let val = line.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    process.env[key] = val;
  }
  return true;
}

function safeJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function toTopicSlug(category: string): string {
  const slug = category.trim().toLowerCase();
  if (["ai", "tech", "markets", "startups", "dev", "science"].includes(slug)) {
    return slug;
  }
  return "tech";
}

function computeInitialHotScore(
  voteScore: number,
  commentCount: number,
  publishedAtIso: string
): number {
  const ts = new Date(publishedAtIso).getTime();
  const ageHours = Number.isNaN(ts)
    ? 24
    : Math.max(0, (Date.now() - ts) / 3_600_000);
  return Number(
    (
      (Math.max(voteScore, 0) + Math.min(commentCount, 50) * 0.6 + 1) /
      Math.pow(ageHours + 2, 1.5)
    ).toFixed(4)
  );
}

export function readSqliteSnapshot(sqlitePath: string): SqliteSnapshot {
  const db = new Database(sqlitePath, { readonly: true });
  try {
    const stories = db
      .prepare(
        `SELECT id, slug, title, summary, crispy_take_json AS crispyTakeJson,
                why_it_matters AS whyItMatters, bull_case AS bullCase, bear_case AS bearCase,
                signal_score AS signalScore, body, category, source_name AS sourceName,
                source_url AS sourceUrl, domain, author, read_minutes AS readMinutes,
                cover_variant AS coverVariant, is_featured AS isFeatured, is_breaking AS isBreaking,
                upvotes, fire_count AS fireCount, mindblown_count AS mindblownCount,
                bullish_count AS bullishCount, skeptic_count AS skepticCount,
                comment_count AS commentCount, repo_stats_json AS repoStatsJson,
                published_at AS publishedAt, created_at AS createdAt
         FROM stories ORDER BY id ASC`
      )
      .all() as SqliteSnapshot["stories"];

    const comments = db
      .prepare(
        `SELECT id, story_id AS storyId, parent_id AS parentId, author_name AS authorName,
                author_tag AS authorTag, stance, body, upvotes, created_at AS createdAt
         FROM comments ORDER BY id ASC`
      )
      .all() as SqliteSnapshot["comments"];

    const marketSnapshots = db
      .prepare(
        `SELECT id, symbol, name, price, change_pct AS changePct, kind,
                sparkline_json AS sparklineJson, is_live AS isLive, updated_at AS updatedAt
         FROM market_snapshots ORDER BY id ASC`
      )
      .all() as SqliteSnapshot["marketSnapshots"];

    const polls = db
      .prepare(
        `SELECT id, question, category, options_json AS optionsJson,
                total_votes AS totalVotes, created_at AS createdAt
         FROM polls ORDER BY id ASC`
      )
      .all() as SqliteSnapshot["polls"];

    const subscribers = db
      .prepare(
        `SELECT id, email, topics_json AS topicsJson, status, created_at AS createdAt
         FROM subscribers ORDER BY id ASC`
      )
      .all() as SqliteSnapshot["subscribers"];

    const syncRuns = db
      .prepare(
        `SELECT id, source, inserted_count AS insertedCount, status, message, created_at AS createdAt
         FROM sync_runs ORDER BY id ASC`
      )
      .all() as SqliteSnapshot["syncRuns"];

    const storyReactions = db
      .prepare(
        `SELECT id, reader_id AS readerId, story_id AS storyId, reaction, created_at AS createdAt
         FROM story_reactions ORDER BY id ASC`
      )
      .all() as SqliteSnapshot["storyReactions"];

    const pollVotes = db
      .prepare(
        `SELECT id, reader_id AS readerId, poll_id AS pollId, option_index AS optionIndex,
                created_at AS createdAt
         FROM poll_votes ORDER BY id ASC`
      )
      .all() as SqliteSnapshot["pollVotes"];

    const bookmarks = db
      .prepare(
        `SELECT id, reader_id AS readerId, story_id AS storyId, created_at AS createdAt
         FROM bookmarks ORDER BY id ASC`
      )
      .all() as SqliteSnapshot["bookmarks"];

    const watchlists = db
      .prepare(
        `SELECT id, reader_id AS readerId, topics_json AS topicsJson,
                keywords_json AS keywordsJson, updated_at AS updatedAt
         FROM watchlists ORDER BY id ASC`
      )
      .all() as SqliteSnapshot["watchlists"];

    return {
      stories,
      comments,
      marketSnapshots,
      polls,
      subscribers,
      syncRuns,
      storyReactions,
      pollVotes,
      bookmarks,
      watchlists,
    };
  } finally {
    db.close();
  }
}

export function transformSqliteToPgData(snapshot: SqliteSnapshot): TransformedPgBundle {
  const validStances = new Set(["Builder", "Skeptic", "Analyst", "Member"]);

  const bookmarkCountByStory = new Map<number, number>();
  for (const b of snapshot.bookmarks) {
    bookmarkCountByStory.set(b.storyId, (bookmarkCountByStory.get(b.storyId) ?? 0) + 1);
  }

  const posts = snapshot.stories.map((s) => {
    const repoStats = safeJson<Record<string, unknown>>(s.repoStatsJson, {});
    return {
      id: s.id,
      slug: s.slug,
      topicSlug: toTopicSlug(s.category),
      title: s.title.slice(0, 240),
      summary: s.summary,
      body: s.body,
      crispyTakeJson: safeJson<string[]>(s.crispyTakeJson, []),
      whyItMatters: s.whyItMatters,
      bullCase: s.bullCase,
      bearCase: s.bearCase,
      signalScore: s.signalScore ?? 78,
      sourceName: s.sourceName,
      sourceUrl: s.sourceUrl,
      domain: s.domain,
      authorLabel: s.author || "Dear Localhost Desk",
      readMinutes: s.readMinutes || 2,
      coverVariant: s.coverVariant || "neural-orb",
      isFeatured: Boolean(s.isFeatured),
      isBreaking: Boolean(s.isBreaking),
      status: "published" as const,
      approvalRewarded: false,
      upvoteCount: Math.max(0, s.upvotes),
      downvoteCount: 0,
      voteScore: Math.max(0, s.upvotes),
      commentCount: Math.max(0, s.commentCount),
      bookmarkCount: bookmarkCountByStory.get(s.id) ?? 0,
      hotScore: computeInitialHotScore(s.upvotes, s.commentCount, s.publishedAt),
      repoStatsJson: {
        ...repoStats,
        legacyReactions: {
          fireCount: s.fireCount ?? 0,
          mindblownCount: s.mindblownCount ?? 0,
          bullishCount: s.bullishCount ?? 0,
          skepticCount: s.skepticCount ?? 0,
        },
      },
      publishedAt: new Date(s.publishedAt),
      createdAt: new Date(s.createdAt),
    };
  });

  // Topological sort ensures parent comments always insert before nested replies
  const orderedComments: SqliteSnapshot["comments"] = [];
  const seen = new Set<number>();
  const pending = [...snapshot.comments];
  let safety = 0;
  while (pending.length > 0 && safety < 25) {
    safety++;
    for (let i = 0; i < pending.length; ) {
      const c = pending[i];
      if (c.parentId === null || seen.has(c.parentId)) {
        orderedComments.push(c);
        seen.add(c.id);
        pending.splice(i, 1);
      } else {
        i++;
      }
    }
  }
  for (const orphan of pending) {
    orderedComments.push({ ...orphan, parentId: null });
  }

  const comments = orderedComments.map((c) => {
    const stance = validStances.has(c.stance)
      ? (c.stance as "Builder" | "Skeptic" | "Analyst" | "Member")
      : "Member";
    return {
      id: c.id,
      postId: c.storyId,
      parentCommentId: c.parentId,
      authorName: c.authorName,
      authorTag: c.authorTag || "Member",
      stance,
      body: c.body.length >= 3 ? c.body.slice(0, 3000) : `${c.body} (migrated)`,
      upvoteCount: Math.max(0, c.upvotes),
      downvoteCount: 0,
      voteScore: Math.max(0, c.upvotes),
      createdAt: new Date(c.createdAt),
    };
  });

  const marketSnapshots = snapshot.marketSnapshots.map((m) => ({
    symbol: m.symbol,
    name: m.name,
    price: m.price,
    changePct: m.changePct,
    kind: m.kind,
    sparklineJson: safeJson<number[]>(m.sparklineJson, []),
    isLive: Boolean(m.isLive),
    updatedAt: new Date(m.updatedAt),
  }));

  const polls = snapshot.polls.map((p) => ({
    id: p.id,
    question: p.question,
    category: p.category,
    optionsJson: safeJson<Array<{ label: string; votes: number }>>(p.optionsJson, []),
    totalVotes: Math.max(0, p.totalVotes),
    createdAt: new Date(p.createdAt),
  }));

  const subscribers = snapshot.subscribers.map((sub) => ({
    email: sub.email,
    topicsJson: safeJson<string[]>(sub.topicsJson, ["AI", "Tech", "Markets"]),
    status: sub.status,
    createdAt: new Date(sub.createdAt),
  }));

  const syncRuns = snapshot.syncRuns.map((sr) => ({
    id: sr.id,
    source: sr.source,
    insertedCount: sr.insertedCount,
    status: sr.status,
    message: sr.message,
    createdAt: new Date(sr.createdAt),
  }));

  const legacyAnonymousEngagements: TransformedPgBundle["legacyAnonymousEngagements"] = [
    ...snapshot.storyReactions.map((r) => ({
      sourceTable: "story_reactions" as const,
      legacyReaderId: r.readerId,
      targetId: r.storyId,
      subKey: r.reaction,
      payloadJson: { reaction: r.reaction, storyId: r.storyId },
      originalCreatedAt: new Date(r.createdAt),
    })),
    ...snapshot.pollVotes.map((pv) => ({
      sourceTable: "poll_votes" as const,
      legacyReaderId: pv.readerId,
      targetId: pv.pollId,
      subKey: "vote",
      payloadJson: { pollId: pv.pollId, optionIndex: pv.optionIndex },
      originalCreatedAt: new Date(pv.createdAt),
    })),
    ...snapshot.bookmarks.map((b) => ({
      sourceTable: "bookmarks" as const,
      legacyReaderId: b.readerId,
      targetId: b.storyId,
      subKey: "bookmark",
      payloadJson: { storyId: b.storyId },
      originalCreatedAt: new Date(b.createdAt),
    })),
    ...snapshot.watchlists.map((w) => ({
      sourceTable: "watchlists" as const,
      legacyReaderId: w.readerId,
      targetId: 0,
      subKey: "watchlist",
      payloadJson: {
        topics: safeJson<string[]>(w.topicsJson, []),
        keywords: safeJson<string[]>(w.keywordsJson, []),
      },
      originalCreatedAt: new Date(w.updatedAt),
    })),
  ];

  return {
    posts,
    comments,
    marketSnapshots,
    polls,
    subscribers,
    syncRuns,
    legacyAnonymousEngagements,
  };
}

export async function createConsistentSqliteBackup(
  sqlitePath: string,
  backupPath: string
): Promise<void> {
  const db = new Database(sqlitePath, { readonly: true });
  try {
    await db.backup(backupPath);
  } finally {
    db.close();
  }
}

export async function executePgMigration(
  bundle: TransformedPgBundle,
  queryFn: PgQueryFn
): Promise<void> {
  const topicRows = (await queryFn(`SELECT id, slug FROM public.topics`)) as Array<{
    id: number;
    slug: string;
  }>;
  const topicMap = new Map(topicRows.map((t) => [t.slug, Number(t.id)]));
  const fallbackTopicId = topicMap.get("tech") ?? topicRows[0]?.id;
  if (!fallbackTopicId) {
    throw new Error("Topics table must be seeded (run 0001_initial_community.sql first).");
  }

  for (const p of bundle.posts) {
    const topicId = topicMap.get(p.topicSlug) ?? fallbackTopicId;
    await queryFn(
      `INSERT INTO public.posts (
        id, slug, author_id, topic_id, title, summary, body, crispy_take_json,
        why_it_matters, bull_case, bear_case, signal_score, source_name, source_url,
        domain, author_label, read_minutes, cover_variant, is_featured, is_breaking,
        status, approval_rewarded, upvote_count, downvote_count, vote_score,
        comment_count, bookmark_count, hot_score, repo_stats_json, published_at, created_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10, $11, $12, $13, $14,
        $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28,
        $29::jsonb, $30, $31
      )
      ON CONFLICT DO NOTHING`,
      [
        p.id,
        p.slug,
        null,
        topicId,
        p.title,
        p.summary,
        p.body,
        JSON.stringify(p.crispyTakeJson),
        p.whyItMatters,
        p.bullCase,
        p.bearCase,
        p.signalScore,
        p.sourceName,
        p.sourceUrl,
        p.domain,
        p.authorLabel,
        p.readMinutes,
        p.coverVariant,
        p.isFeatured,
        p.isBreaking,
        p.status,
        p.approvalRewarded,
        p.upvoteCount,
        p.downvoteCount,
        p.voteScore,
        p.commentCount,
        p.bookmarkCount,
        p.hotScore,
        JSON.stringify(p.repoStatsJson),
        p.publishedAt.toISOString(),
        p.createdAt.toISOString(),
      ]
    );
  }

  for (const c of bundle.comments) {
    await queryFn(
      `INSERT INTO public.comments (
        id, post_id, parent_comment_id, author_id, author_name, author_tag,
        stance, body, upvote_count, downvote_count, vote_score, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      ON CONFLICT (id) DO NOTHING`,
      [
        c.id,
        c.postId,
        c.parentCommentId,
        null,
        c.authorName,
        c.authorTag,
        c.stance,
        c.body,
        c.upvoteCount,
        c.downvoteCount,
        c.voteScore,
        c.createdAt.toISOString(),
      ]
    );
  }

  for (const m of bundle.marketSnapshots) {
    await queryFn(
      `INSERT INTO public.market_snapshots (
        symbol, name, price, change_pct, kind, sparkline_json, is_live, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8)
      ON CONFLICT (symbol) DO NOTHING`,
      [
        m.symbol,
        m.name,
        m.price,
        m.changePct,
        m.kind,
        JSON.stringify(m.sparklineJson),
        m.isLive,
        m.updatedAt.toISOString(),
      ]
    );
  }

  for (const poll of bundle.polls) {
    await queryFn(
      `INSERT INTO public.polls (
        id, question, category, options_json, total_votes, created_at
      ) VALUES ($1, $2, $3, $4::jsonb, $5, $6)
      ON CONFLICT (id) DO NOTHING`,
      [
        poll.id,
        poll.question,
        poll.category,
        JSON.stringify(poll.optionsJson),
        poll.totalVotes,
        poll.createdAt.toISOString(),
      ]
    );
  }

  for (const sub of bundle.subscribers) {
    await queryFn(
      `INSERT INTO public.subscribers (email, topics_json, status, created_at)
       VALUES ($1, $2::jsonb, $3, $4)
       ON CONFLICT (email) DO NOTHING`,
      [sub.email, JSON.stringify(sub.topicsJson), sub.status, sub.createdAt.toISOString()]
    );
  }

  for (const sr of bundle.syncRuns) {
    await queryFn(
      `INSERT INTO public.sync_runs (id, source, inserted_count, status, message, created_at)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (id) DO NOTHING`,
      [
        sr.id,
        sr.source,
        sr.insertedCount,
        sr.status,
        sr.message,
        sr.createdAt.toISOString(),
      ]
    );
  }

  for (const legacy of bundle.legacyAnonymousEngagements) {
    await queryFn(
      `INSERT INTO public.legacy_anonymous_engagements (
        source_table, legacy_reader_id, target_id, sub_key, payload_json, original_created_at
      ) VALUES ($1, $2, $3, $4, $5::jsonb, $6)
      ON CONFLICT (source_table, legacy_reader_id, target_id, sub_key) DO NOTHING`,
      [
        legacy.sourceTable,
        legacy.legacyReaderId,
        legacy.targetId,
        legacy.subKey,
        JSON.stringify(legacy.payloadJson),
        legacy.originalCreatedAt.toISOString(),
      ]
    );
  }

  // Synchronize Postgres sequences safely above max inserted IDs
  const seqTables = [
    "public.posts",
    "public.comments",
    "public.polls",
    "public.market_snapshots",
    "public.subscribers",
    "public.sync_runs",
    "public.legacy_anonymous_engagements",
  ];
  for (const table of seqTables) {
    await queryFn(
      `SELECT setval(pg_get_serial_sequence('${table}', 'id'), COALESCE((SELECT MAX(id) FROM ${table}), 1), (SELECT COUNT(*) > 0 FROM ${table}))`
    );
  }
}

export async function migrateSqliteToPostgres(options?: {
  sqlitePath?: string;
  dryRun?: boolean;
}) {
  const sqlitePath = path.resolve(
    options?.sqlitePath || process.env.DATABASE_PATH || "./data/openforum.db"
  );
  if (!fs.existsSync(sqlitePath)) {
    throw new Error(`SQLite file not found: ${sqlitePath}`);
  }

  const backupPath = `${sqlitePath}.backup-migrate-${Date.now()}`;
  await createConsistentSqliteBackup(sqlitePath, backupPath);

  const snapshot = readSqliteSnapshot(sqlitePath);
  const bundle = transformSqliteToPgData(snapshot);
  const dryRun = options?.dryRun ?? !isPostgresConfigured();

  if (dryRun) {
    return {
      mode: "dry-run" as const,
      backupPath,
      counts: {
        posts: bundle.posts.length,
        comments: bundle.comments.length,
        marketSnapshots: bundle.marketSnapshots.length,
        polls: bundle.polls.length,
        subscribers: bundle.subscribers.length,
        syncRuns: bundle.syncRuns.length,
        legacyAnonymousEngagements: bundle.legacyAnonymousEngagements.length,
        legacyBreakdown: {
          storyReactions: snapshot.storyReactions.length,
          pollVotes: snapshot.pollVotes.length,
          bookmarks: snapshot.bookmarks.length,
          watchlists: snapshot.watchlists.length,
        },
      },
    };
  }

  const { sql } = getPgDb();
  await sql.begin(async (tx) => {
    const queryFn: PgQueryFn = (text, params = []) =>
      tx.unsafe(text, params as never[]) as Promise<Array<Record<string, unknown>>>;
    await executePgMigration(bundle, queryFn);
  });

  return {
    mode: "executed" as const,
    backupPath,
    counts: {
      posts: bundle.posts.length,
      comments: bundle.comments.length,
      marketSnapshots: bundle.marketSnapshots.length,
      polls: bundle.polls.length,
      subscribers: bundle.subscribers.length,
      syncRuns: bundle.syncRuns.length,
      legacyAnonymousEngagements: bundle.legacyAnonymousEngagements.length,
      legacyBreakdown: {
        storyReactions: snapshot.storyReactions.length,
        pollVotes: snapshot.pollVotes.length,
        bookmarks: snapshot.bookmarks.length,
        watchlists: snapshot.watchlists.length,
      },
    },
  };
}

if (require.main === module) {
  loadEnvLocalIfPresent();
  const executeFlag = process.argv.includes("--execute");
  migrateSqliteToPostgres({ dryRun: !executeFlag })
    .then((summary) => {
      console.log(JSON.stringify(summary, null, 2));
      process.exit(0);
    })
    .catch((err) => {
      console.error("[migrate-from-sqlite]", err);
      process.exit(1);
    });
}
