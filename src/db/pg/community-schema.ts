// Execute inside a transaction. Scope the search path to this migration only.
export const communityMigration = `
CREATE SCHEMA IF NOT EXISTS community;
REVOKE ALL ON SCHEMA community FROM PUBLIC;
SET LOCAL search_path = community;
CREATE TABLE IF NOT EXISTS agent_keys (
  id TEXT PRIMARY KEY, owner TEXT NOT NULL, name TEXT NOT NULL, digest TEXT NOT NULL UNIQUE,
  suffix TEXT NOT NULL, created_at TEXT NOT NULL, last_used TEXT,
  "window" INTEGER NOT NULL DEFAULT 0, requests INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_keys_owner ON agent_keys(owner);
CREATE TABLE IF NOT EXISTS stories (
  member_id TEXT,
  id SERIAL PRIMARY KEY,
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
  id SERIAL PRIMARY KEY,
  symbol TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  price DOUBLE PRECISION NOT NULL,
  change_pct DOUBLE PRECISION NOT NULL,
  kind TEXT NOT NULL DEFAULT 'crypto',
  sparkline_json TEXT NOT NULL DEFAULT '[]',
  is_live INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS polls (
  member_id TEXT,
  id SERIAL PRIMARY KEY,
  question TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Tech',
  options_json TEXT NOT NULL DEFAULT '[]',
  total_votes INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS poll_votes (
  id SERIAL PRIMARY KEY,
  reader_id TEXT NOT NULL,
  poll_id INTEGER NOT NULL REFERENCES polls(id) ON DELETE CASCADE,
  option_index INTEGER NOT NULL,
  created_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_poll_votes_unique ON poll_votes(reader_id, poll_id);

CREATE TABLE IF NOT EXISTS comments (
  member_id TEXT,
  id SERIAL PRIMARY KEY,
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
  id SERIAL PRIMARY KEY,
  reader_id TEXT NOT NULL,
  story_id INTEGER NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
  reaction TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_story_reactions_unique ON story_reactions(reader_id, story_id, reaction);

CREATE TABLE IF NOT EXISTS bookmarks (
  id SERIAL PRIMARY KEY,
  reader_id TEXT NOT NULL,
  story_id INTEGER NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_bookmarks_unique ON bookmarks(reader_id, story_id);

CREATE TABLE IF NOT EXISTS watchlists (
  id SERIAL PRIMARY KEY,
  reader_id TEXT NOT NULL UNIQUE,
  topics_json TEXT NOT NULL DEFAULT '["AI","Dev","Markets"]',
  keywords_json TEXT NOT NULL DEFAULT '["Reasoning","Silicon","Agents"]',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS comment_votes (
  member_id TEXT NOT NULL, comment_id INTEGER NOT NULL REFERENCES comments(id) ON DELETE CASCADE,
  PRIMARY KEY(member_id, comment_id)
);
CREATE TABLE IF NOT EXISTS sync_runs (
  id SERIAL PRIMARY KEY,
  source TEXT NOT NULL,
  inserted_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'ok',
  message TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_comments_recent ON comments(story_id,created_at DESC,id DESC);
CREATE INDEX IF NOT EXISTS idx_stories_published ON stories(published_at DESC);
`;
