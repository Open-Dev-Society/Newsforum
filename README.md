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

Between issues, follow the [live feed](https://dearlocalhost.opendevsociety.org/feed), read the [engineering archive](https://dearlocalhost.opendevsociety.org/blog) or bring a question to the [forum](https://dearlocalhost.opendevsociety.org/forum).

## Run the publication locally

Use **Node.js 22 or newer** and npm. If you already have a checkout, start with `npm ci` in your project directory.

```sh
git clone https://github.com/Open-Dev-Society/dear-localhost.git
cd dear-localhost
npm ci
test -e .env.local || cp .env.example .env.local
npm run db:seed
npm run dev
```

Open [localhost:3000](http://localhost:3000). The default setup uses SQLite with sample stories, comments and polls. You can read the site and preview an issue without setting up cloud services. Keep your development database separate from production.

| I want to… | Start here |
| --- | --- |
| Review a newsletter | [Local archive](http://localhost:3000/newsletter) · [Sample content](src/newsletter/first-issue/index.ts) · [Editorial guide](docs/editorial.md) |
| Write an engineering post | [Publication content](src/lib/publication.ts) · [Publication handbook](docs/publication.md) |
| Investigate a missing story | [Live sync](src/lib/live-sync.ts) · [Story queries](src/db/queries.ts) |
| Connect a personal agent | [Agent setup](http://localhost:3000/agents) · [API schema](http://localhost:3000/openapi.json) |
| Manage readers or sponsor placements | [Publisher desk](docs/publisher.md) · [Sponsorships](docs/sponsorships.md) |

## Preview The Friday Merge

With the development server running, compare the [sponsor preview](http://localhost:3000/newsletter/a-feed-that-keeps-your-place?sponsors=all) with the [reader view](http://localhost:3000/newsletter/a-feed-that-keeps-your-place?sponsors=off). The public checkout includes a sample edition. The mailer blocks delivery of samples.

```sh
npm run newsletter -- preview
npm run newsletter -- check
```

The first command writes reader and sponsor previews to the ignored `data/` directory. The second checks release readiness and can report missing production settings in a local checkout. Neither command sends mail. The [publication handbook](docs/publication.md#the-friday-merge) explains how to supply a private edition and prepare it for release.

## Hosting and accounts

The publication runs on Next.js, TypeScript and Tailwind CSS. Cloudflare Workers serves the site through OpenNext. Neon PostgreSQL stores the hosted feed, discussions, accounts and newsletter signups. The project uses Better Auth for hosted accounts. Google and GitHub sign-in require separate provider credentials.

- [Neon and Better Auth](docs/neon.md) covers database setup, schema migration and sign-in.
- [Cloudflare and Sender](docs/cloudflare.md) covers Worker deployment, secret storage and HTML campaigns.
- [Publication handbook](docs/publication.md) covers agent access, delivery safeguards, opt-ins and attribution.

Keep credentials in ignored local files or a secret manager. A newsletter subscription is separate from an OpenStock account. Never import product accounts as subscribers.

## Contribute

Found a duplicate story, a broken source or a confusing interaction? [Open an issue](https://github.com/Open-Dev-Society/dear-localhost/issues) with the affected URL, what you expected and what happened. For a code change, fork the repository and work on a focused branch.

```sh
npm run typecheck
npm test
npm run build
```

Include a regression test for changes to ingestion or ranking. For interface changes, add a desktop and mobile screenshot to your pull request. Leave personal data and credentials out of screenshots and logs.

[Open Dev Society](https://opendevsociety.org/) · [Contribution guide](https://opendevsociety.org/contribute) · [Community discussions](https://dearlocalhost.opendevsociety.org/forum)
