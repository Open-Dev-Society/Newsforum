# Publishing Dear Localhost on Cloudflare

The hosted site runs on Cloudflare Workers and uses Neon for accounts, community data and newsletter signups. Local development defaults to SQLite.

## Deploy

1. Install dependencies with `npm ci`. For a fresh checkout, run `cp wrangler.example.json wrangler.json` once. Check `npx wrangler whoami` and set `account_id`, the Worker name, the custom domain and `NEXT_PUBLIC_SITE_URL` for your own deployment. The origin is used at build time and at runtime for sign-in and public links.
2. Keep the pooled `NEON_DATABASE_URL` and a stable `BETTER_AUTH_SECRET` in the private, ignored `.env.deployment.local` file. Store a backup in your secret manager. Use one dotenv assignment per line. Keep secrets out of public vars, the repository and logs.
3. For the initial migration and later schema changes, follow [Neon setup](neon.md) with the direct connection to the same database. Use a separate test database for development and testing.
4. Run `npm run cf:deploy`. The build copies only app inputs and installed dependencies into a temporary directory. This prevents OpenNext from including local dotenv files and keeps the development server running. Wrangler uploads the resulting Worker, static files and private bindings. For local Worker testing, run `npm run cf:build`, set test credentials in an ignored `.dev.vars` and run `npm run cf:preview`.
5. Check the home page, `/api/health`, `/api/auth/session`, `/newsletter`, `/feed`, `/forum` and `/sponsor`. The first feed refresh fetches public stories. Account passwords work without SMTP. OAuth and magic links require their own credentials. Grant publisher access only to a verified owner ID via `PUBLICATION_ADMIN_IDS`.

## Friday Merge delivery

Deploying the site sends no email. Prepare an approved edition using the [publication handbook](publication.md#the-friday-merge). Check your provider’s monthly allowance against the number of confirmed readers, weekly issues and tests before scheduling a campaign.

1. Verify the sending identity in Sender and enter the publisher's mailing address. Set `PRESS_POSTAL_ADDRESS` locally and run `npm run newsletter -- sender` to generate the reader campaign in `data/<slug>-sender.html`. A visible draft warning replaces a missing postal address. The command contacts no provider and exports no subscribers.
2. Review the reader version and any contracted sponsor copy. Once approved, publish issue 001 by setting `FRIDAY_MERGE_001` to `"1"` in the Worker vars and redeploying. Check the archive link and feedback form on the live site. Keep the SMTP worker disabled when Sender owns delivery.
3. Create a draft in [Sender's custom HTML editor](https://www.sender.net/help/email-design-and-templates/importing-custom-html/). Paste the file and use the subject printed by the CLI. Check that the address appears once, the draft warning is gone, and Sender replaces [the unsubscribe tag](https://www.sender.net/help/deliverability-compliance/unsubscribe-compliance-setup/) on a test to an approved inbox.
4. Use only confirmed newsletter opt-ins. The site and Sender do not currently synchronize contacts. Reconcile unsubscribes, bounces and complaints in both systems before each campaign. Exclude internal addresses and anyone without documented consent. Never re-enable suppressed contacts or import OpenStock accounts as a mailing list. Keep a single sending system per edition to avoid duplicates.
5. Send only after approval. Record the delivered count, unique clicks and sponsor results from Sender. The local delivery ledger covers only campaigns sent by the built-in mailer.
