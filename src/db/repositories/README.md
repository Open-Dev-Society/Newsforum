# Dear Localhost Database Organization & Security Model

All application reads and writes route through `src/db/repositories/`, which automatically switches backends based on environment configuration:

- **Production / Configured Local (`.env.local` or Vercel `DATABASE_URL`):** Uses **Supabase PostgreSQL** via Drizzle ORM (`src/db/pg/`).
- **Offline Unit Tests / Unconfigured Preview:** Falls back cleanly to **SQLite** (`src/db/index.ts`, `:memory:` in Vitest).

## Repository Modules
| File | Responsibility | Tables Touched |
| :--- | :--- | :--- |
| `helpers.ts` | Backend detection, profile provisioning, reputation ledger awards, row mappers | `profiles`, `topics`, `reputation_events` |
| `stories.ts` | Feed queries, slug resolution, thread submission, reactions, bookmarks, live sync writes | `posts`, `topics`, `post_votes`, `post_reactions`, `bookmarks` |
| `comments.ts` | Threaded discussion trees, debate highlights, comment creation, comment votes | `comments`, `comment_votes`, `posts` |
| `markets.ts` | Live CoinGecko / Kraken / Yahoo Finance ticker storage | `market_snapshots` |
| `community.ts` | Community polls, per-user topic watchlists, newsletter subscribers, sync logs | `polls`, `poll_votes`, `user_watchlists`, `subscribers`, `sync_runs` |

## Security Boundaries
1. **Public Reads:** Anonymous users can read published `posts`, `topics`, `comments`, `polls`, and `market_snapshots`.
2. **Authenticated Writes:** When Supabase Auth is configured, mutations verify session identity strictly server-side via `requireAuthenticatedUser()` (`supabase.auth.getUser()`), never trusting client-supplied user IDs.
3. **Database RLS & Triggers (`src/db/pg/migrations/0002_rls_and_security.sql`, `0003_reactions_and_watchlists.sql`):**
   - Row Level Security is enabled on all 22 `public.*` tables.
   - `reputation_events` is append-only (UPDATE/DELETE blocked by trigger) with unique `idempotency_key`.
   - Column protection triggers prevent authenticated clients from modifying `reputation_score`, `rank_tier`, `role`, `vote_score`, `status`, or `parent_comment_id`.
   - Google / GitHub / Email auth signups automatically provision a `public.profiles` row via `on_auth_user_created` and `ensureUserProfile()`.
