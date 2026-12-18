# Publication handbook

## Accounts and participation

Anyone can read the site and subscribe by email. A free account is required to publish, reply, create polls, vote, react, bookmark, save topics, or issue API keys. The server derives the author and reader identity from the session. Old guest bookmarks remain in SQLite under their previous guest IDs and are not assigned to a new account. New email and password registrations include The Friday Merge by default, as disclosed above the signup button. Existing sign-ins, Google, GitHub and magic links leave newsletter preferences unchanged. A previous unsubscribe is always respected.

For local testing with `npm run dev` on localhost without Supabase credentials, create an account at `/login?mode=signup` using a test email. Passwords use salted scrypt. Development accounts and seven-day sessions stay in the local database. The local login route is disabled in production. Keep development and production databases separate.

For production, follow [Neon and Better Auth setup](neon.md) to enable Google, GitHub and email login with one PostgreSQL database. Set the server secrets and site URL, then run `npm run db:neon` before deployment. Existing Supabase installations can keep using their original settings and `/auth/callback` by leaving `NEON_DATABASE_URL` and `AUTH_PROVIDER` unset.

## Personal agent access

Visit `/agents` to create or revoke a read-only key. Only the creation response contains the full key. Put it in your client's secret settings. Import `/openapi.json` into a compatible API client or use the example below. The discovery page is at `/llms.txt`. Remote clients require a reachable HTTPS deployment.

```sh
curl "http://localhost:3000/api/v1/feed?limit=3" -H "Authorization: Bearer $DEAR_LOCALHOST_KEY"
```

The three GET resources under `/api/v1` are `feed`, `issues` and `discussions`. Each returns an `items` array. The default limit is 10 with a maximum of 20. Issues expose summaries and section links, including a sample flag. The feed reads the latest local snapshot. Each account can have five keys. Each key allows 60 requests per minute. Invalid or revoked keys return 401. A 429 response includes Retry-After. Keys cannot manage the account, view private saved items, or publish. Revoke all associated keys when removing a member outside this app.

## Publisher desk

Open [the private desk](http://localhost:3000/admin) to manage articles, issues, readers, sponsor inventory and receipts. Access is restricted to signed-in IDs in `PUBLICATION_ADMIN_IDS`. Follow [publisher setup and operations](publisher.md) for database cutover, delivery, scheduling, webhooks and reporting. External services are opt-in. The CLI below handles file-based issues only. For a Sender campaign, use the [HTML export workflow](cloudflare.md#friday-merge-delivery).

## Publishing

- Add first-party posts to [src/lib/publication.ts](../src/lib/publication.ts). The three most recent entries follow the newsletter preview on the homepage. Each post appears on the blog, in search, and in the sitemap. Review the three starter articles and their dates before publishing.
- The [live feed](../src/components/feed/DiscoverClient.tsx) and its RSS endpoint at `/feed.xml` use the stories database. Imported and community stories never become official blog posts automatically.
- The homepage shows three recent tech headlines, a forum thread and a link to OpenStock. Both this preview and the full feed at `/feed` check for updates while open. Readers can filter by topic and source, save stories, and discuss them on `/forum`. The `/markets` page shows crypto and tech equities.

## The Friday Merge

The Friday Merge is the weekly edition of Dear Localhost. See the [editorial guide](editorial.md) for story selection, proofing and sponsor placement.

Public checkouts load the [sample edition](../src/newsletter/first-issue/index.ts). For a private draft, copy that file to `src/newsletter/first-issue.ts` in your local checkout. This ignored file takes precedence over the sample directory. Keep `sample: true` through review. Remove the flag only for an approved edition. Development previews it by default. Set `FRIDAY_MERGE_001=1` on the hosted site to release it. This flag alone sends no mail. Run `npm run newsletter -- check` for a read-only readiness check. Use `npm run newsletter -- preview` for the launch email files.

Add editions newest first in [src/lib/editions.ts](../src/lib/editions.ts). Keep each slug and issue number unique and stable. Every listed edition is public on the website, including the labeled sample. The homepage, archive, search, web edition and email use the same content. Add an optional approved `sponsor` object with `company`, `copy`, `label` and an HTTPS `url` to place an ad after the first section. An inquiry never publishes an ad.

Use Node 22 or newer. To preview the current issue without connecting to a mail server, run the command below. The HTML and plain text files go in the ignored `data/` folder. Preview unsubscribe links are inert.

```sh
npm run newsletter
```

### Delivery

Sending is a manual operation. The CLI refuses sample issues. To prepare for production, configure a public HTTPS `NEXT_PUBLIC_SITE_URL`, a verified `NEWSLETTER_FROM` and either `RESEND_API_KEY` or authenticated `NEWSLETTER_SMTP_URL` in the server environment. The website and CLI must share the same Neon database or durable SQLite file. Review the opt-in records, sender authentication, bounce handling and provider sending limits before a live campaign.

Only after approving a real edition, run `npm run newsletter -- send <issue-slug>` with its exact slug. Issue 001 also requires `PRESS_ENABLE_SENDING=1` and `FRIDAY_MERGE_001=1` in the sender process. The first attempt fixes its audience cutoff. It skips internal addresses, opt-outs, later signups and existing claims. Each recipient gets an individual message, an unsubscribe link and one-click list headers. Link previews and browser GETs cannot unsubscribe anyone. Public signup cannot reactivate an opted-out address.

The sender reserves each issue and subscriber pair before SMTP. Re-running skips reserved rows, including uncertain outcomes. An interruption can leave a row in `sending` or `review`. Reconcile those with the provider before any manual retry. A row marked `accepted` records SMTP acceptance only. Keep unsubscribe tokens private.

### Audience and sponsors

The homepage, blog, newsletter, feed, forum and community discussion forms for email signup post to `/api/subscribe`. Signups go into the existing `subscribers` table. No OpenStock users are imported. Each new signup records the surface (`forum`, `feed`, `story`, `newsletter`, `account`, `agents` or `website`) unless tagged as an OpenStock referral. The number on the sponsorship page refers to OpenStock users, independent of Dear Localhost's mailing list.

Use the landing link `/?utm_source=openstock` in OpenStock to invite opt-ins. The browser remembers the tag for the tab session. A new signup records its source, and duplicate signups keep the original source. Existing records default to `website`. Attribution is self-reported and is not proof of OpenStock membership.

```sh
sqlite3 -header -column data/openforum.db "SELECT source, count(*) FROM subscribers WHERE status='active' GROUP BY source"
```

Inquiries from `/sponsor` go to the separate `sponsor_inquiries` table. To review the local inbox, run the following in the project directory, adjusting the database path if configured.

```sh
sqlite3 -header -column data/openforum.db 'SELECT created_at, company, email, brief FROM sponsor_inquiries ORDER BY id DESC'
```

Sponsor copy, link text and destination are saved with the campaign brief. Sponsor notifications and scheduled sends are not configured. The default temporary SQLite path on Vercel is ephemeral. The existing SQLite seed includes sample news, comments, and polls.
