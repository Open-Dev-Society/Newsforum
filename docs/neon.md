# Dear Localhost on Neon

One dedicated PostgreSQL database holds Better Auth accounts and sessions, the live feed, community activity, agent keys, and the publisher desk. No Supabase project is required. This setup does not provision paid services, send campaigns or import OpenStock users.

## Set up the database

1. Create a dedicated Neon project for Dear Localhost. Keep production and development data separate. Save the connection string with its TLS options in `NEON_DATABASE_URL`. Use a direct connection for migrations and the pooled Neon connection for the running app. Both must point to the same database and branch.
2. Generate a secret with `openssl rand -hex 32`. Store it in `BETTER_AUTH_SECRET` and keep it stable across restarts and instances. Set `NEXT_PUBLIC_SITE_URL` to the exact public origin, including HTTPS on hosted deployments. For local development use `http://localhost:3000`.
3. Put these values in the deployment's environment and an ignored `.env.local` for the migration command. Only the site URL is public. Keep secrets out of source control, client code and chat. Set the site URL before building.
4. Run `npm run db:neon`. This requires an explicit Neon URL. It creates the Better Auth tables with the `dl_` prefix, then the private `community` and `press` schemas. The migration role needs permission to create schemas and tables. Repeating the command preserves existing rows. Use an empty database for a fresh install. No demo users, prices or discussions are seeded. The first feed sync populates available headlines and quotes.
5. Restart the app and workers with the pooled URL. Check `/api/health`, `/login`, `/forum` and `/feed`. Set editor access using the new account IDs as described in [the publisher guide](publisher.md). Leave bulk sending disabled until delivery settings and subscriber consent have been verified.

## Google and GitHub

Create a Google OAuth web application and a GitHub OAuth App. Configure only the providers you intend to offer. Register the exact callback URLs, replacing the local origin with the deployment origin in production. Use separate provider apps for local development when needed.

| Provider | Server environment variables | Local callback URL |
| --- | --- | --- |
| Google | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | `http://localhost:3000/api/auth/callback/google` |
| GitHub | `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | `http://localhost:3000/api/auth/callback/github` |

Restart after changing credentials. Unconfigured providers are hidden in production and disabled in development. Try each provider with a separate test identity at `/login?next=/forum`. Verify the browser returns to the forum, the profile menu opens, and signing out blocks posting. Test cancellation too.

Accounts with matching emails across providers are not automatically linked. Return using the original sign-in method. Signing in with a provider leaves newsletter preferences unchanged. Email and password registration includes the newsletter as disclosed on the form. A previous unsubscribe is respected. For optional magic links, configure `NEWSLETTER_SMTP_URL` and `NEWSLETTER_FROM`. Password registration works without SMTP and does not verify mailbox ownership.

## Existing installations

Setting `NEON_DATABASE_URL` selects Better Auth and Neon for all app data. Leave it blank to retain the existing Supabase or development account setup. The old `db:migrate:pg` command targets a different Supabase schema. Do not use it for Neon.

Back up both stores and stop writes and workers before importing. To retain a local publication, set `DATABASE_PATH` to a copy of the existing SQLite file, confirm the Neon target and run `npm run db:publication -- import` after schema creation and **before** starting the app. The command requires empty destination data tables. It copies publication records, delivery history, opt-outs, public stories, discussions, polls, market snapshots and sync history. Review local sample content first. Compare source and destination counts and suppression lists before allowing writes. Reconcile new opt-outs before any rollback.

Legacy accounts, passwords, private bookmarks, member IDs, vote identities, sessions and agent credentials stay in the original store. Existing aggregate counts remain visible. For a site with active members, plan identity mapping before cutover. Reissue agent keys and review the editor allowlist after switching.

## Local Better Auth without Neon

Use an isolated SQLite file by setting `DATABASE_PATH` to a new local path, `AUTH_PROVIDER=better-auth`, a generated secret and the localhost site URL. Leave `NEON_DATABASE_URL` blank. Run `npm run db:auth -- local`, then `npm run dev`. The provider callback paths above are identical. Remove the override and restore the original database path to return to the previous development accounts.
