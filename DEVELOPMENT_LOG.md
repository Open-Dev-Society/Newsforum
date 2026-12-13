# Kyber (`Newsforum`) — Final Warm Alabaster, Jet Charcoal & Burnt Vermilion Log

**Project Path:** `C:\Users\priya\Downloads\Newsforum`  
**Backup Path:** `C:\Users\priya\Downloads\Newsforum_backup_2026-12-03`  
**Updated:** 2026-12-08

---

## Brand & Visual System (**Kyber** — Warm Alabaster, Jet Charcoal & Burnt Vermilion)
- **Identity & Emblem (`icon.svg`, `favicon.ico`, `Navbar.tsx`, `constants.ts`):**
  - Rebranded platform name across all UI routes, metadata, RSS channel, submission dialogs, and footer to **Kyber** with a custom faceted Kyber Crystal SVG emblem (`#141413` tile, `#F6F4EE` crystal facets, `#D94E28` glowing core).
- **Editorial Design (`globals.css`, `tailwind.config.ts`, `PulseWindow.tsx`):**
  - Warm Alabaster (`#F6F4EE`) canvas, Pure White (`#FFFFFF`) elevated sheets, Warm Stone (`#EDEAE0`) wells, Jet Charcoal (`#141413`) ink, and Burnt Vermilion (`#D94E28`) accents (plus Obsidian `#111110` dark mode toggle).
  - Obsidian top announcement strip (`"Kyber syncs Hacker News, GitHub Trending, DEV & CoinGecko continuously →"`), crisp crystal masthead, split hero (`"The tech forum that never sleeps."` with curved Vermilion underline, monochrome frame + offset corner block, `"While you slept"` live forum digest card, and bottom source strip).
- **Forum-Native Routes (`DiscoverClient.tsx`, `CommentThread.tsx`, `/story/[slug]`, `/forum`, `/markets`, `/saved`):**
  - Ranked upvoteable thread stream, inline `Brief` drawers, front-page top-comment previews, sticky `Active Debates` rail, real `Community Poll`, and collapsible nested replies with per-comment upvoting (`PATCH /api/comments`).

---

## Verification After Final Edit
- `npm run typecheck`: **PASS** (`tsc --noEmit`, `0` errors)
- `npm test`: **PASS** (`3/3` tests passed in `tests/openforum.test.ts`)
- `npm run build`: **PASS** (`next build`, `9` static pages & `11` API routes compiled cleanly)
- Live server launched at `http://localhost:3000`.

---

