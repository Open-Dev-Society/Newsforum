import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getDb, resetDbForTests } from "@/db";
import * as schema from "@/db/schema";
import {
  executePgMigration,
  loadEnvLocalIfPresent,
  migrateSqliteToPostgres,
  readSqliteSnapshot,
  transformSqliteToPgData,
  type PgQueryFn,
} from "@/db/pg/migrate-from-sqlite";
import { getPgDb, isPostgresConfigured } from "@/db/pg";
import {
  getSupabasePublicConfig,
  isSafeInternalRedirect,
  isSupabaseConfigured,
} from "@/lib/supabase/config";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { requireAuthenticatedUser } from "@/lib/supabase/server";
import { GET as getAuthSession } from "@/app/api/auth/session/route";

const MIGRATION_0001 = fs.readFileSync(
  path.resolve(process.cwd(), "src/db/pg/migrations/0001_initial_community.sql"),
  "utf8"
);
const MIGRATION_0002 = fs.readFileSync(
  path.resolve(process.cwd(), "src/db/pg/migrations/0002_rls_and_security.sql"),
  "utf8"
);

const ORIGINAL_ENV = { ...process.env };

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
  vi.restoreAllMocks();
});

async function createDisposablePostgres(): Promise<{
  pg: PGlite;
  queryFn: PgQueryFn;
}> {
  const pg = new PGlite();

  // Minimal Supabase auth & role shim strictly for local disposable Postgres tests
  await pg.exec(`
    DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon; END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated; END IF;
    END $$;

    CREATE SCHEMA IF NOT EXISTS auth;
    CREATE TABLE IF NOT EXISTS auth.users (
      id uuid PRIMARY KEY,
      email text,
      raw_user_meta_data jsonb DEFAULT '{}'::jsonb
    );

    CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
      SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid;
    $$;
    CREATE OR REPLACE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$
      SELECT NULLIF(current_setting('request.jwt.claim.role', true), '');
    $$;

    GRANT USAGE ON SCHEMA auth TO anon, authenticated;
    GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA auth TO anon, authenticated;
    GRANT USAGE ON SCHEMA public TO anon, authenticated;
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO anon, authenticated;
  `);

  await pg.exec(MIGRATION_0001);
  await pg.exec(MIGRATION_0002);

  await pg.exec(`
    GRANT USAGE ON SCHEMA public TO anon, authenticated;
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
    GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon;
    GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
  `);

  const queryFn: PgQueryFn = async (text, params = []) => {
    const res = await pg.query(text, params);
    return res.rows as Array<Record<string, unknown>>;
  };

  return { pg, queryFn };
}

