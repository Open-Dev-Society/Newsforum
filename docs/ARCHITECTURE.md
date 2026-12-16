# Dear Localhost — Community, Engagement & Reputation Architecture

**Scope** — Original community database design. See [the repository guide](../src/db/repositories/README.md) for the current storage adapters.
**Primary Stack:** Next.js 14 (App Router) · TypeScript · Tailwind CSS · Supabase (PostgreSQL + Auth + RLS) · Drizzle ORM (`postgres-js`)

---

## 1. Architectural Boundaries & Access Model

All operations cleanly separate into three trust boundaries:

1. **Public Reads (No Auth Required)**
   - Reading ranked news posts, searching (`/api/search`), filtering topics/feeds, viewing market snapshots (`/markets`), reading comment threads, and viewing public member profiles (`/u/[username]`).
   - Enforced by PostgreSQL RLS (`SELECT` policies on `status = 'published'` content) and cached/server-rendered Next.js pages.
2. **Authenticated User Actions (Supabase Auth Session Required)**
   - Voting on posts (`+1` / `-1`, including downvoting for new authenticated accounts subject to rate limits & uniqueness), voting on comments, commenting/replying, editing/soft-deleting own content, bookmarking, voting in polls, following topics/users, and submitting stories.
   - Server Route Handlers verify identity strictly via `supabase.auth.getUser()` (never trusting client-supplied `userId`).
3. **Privileged Server-Side Mutations (`SERVICE_ROLE` / `SECURITY DEFINER` Only)**
   - Appending `reputation_events`, updating denormalized counters (`vote_score`, `reputation_score`, `rank_tier`, `comment_count`), awarding `user_badges`, moderating/approving posts, running cron ingestion (`live-sync`), and reconciling deleted-content reputation.
   - Zero client RLS write policies exist on `reputation_events`, `user_badges`, or protected `profiles` scoring columns (`reputation_score`, `rank_tier`, `role`).

---

## 2. Approved Policy Refinements

- **Downvoting Policy:** New authenticated members can express disagreement (downvote) without reputation gating. Abuse prevention relies on `UNIQUE(post_id, user_id)` / `UNIQUE(comment_id, user_id)` constraints, per-user rate limits, self-vote prevention, and pairwise interaction damping rather than locking newcomers out of voting.
- **Reputation Integrity:**
  - `reputation_events` is an **immutable append-only ledger** keyed by unique `idempotency_key`.
  - **Bookmarks** are recorded as engagement metrics (`bookmark_count`) and do **not** grant automatic reputation rewards.
  - **Publishing** awards reputation only after approval and community quality validation (not merely clicking publish).
  - Vote changes, removals, and content deletions record reversing/reconciling events atomically inside the same database transaction.

---

## 3. Environment Variables

Required variables for full Supabase PostgreSQL & Auth operation (documented in `.env.example`, never committed with secrets):

| Variable | Scope | Purpose |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_SITE_URL` | Public | Canonical site origin for OAuth callbacks, sitemap, and secure cookies |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | Publishable anon key (safe in browser, bound by RLS) |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server Only** | Privileged server key for admin auth & system tasks (never exposed to browser) |
| `DATABASE_URL` | **Server Only** | PostgreSQL pooled connection string (`postgres-js` / Drizzle ORM) |
| `DATABASE_PATH` | **Server Only** | Legacy SQLite path (`./data/openforum.db`) preserved until Postgres cutover |
| `CRON_SECRET` | **Server Only** | Bearer secret guarding scheduled feed/market sync & ranking refresh endpoints |

---

## 4. Database Migration & Cutover Safety

1. Existing SQLite database (`data/openforum.db`) remains backed up (`data/openforum.db.backup-*`) and continues serving local production until Phase 6 tests pass and explicit cutover approval is granted.
2. `src/db/pg/migrate-from-sqlite.ts` maps existing `stories`, `comments` (preserving parent-child nesting), `market_snapshots`, `polls`, `subscribers`, and `sync_runs` idempotently into PostgreSQL (`ON CONFLICT DO NOTHING` + `setval` sequence synchronization), using SQLite's WAL-consistent backup API (`db.backup()`).
3. Legacy anonymous `of_reader_id` engagements (`story_reactions`, `poll_votes`, `bookmarks`, `watchlists`) are preserved losslessly inside `public.legacy_anonymous_engagements` (RLS locked to service-role only) alongside `repo_stats_json.legacyReactions`, avoiding fake `auth.users` accounts while preventing silent data loss.
4. `protect_profile_privileged_fields()`, `protect_post_privileged_fields()`, `protect_comment_privileged_fields()`, and `prevent_reputation_ledger_mutation()` triggers enforce immutability and prevent authenticated clients from forging scores, status, or parentage.
