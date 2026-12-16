<p align="center">
  <a href="https://dearlocalhost.opendevsociety.org/"><img src="docs/assets/bay.svg" width="480" alt="A paper plane flying over the Golden Gate Bridge and the San Francisco skyline"></a>
</p>

<h1 align="center">Dear Localhost</h1>

<p align="center">
  A weekly tech newsletter, live news feed and community forum from <a href="https://opendevsociety.org/">Open Dev Society</a>.
</p>

<p align="center">
  <a href="https://dearlocalhost.opendevsociety.org/newsletter"><strong>Read The Friday Merge</strong></a>
  &nbsp; · &nbsp; <a href="https://dearlocalhost.opendevsociety.org/feed">Live feed</a>
  &nbsp; · &nbsp; <a href="https://dearlocalhost.opendevsociety.org/forum">Forum</a>
  &nbsp; · &nbsp; <a href="https://dearlocalhost.opendevsociety.org/feed.xml">RSS</a>
  &nbsp; · &nbsp; <a href="https://dearlocalhost.opendevsociety.org/sponsor">Sponsor</a>
</p>

## What changed this week?

A model gets faster. A database changes its defaults. A project you depend on ships a new release. **The Friday Merge** takes one of the week’s biggest stories, checks the claims against the original sources and gives you something to try. [Get the free Friday email](https://dearlocalhost.opendevsociety.org/newsletter).

Between issues, follow stories as they break and compare notes with other developers. This repository contains the community app that collects and ranks stories, links to the originals and hosts the discussions. The links above open the hosted publication.

## Run it locally

Use **Node.js 22 or newer**, npm and Git. The default setup uses SQLite with sample stories, comments and polls. No cloud account or API key is needed to start.

```sh
git clone https://github.com/Open-Dev-Society/dear-localhost.git
cd dear-localhost
npm ci
cp .env.example .env.local
npm run db:seed
npm run dev
```

Open [localhost:3000](http://localhost:3000). Pick a story, follow its source, then open the discussion. To check the database and read the three newest stories from another terminal, run

```sh
curl -fsS http://localhost:3000/api/health
curl -fsS 'http://localhost:3000/api/stories?sort=latest&limit=3'
```

The seed command initializes an empty database. Your local data stays in `data/openforum.db` between restarts. Live updates need internet access.

## Find your way around

| If you want to… | Start here |
| --- | --- |
| Add a source or investigate a missing story | [Live sync](src/lib/live-sync.ts) and [science sources](src/lib/science-sync.ts) |
| Change how stories rise and fall in the feed | [Ranking](src/lib/ranking.ts) and [story queries](src/db/repositories/stories.ts) |
| Work on the reader or discussion threads | [Story page](src/app/story/%5Bslug%5D/page.tsx) and [forum components](src/components/forum) |
| Improve the market view | [Market data](src/lib/market-intel.ts) and [market components](src/components/markets) |
| Trace a request from the browser to storage | [API routes](src/app/api) and [database repositories](src/db/repositories/README.md) |

### How stories reach the front page

The feed checks when it last synced. If the snapshot is stale, the server fetches sources such as Hacker News, GitHub, Lobsters, arXiv and Nature. It normalizes incoming stories and checks for duplicates before writing them. The reader can then switch between the latest stories, active discussions and trending posts without fetching each source again.

### Accounts and storage

The community app uses Next.js, TypeScript, Tailwind CSS and Drizzle ORM. SQLite is the quickest way to explore it locally. To test authenticated writes, use a separate Supabase development project.

1. Set `DATABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in `.env.local`. See [the environment template](.env.example).
2. Confirm the database URL points to your development project before running `npm run db:push:pg`. This applies the [SQL migrations](src/db/pg/migrations).
3. Restart the dev server and open [the login page](http://localhost:3000/login). For Google sign-in, configure the provider in Supabase and allow the local return URL `http://localhost:3000/auth/callback`.

Keep database credentials and service keys out of Git and browser code. The local signup form stores a subscription. Running the app does not send a newsletter.

## Contribute

Found a duplicate story, a broken source or a confusing interaction? [Open an issue](https://github.com/Open-Dev-Society/dear-localhost/issues) with the affected URL, what you expected and what happened. For a code change, fork the repository and work on a focused branch.

```sh
npm run typecheck
npm test
npm run build
```

Include a regression test for changes to ingestion or ranking. For interface changes, add a desktop and mobile screenshot to your pull request. Leave personal data and credentials out of screenshots and logs.

[Open Dev Society](https://opendevsociety.org/) · [Contribution guide](https://opendevsociety.org/contribute) · [Community discussions](https://dearlocalhost.opendevsociety.org/forum)