describe("Phase 2 — PostgreSQL Schema, RLS Policies & Immutability Audits", () => {
  const REQUIRED_TABLES = [
    "profiles",
    "topics",
    "posts",
    "post_votes",
    "comments",
    "comment_votes",
    "bookmarks",
    "reputation_events",
    "badges",
    "user_badges",
    "topic_follows",
    "user_follows",
    "notifications",
    "reports",
    "polls",
    "poll_votes",
    "market_snapshots",
    "subscribers",
    "sync_runs",
    "legacy_anonymous_engagements",
  ];

  it("enables Row Level Security on all 20 application tables", () => {
    for (const table of REQUIRED_TABLES) {
      expect(MIGRATION_0002).toContain(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY;`);
    }
  });

  it("locks down reputation_events, user_badges, sync_runs, legacy archive, and counter updates", () => {
    expect(MIGRATION_0002).toContain("prevent_reputation_ledger_mutation");
    expect(MIGRATION_0002).toContain("protect_profile_privileged_fields");
    expect(MIGRATION_0002).toContain("protect_post_privileged_fields");
    expect(MIGRATION_0002).toContain("protect_comment_privileged_fields");

    expect(MIGRATION_0002).not.toMatch(/FOR\s+(INSERT|UPDATE|DELETE|ALL)\s+.*\s+ON\s+public\.reputation_events/i);
    expect(MIGRATION_0002).not.toMatch(/FOR\s+(INSERT|UPDATE|DELETE|ALL)\s+.*\s+ON\s+public\.user_badges/i);
    expect(MIGRATION_0002).not.toMatch(/ON\s+public\.sync_runs/i);
    expect(MIGRATION_0002).not.toMatch(/CREATE POLICY.*ON\s+public\.legacy_anonymous_engagements/i);
  });

  it("enforces relational integrity, unique constraints, and non-gated downvoting", () => {
    expect(MIGRATION_0001).toContain("idx_pg_post_votes_unique");
    expect(MIGRATION_0001).toContain("idx_pg_comment_votes_unique");
    expect(MIGRATION_0001).toContain("idx_pg_bookmarks_unique");
    expect(MIGRATION_0001).toContain("idx_pg_legacy_anon_unique");
    expect(MIGRATION_0001).toContain("idempotency_key text NOT NULL UNIQUE");
    expect(MIGRATION_0001).toContain("validate_comment_parent");
    expect(MIGRATION_0001).toContain("value smallint NOT NULL CHECK (value IN (1, -1))");
    expect(MIGRATION_0001).not.toMatch(/post_votes.*reputation_score/i);
  });
});

describe("Phase 2 — Authentication, Open-Redirect & Env Loader Guards", () => {
  it("sanitizes post-auth redirects to prevent open-redirect attacks", () => {
    expect(isSafeInternalRedirect("/forum")).toBe("/forum");
    expect(isSafeInternalRedirect("/story/some-slug?tab=forum")).toBe("/story/some-slug?tab=forum");
    expect(isSafeInternalRedirect("//evil.com")).toBe("/");
    expect(isSafeInternalRedirect("https://evil.com/phish")).toBe("/");
    expect(isSafeInternalRedirect("/\\evil.com")).toBe("/");
    expect(isSafeInternalRedirect("javascript:alert(1)")).toBe("/");
    expect(isSafeInternalRedirect(undefined)).toBe("/");
  });

  it("separates public reads cleanly and fails closed on missing auth/server config", async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.DATABASE_URL;

    expect(isSupabaseConfigured()).toBe(false);
    expect(getSupabasePublicConfig().configured).toBe(false);
    expect(isPostgresConfigured()).toBe(false);
    expect(() => getPgDb()).toThrow(/DATABASE_URL/i);
    expect(() => createSupabaseAdminClient()).toThrow(/must be set/i);

    const sessionRes = await getAuthSession();
    expect(sessionRes.status).toBe(200);
    expect(await sessionRes.json()).toEqual({ configured: false, user: null });

    const unconfiguredAuth = await requireAuthenticatedUser();
    expect(unconfiguredAuth.user).toBeNull();
    expect(unconfiguredAuth.errorResponse?.status).toBe(503);
  });

  it("enforces 401 for anonymous mutations and passes valid authenticated users when configured", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-test-key";

    const denied = await requireAuthenticatedUser(async () => null);
    expect(denied.user).toBeNull();
    expect(denied.errorResponse?.status).toBe(401);

    const mockUser = {
      id: "00000000-0000-4000-8000-000000000001",
      email: "builder@kyber.dev",
    } as never;
    const allowed = await requireAuthenticatedUser(async () => mockUser);
    expect(allowed.errorResponse).toBeNull();
    expect(allowed.user?.id).toBe("00000000-0000-4000-8000-000000000001");
  });

  it("loads CLI .env.local entries safely without overwriting existing process.env vars", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "kyber-env-"));
    const envFile = path.join(tmpDir, ".env.local");
    fs.writeFileSync(
      envFile,
      '# comment\nKYBER_TEST_VAR="from_file"\nKYBER_EXISTING="should_not_override"\n'
    );
    process.env.KYBER_EXISTING = "already_set";
    delete process.env.KYBER_TEST_VAR;

    try {
      expect(loadEnvLocalIfPresent(envFile)).toBe(true);
      expect(process.env.KYBER_TEST_VAR).toBe("from_file");
      expect(process.env.KYBER_EXISTING).toBe("already_set");
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

describe("Phase 2 — Disposable PostgreSQL Double-Migration, Sequences & Trigger Security", () => {
  it(
    "runs SQLite -> Postgres migration twice with zero duplicates, preserves legacy archive, and enforces triggers & RLS",
    async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "kyber-pgtest-"));
    const tmpDb = path.join(tmpDir, "source.db");
    let dryBackup = "";

    const { pg, queryFn } = await createDisposablePostgres();

    try {
      // Seed realistic SQLite fixture including WAL writes (bookmarks, reactions, poll_votes, watchlists, sync_runs, nested comments)
      process.env.DATABASE_PATH = tmpDb;
      resetDbForTests();
      const { db } = getDb();

      const stories = db.select().from(schema.stories).all();
      const firstStory = stories[0];

      const rootComment = db
        .insert(schema.comments)
        .values({
          storyId: firstStory.id,
          parentId: null,
          authorName: "Alice",
          authorTag: "Systems",
          stance: "Builder",
          body: "Root architecture benchmark note.",
          upvotes: 12,
          createdAt: new Date().toISOString(),
        })
        .returning()
        .get();

      const childComment = db
        .insert(schema.comments)
        .values({
          storyId: firstStory.id,
          parentId: rootComment.id,
          authorName: "Bob",
          authorTag: "Skeptic",
          stance: "Skeptic",
          body: "Nested reply validating cold-start behavior.",
          upvotes: 5,
          createdAt: new Date().toISOString(),
        })
        .returning()
        .get();

      db.insert(schema.storyReactions)
        .values({
          readerId: "legacy-reader-uuid-1",
          storyId: firstStory.id,
          reaction: "bullish",
          createdAt: new Date().toISOString(),
        })
        .run();

      db.insert(schema.bookmarks)
        .values({
          readerId: "legacy-reader-uuid-1",
          storyId: firstStory.id,
          createdAt: new Date().toISOString(),
        })
        .run();

      db.insert(schema.pollVotes)
        .values({
          readerId: "legacy-reader-uuid-2",
          pollId: 1,
          optionIndex: 0,
          createdAt: new Date().toISOString(),
        })
        .run();

      db.insert(schema.watchlists)
        .values({
          readerId: "legacy-reader-uuid-1",
          topicsJson: JSON.stringify(["AI", "Dev"]),
          keywordsJson: JSON.stringify(["Rust"]),
          updatedAt: new Date().toISOString(),
        })
        .run();

      // Verify WAL backup consistency via dry-run API before closing active handle
      const dryRun = await migrateSqliteToPostgres({ sqlitePath: tmpDb, dryRun: true });
      dryBackup = dryRun.backupPath;
      expect(dryRun.counts.legacyAnonymousEngagements).toBe(4);
      expect(dryRun.counts.legacyBreakdown).toEqual({
        storyReactions: 1,
        pollVotes: 1,
        bookmarks: 1,
        watchlists: 1,
      });

      resetDbForTests();

      const snapshot = readSqliteSnapshot(tmpDb);
      const bundle = transformSqliteToPgData(snapshot);
      const rootIdx = bundle.comments.findIndex((c) => c.id === rootComment.id);
      const childIdx = bundle.comments.findIndex((c) => c.id === childComment.id);
      expect(childIdx).toBeGreaterThan(rootIdx);

      // Run 1 into disposable PostgreSQL
      await executePgMigration(bundle, queryFn);
      // Run 2 (idempotent retry) into the SAME disposable PostgreSQL
      await executePgMigration(bundle, queryFn);

      const postCount = (await pg.query<{ c: number }>("SELECT count(*)::int AS c FROM public.posts")).rows[0].c;
      const commentCount = (await pg.query<{ c: number }>("SELECT count(*)::int AS c FROM public.comments")).rows[0].c;
      const syncCount = (await pg.query<{ c: number }>("SELECT count(*)::int AS c FROM public.sync_runs")).rows[0].c;
      const legacyCount = (await pg.query<{ c: number }>("SELECT count(*)::int AS c FROM public.legacy_anonymous_engagements")).rows[0].c;
      const marketCount = (await pg.query<{ c: number }>("SELECT count(*)::int AS c FROM public.market_snapshots")).rows[0].c;
      const pollCount = (await pg.query<{ c: number }>("SELECT count(*)::int AS c FROM public.polls")).rows[0].c;

      expect(postCount).toBe(bundle.posts.length);
      expect(commentCount).toBe(bundle.comments.length);
      expect(syncCount).toBe(bundle.syncRuns.length);
      expect(legacyCount).toBe(4);
      expect(marketCount).toBe(6);
      expect(pollCount).toBe(2);

      // Sequence test: inserting a new sync_run auto-assigns an ID strictly > max SQLite id
      const nextSync = await pg.query<{ id: number }>(
        `INSERT INTO public.sync_runs (source, inserted_count) VALUES ('test-seq', 0) RETURNING id`
      );
      expect(nextSync.rows[0].id).toBeGreaterThan(bundle.syncRuns[bundle.syncRuns.length - 1].id);

      // Auth trigger test: inserting into auth.users auto-provisions public.profiles
      const userId = "11111111-1111-4111-8111-111111111111";
      await pg.query(
        `INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES ($1, $2, $3::jsonb)`,
        [userId, "alice@kyber.dev", JSON.stringify({ preferred_username: "alice" })]
      );
      const profileRes = await pg.query<{ username: string; reputation_score: number }>(
        `SELECT username, reputation_score FROM public.profiles WHERE id = $1`,
        [userId]
      );
      expect(profileRes.rows[0].username).toMatch(/^alice_/);
      expect(profileRes.rows[0].reputation_score).toBe(0);

      // Cross-post parent comment rejection trigger test
      await expect(
        pg.query(
          `INSERT INTO public.comments (post_id, parent_comment_id, author_name, stance, body)
           VALUES ($1, $2, 'Mallory', 'Member', 'Cross-post hijack attempt')`,
          [stories[1].id, rootComment.id]
        )
      ).rejects.toThrow(/does not belong to post_id/i);

      // Privileged column protection tests as authenticated role
      await pg.query(`UPDATE public.posts SET author_id = $1 WHERE id = $2`, [userId, firstStory.id]);
      await pg.query(`UPDATE public.comments SET author_id = $1 WHERE id = $2`, [userId, rootComment.id]);

      // Simulate RLS/authenticated context inside transaction
      await pg.exec("BEGIN");
      await pg.exec(`
        SET LOCAL ROLE authenticated;
        SELECT set_config('request.jwt.claim.role', 'authenticated', true);
        SELECT set_config('request.jwt.claim.sub', '${userId}', true);
      `);

      await expect(
        pg.query(`UPDATE public.profiles SET reputation_score = 9999 WHERE id = $1`, [userId])
      ).rejects.toThrow(/Protected profile/i);
      await pg.exec("ROLLBACK");

      await pg.exec("BEGIN");
      await pg.exec(`
        SET LOCAL ROLE authenticated;
        SELECT set_config('request.jwt.claim.role', 'authenticated', true);
        SELECT set_config('request.jwt.claim.sub', '${userId}', true);
      `);
      await expect(
        pg.query(`UPDATE public.posts SET vote_score = 9999 WHERE id = $1`, [firstStory.id])
      ).rejects.toThrow(/Protected post/i);
      await pg.exec("ROLLBACK");

      await pg.exec("BEGIN");
      await pg.exec(`
        SET LOCAL ROLE authenticated;
        SELECT set_config('request.jwt.claim.role', 'authenticated', true);
        SELECT set_config('request.jwt.claim.sub', '${userId}', true);
      `);
      await expect(
        pg.query(`UPDATE public.comments SET upvote_count = 9999 WHERE id = $1`, [rootComment.id])
      ).rejects.toThrow(/Protected comment/i);
      await pg.exec("ROLLBACK");

      // Safe author comment body edit succeeds cleanly under authenticated role!
      await pg.exec("BEGIN");
      await pg.exec(`
        SET LOCAL ROLE authenticated;
        SELECT set_config('request.jwt.claim.role', 'authenticated', true);
        SELECT set_config('request.jwt.claim.sub', '${userId}', true);
      `);
      await pg.query(`UPDATE public.comments SET body = 'Edited technical note.' WHERE id = $1`, [rootComment.id]);
      // Legacy anonymous archive must NOT be readable under authenticated/anon RLS!
      const hiddenLegacy = await pg.query(`SELECT * FROM public.legacy_anonymous_engagements`);
      expect(hiddenLegacy.rows.length).toBe(0);
      await pg.exec("COMMIT");

      // Ledger immutability test
      await pg.query(
        `INSERT INTO public.reputation_events (recipient_user_id, event_type, target_type, target_id, delta, idempotency_key)
         VALUES ($1, 'post_published_approved', 'post', $2, 5, 'test:rep:1')`,
        [userId, firstStory.id]
      );
      await expect(
        pg.query(`UPDATE public.reputation_events SET delta = 500 WHERE idempotency_key = 'test:rep:1'`)
      ).rejects.toThrow(/append-only/i);
      await expect(
        pg.query(`DELETE FROM public.reputation_events WHERE idempotency_key = 'test:rep:1'`)
      ).rejects.toThrow(/append-only/i);
    } finally {
      await pg.close();
      resetDbForTests();
      if (dryBackup && fs.existsSync(dryBackup)) fs.unlinkSync(dryBackup);
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  },
  30_000
  );
});