## Pre-GitHub Audit, Bug Fixes & Hardening (2026-12-08)
- Fixed missing `GET /api/markets` endpoint (prevented 404 during feed refresh) and `/api/bookmarks` `{ saved, bookmarked }` response mismatch.
- Added shared `readJsonBody` & `internalError` ([src/lib/api-utils.ts](file:///C:/Users/priya/Downloads/Newsforum/src/lib/api-utils.ts)) + centralized `attachReaderCookie` ([src/lib/reader.ts](file:///C:/Users/priya/Downloads/Newsforum/src/lib/reader.ts)), cross-story `parentId` validation on `POST /api/comments`, entity existence checks (`404` on missing story/poll), and length/bound guards across API routes.
- Hardened [next.config.mjs](file:///C:/Users/priya/Downloads/Newsforum/next.config.mjs) with `poweredByHeader: false` and security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`), and updated [.gitignore](file:///C:/Users/priya/Downloads/Newsforum/.gitignore), [.env.example](file:///C:/Users/priya/Downloads/Newsforum/.env.example), and [README.md](file:///C:/Users/priya/Downloads/Newsforum/README.md) for GitHub readiness.

---

## Hero Crystal & Signal Artwork Upgrade (2026-12-08)
- Replaced the placeholder cityscape SVG in [PulseWindow.tsx](file:///C:/Users/priya/Downloads/Newsforum/src/components/feed/PulseWindow.tsx) with a custom faceted **Kyber crystal** prism, glowing Burnt Vermilion core, orbital rings, isometric floor grid, connected live source capsules (`HN`, `GITHUB`, `DEV.to`, `CoinGecko`), and signal waveform ribbon.
- Re-verified after final edit: `npm run typecheck` (`0` errors), `npm test` (`3/3`), `npm run build` (`9` static pages & `12` API routes), live `http://localhost:3000`, and headless Chrome multi-viewport QA (`consoleErrors: []`, `failedRequests: []`, `overflow: false`).
- Animated the Kyber hero SVG (`globals.css`, `PulseWindow.tsx`): floating crystal prism (`kyberFloat`), pulsing Burnt Vermilion core (`kyberPulse`), counter-rotating telemetry rings (`kyberOrbitCW`/`kyberOrbitCCW`), flowing dashed signal connectors (`kyberSignalFlow`), staggered waveform bars (`kyberWaveBar`), and `prefers-reduced-motion` guard; verified `typecheck`, `vitest` (`3/3`), `next build`, and `http://localhost:3000` (`✓ Ready in 722ms`).

---

## Phase 2 — Supabase PostgreSQL, Drizzle ORM, Auth SSR & RLS Foundation (2026-12-08)
- Documented final approved architecture in [docs/ARCHITECTURE.md](file:///C:/Users/priya/Downloads/Newsforum/docs/ARCHITECTURE.md) incorporating all refinements (anonymous reads, non-gated downvotes with anti-abuse protections, append-only reputation ledger without auto-bookmark rep, approval-gated publish rep, and safe migration).
- Created database backup `data/openforum.db.backup-2026-12-08` and kept SQLite serving live traffic until cutover approval.
- Added PostgreSQL Drizzle schema ([src/db/pg/schema.ts](file:///C:/Users/priya/Downloads/Newsforum/src/db/pg/schema.ts), [src/db/pg/index.ts](file:///C:/Users/priya/Downloads/Newsforum/src/db/pg/index.ts)), SQL migrations ([0001_initial_community.sql](file:///C:/Users/priya/Downloads/Newsforum/src/db/pg/migrations/0001_initial_community.sql), [0002_rls_and_security.sql](file:///C:/Users/priya/Downloads/Newsforum/src/db/pg/migrations/0002_rls_and_security.sql)), Supabase SSR auth/middleware/login routes, and SQLite->Postgres migration tool ([src/db/pg/migrate-from-sqlite.ts](file:///C:/Users/priya/Downloads/Newsforum/src/db/pg/migrate-from-sqlite.ts)).
- Verified after final edits: `tsc --noEmit` (`0` errors), `vitest` (`10/10` passed across `openforum.test.ts` + `phase2-foundation.test.ts`), `npm run db:migrate:pg` dry-run (`52` posts, `6` comments, `6` markets, `2` polls), `next build`, and live `http://localhost:3000`.

---

## Pre-Execution Migration-Safety Hardening (Steps 1–3, 2026-12-09)
- Created WAL-consistent SQLite backup via `sqlite.backup()` at `data/openforum.db.backup-full-2026-12-09` (`52` stories, `6` comments, `3` story_reactions, `1` poll_vote, `6` market_snapshots, `2` polls, `10` sync_runs), preserving `data/openforum.db` and `data/openforum.db.backup-2026-12-08` untouched.
- Added `legacy_anonymous_engagements` archive ([src/db/pg/schema.ts](file:///C:/Users/priya/Downloads/Newsforum/src/db/pg/schema.ts), [0001_initial_community.sql](file:///C:/Users/priya/Downloads/Newsforum/src/db/pg/migrations/0001_initial_community.sql)) + RLS lockdown and `protect_post_privileged_fields()` / `protect_comment_privileged_fields()` triggers ([0002_rls_and_security.sql](file:///C:/Users/priya/Downloads/Newsforum/src/db/pg/migrations/0002_rls_and_security.sql)).
- Hardened [src/db/pg/migrate-from-sqlite.ts](file:///C:/Users/priya/Downloads/Newsforum/src/db/pg/migrate-from-sqlite.ts) (`db.backup()`, `.env.local` CLI loader, `ON CONFLICT DO NOTHING` idempotency on `posts` and `sync_runs`, full identity sequence `setval`).
- Verified with `tsc --noEmit` (`0` errors), `vitest` (`11/11`, including disposable in-memory `PGlite` double-migration & trigger/RLS enforcement tests), `db:migrate:pg` dry-run, `next build`, and confirmed Supabase `public` schema remains `[]` (`0` tables).
