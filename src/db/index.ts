import fs from "fs";
import { extraColumns, pressTables, pressIndexes } from "./press-schema";
import os from "os";
import path from "path";
import Database from "better-sqlite3";
import { drizzle, BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";
import { seedIfEmpty } from "./seed";

type OpenForumDb = BetterSQLite3Database<typeof schema>;

declare global {
  // eslint-disable-next-line no-var
  var __openforumSqlite: Database.Database | undefined;
  // eslint-disable-next-line no-var
  var __openforumDb: OpenForumDb | undefined;
  // eslint-disable-next-line no-var
  var __openforumDbPath: string | undefined;
  var __openforumSchema: string | undefined;
}

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS dev_accounts (
  id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, username TEXT NOT NULL UNIQUE,
  salt TEXT NOT NULL, hash BLOB NOT NULL
);
CREATE TABLE IF NOT EXISTS dev_sessions (
  digest TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES dev_accounts(id) ON DELETE CASCADE,
  expires INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS agent_keys (
  id TEXT PRIMARY KEY, owner TEXT NOT NULL, name TEXT NOT NULL, digest TEXT NOT NULL UNIQUE,
  suffix TEXT NOT NULL, created_at TEXT NOT NULL, last_used TEXT,
  window INTEGER NOT NULL DEFAULT 0, requests INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_keys_owner ON agent_keys(owner);
CREATE TABLE IF NOT EXISTS comment_votes (
  member_id TEXT NOT NULL, comment_id INTEGER NOT NULL REFERENCES comments(id) ON DELETE CASCADE,
  PRIMARY KEY(member_id, comment_id)
);
CREATE TABLE IF NOT EXISTS stories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  crispy_take_json TEXT NOT NULL DEFAULT '[]',
  why_it_matters TEXT NOT NULL DEFAULT '',
  bull_case TEXT NOT NULL DEFAULT '',
  bear_case TEXT NOT NULL DEFAULT '',
  signal_score INTEGER NOT NULL DEFAULT 78,
  body TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Tech',
  source_name TEXT NOT NULL,
  source_url TEXT NOT NULL,
  domain TEXT NOT NULL,
  author TEXT NOT NULL DEFAULT 'Dear Localhost Desk',
  read_minutes INTEGER NOT NULL DEFAULT 2,
  cover_variant TEXT NOT NULL DEFAULT 'neural-orb',
  is_featured INTEGER NOT NULL DEFAULT 0,
  is_breaking INTEGER NOT NULL DEFAULT 0,
  upvotes INTEGER NOT NULL DEFAULT 1,
  fire_count INTEGER NOT NULL DEFAULT 0,
  mindblown_count INTEGER NOT NULL DEFAULT 0,
  bullish_count INTEGER NOT NULL DEFAULT 0,
  skeptic_count INTEGER NOT NULL DEFAULT 0,
  comment_count INTEGER NOT NULL DEFAULT 0,
  repo_stats_json TEXT NOT NULL DEFAULT '{}',
  published_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS market_snapshots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  symbol TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  price REAL NOT NULL,
  change_pct REAL NOT NULL,
  kind TEXT NOT NULL DEFAULT 'crypto',
  sparkline_json TEXT NOT NULL DEFAULT '[]',
  is_live INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS polls (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  question TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Tech',
  options_json TEXT NOT NULL DEFAULT '[]',
  total_votes INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS poll_votes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reader_id TEXT NOT NULL,
  poll_id INTEGER NOT NULL REFERENCES polls(id) ON DELETE CASCADE,
  option_index INTEGER NOT NULL,
  created_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_poll_votes_unique ON poll_votes(reader_id, poll_id);

CREATE TABLE IF NOT EXISTS comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  story_id INTEGER NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
  parent_id INTEGER,
  author_name TEXT NOT NULL,
  author_tag TEXT NOT NULL DEFAULT 'Member',
  stance TEXT NOT NULL DEFAULT 'Member',
  body TEXT NOT NULL,
  upvotes INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_comments_story ON comments(story_id);

CREATE TABLE IF NOT EXISTS story_reactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reader_id TEXT NOT NULL,
  story_id INTEGER NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
  reaction TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_story_reactions_unique ON story_reactions(reader_id, story_id, reaction);

CREATE TABLE IF NOT EXISTS bookmarks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reader_id TEXT NOT NULL,
  story_id INTEGER NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_bookmarks_unique ON bookmarks(reader_id, story_id);

CREATE TABLE IF NOT EXISTS watchlists (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reader_id TEXT NOT NULL UNIQUE,
  topics_json TEXT NOT NULL DEFAULT '["AI","Dev","Markets"]',
  keywords_json TEXT NOT NULL DEFAULT '["Reasoning","Silicon","Agents"]',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS subscribers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  topics_json TEXT NOT NULL DEFAULT '["AI","Tech","Markets"]',
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS newsletter_deliveries (
  issue TEXT NOT NULL,
  subscriber_id INTEGER NOT NULL REFERENCES subscribers(id),
  token TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY(issue, subscriber_id)
);

CREATE TABLE IF NOT EXISTS sponsor_inquiries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  company TEXT NOT NULL,
  email TEXT NOT NULL,
  brief TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sync_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source TEXT NOT NULL,
  inserted_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'ok',
  message TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
`;

function ensureColumn(sqlite: Database.Database, table: string, column: string, defSql: string) {
  const rows = sqlite.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!rows.some((r) => r.name === column)) {
    sqlite.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${defSql}`);
  }
}

function resolveDbPath(): string {
  const configured = process.env.DATABASE_PATH?.trim();
  if (!configured) {
    if (process.env.VERCEL) {
      return path.join(os.tmpdir(), "openforum.db");
    }
    return path.resolve(process.cwd(), "data", "openforum.db");
  }
  if (configured === ":memory:") return configured;
  return path.isAbsolute(configured) ? configured : path.resolve(process.cwd(), configured);
}

export function getDb(): { db: OpenForumDb; sqlite: Database.Database } {
  const targetPath = resolveDbPath();
  const schemaKey = SCHEMA_SQL + pressTables + pressIndexes + JSON.stringify(extraColumns);

  if (
    globalThis.__openforumDb &&
    globalThis.__openforumSqlite &&
    globalThis.__openforumSchema === schemaKey &&
    globalThis.__openforumDbPath === targetPath
  ) {
    return { db: globalThis.__openforumDb, sqlite: globalThis.__openforumSqlite };
  }

  if (globalThis.__openforumSqlite) {
    try {
      globalThis.__openforumSqlite.close();
    } catch {
      // ignore
    }
  }

  if (targetPath !== ":memory:") {
    const dir = path.dirname(targetPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  const sqlite = new Database(targetPath);
  if (targetPath !== ":memory:") {
    sqlite.pragma("journal_mode = WAL");
  }
  sqlite.pragma("foreign_keys = ON");
  sqlite.exec(SCHEMA_SQL);

  // Idempotent forward migrations for existing openforum.db files
  ensureColumn(sqlite, "subscribers", "source", "TEXT NOT NULL DEFAULT 'website'");
  ensureColumn(sqlite, "stories", "bull_case", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(sqlite, "stories", "bear_case", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(sqlite, "stories", "signal_score", "INTEGER NOT NULL DEFAULT 78");
  ensureColumn(sqlite, "stories", "skeptic_count", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(sqlite, "stories", "repo_stats_json", "TEXT NOT NULL DEFAULT '{}'");
  ensureColumn(sqlite, "comments", "stance", "TEXT NOT NULL DEFAULT 'Member'");

  for (const table of ["stories", "comments", "polls"]) {
    ensureColumn(sqlite, table, "member_id", "TEXT");
  }
  for (const [table, columns] of Object.entries(extraColumns)) {
    for (const [name, definition] of Object.entries(columns))
      ensureColumn(sqlite, table, name, definition);
  }
  sqlite.exec(pressTables + pressIndexes);
  ensureColumn(sqlite, "desk_orders", "live", "INTEGER NOT NULL DEFAULT 0");
  const db = drizzle(sqlite, { schema });
  seedIfEmpty(db);

  globalThis.__openforumSqlite = sqlite;
  globalThis.__openforumDb = db;
  globalThis.__openforumDbPath = targetPath;
  globalThis.__openforumSchema = schemaKey;

  return { db, sqlite };
}

export function resetDbForTests(): void {
  if (globalThis.__openforumSqlite) {
    try {
      globalThis.__openforumSqlite.close();
    } catch {
      // ignore
    }
  }
  globalThis.__openforumSqlite = undefined;
  globalThis.__openforumDb = undefined;
  globalThis.__openforumDbPath = undefined;
  globalThis.__openforumSchema = undefined;
}
