# Kyber

**Kyber** is a live tech news & engineering discussion forum built with Next.js 14, TypeScript, Tailwind CSS, Drizzle ORM, and SQLite (`better-sqlite3`). It aggregates live Hacker News, GitHub Trending, DEV Community, and CoinGecko quotes into a citation-first forum with nested collapsible threads, community polls, and customizable topic tracking.

## Features

- **Editorial Front Page (`/`):** Split dispatch hero with live `"While you slept"` thread digest, ranked upvoteable feed rows, inline expandable briefs, top-comment previews, and a sticky Active Debates rail.
- **Live Feed & Market Sync (`POST /api/sync`):** Fetches live Hacker News stories, trending GitHub repositories, DEV articles, and CoinGecko cryptocurrency quotes into SQLite with URL deduplication.
- **Collapsible Nested Forum (`/story/[slug]` & `/forum`):** Stance-tagged replies (`Builder`, `Skeptic`, `Analyst`, `Member`), collapsible comment branches, inline replies, comment upvoting (`PATCH /api/comments`), and persistent SQLite polls.
- **Markets Ledger (`/markets`) & Saved Queue (`/saved`):** Live crypto quote sparklines paired with stored snapshots, plus persistent bookmarks and customizable tracked topics/keywords.

## Getting Started

```bash
cp .env.example .env.local
npm install
npm run db:seed
npm run dev
```

## Verification Commands

```bash
npm run typecheck
npm test
npm run build
```
