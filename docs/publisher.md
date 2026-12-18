# Dear Localhost publisher desk

## Access and local preview

1. Run `npm run dev`, sign in at [/login](http://localhost:3000/login?next=/admin) and open [/admin](http://localhost:3000/admin). The access screen shows the current account ID. You can also read your own ID at `/api/auth/session`.
2. Put the exact verified account ID in `PUBLICATION_ADMIN_IDS` in the server's `.env.local` and restart. Use commas for additional editors. Every ID on this list has full publisher access, including subscriber emails and billing. Empty means nobody has access. The local preview account system works only in loopback development without Supabase. Use [Better Auth with Neon](neon.md) for a new production installation.
3. Open Settings to check configuration. Never commit secrets, direct payment URLs, database exports or token-bearing links. Disable shared caching for private pages and redact query strings from logs.
4. Leave sending, welcome mail, analytics links, payments and AI disabled while exploring. An editor can publish web articles immediately. Only use disposable data when trying this.

## Weekly workflow

- In Newsletter, prepare a research draft with up to five external links published in the last seven days, or write an issue from scratch. Replace every `[Editor]` note before scheduling. Follow the [weekly editorial guide](editorial.md). Fact-check links, source summaries and claims. Save to preview. Use `## Heading`, then paragraphs on separate lines and an optional final HTTP(S) or site-relative link. Posts use plain text and publish to the blog.
- The optional alternate subject splits recipients by ID parity. Topic selection restricts email delivery. Published editions are public. Drafts, suggestions, sponsor notes and subscriber data are private.
- Review the campaign calendar, approve the copy and schedule a future Friday in UTC. One issue can occupy a Friday. The scheduler saves a snapshot of approved ads. Review the scheduled preview and send a test to `PRESS_TEST_TO` before the scheduled time. That button sends immediately to the configured inbox even if bulk delivery is disabled. Preview and test unsubscribe links are inert. Return an unsent issue to draft to change the ad snapshot.
- Use Settings and the editorial queue to check the scheduler and review delivery exceptions. Draft preparation never grants send approval. An approved issue goes public when its first batch starts, even if later mail fails.
- For AI assistance, set the complete HTTPS Chat Completions endpoint, key and model in `PRESS_AI_ENDPOINT`, `PRESS_AI_KEY` and `PRESS_AI_MODEL`. Suggest introduction sends up to 8,000 characters of saved section text on explicit request. Review the suggestion and copy it into the introduction before saving. Keep personal or sensitive information out of that text.

## Data and cutover

For a new deployment follow [the Neon setup](neon.md). Setting `NEON_DATABASE_URL` moves the publisher desk, authentication and community to PostgreSQL together. The default local setup uses SQLite. Keep `DATABASE_PATH` on durable storage.

### Legacy publication-only PostgreSQL

With `NEON_DATABASE_URL` unset, the following steps move just the publication. The forum, feed and keys still need persistent SQLite in this configuration.

For private PostgreSQL storage, use a server-only `DATABASE_URL` with permission to create a private schema. Keep `press` outside exposed API schemas. Back up both stores first. Rehearse on a disposable database.

1. Run `npm run db:publication -- schema` to create the empty schema. This command is repeatable.
2. For existing installations, stop writes and workers. Confirm the SQLite path, then run `npm run db:publication -- import` once. Import requires an empty destination. It preserves IDs, statuses, delivery records and campaign history from the local publication database. No OpenStock users are imported.
3. Compare source and destination counts, including suppressed addresses. Set `PUBLICATION_STORE=postgres` on all application and worker processes, restart and test. Keep only one writable store. If reverting after writes, reconcile all new records, especially opt-outs, before sending again.

## Mail and scheduled work

Use an HTTPS `NEXT_PUBLIC_SITE_URL`, a verified `NEWSLETTER_FROM` and either `RESEND_API_KEY` or an authenticated TLS `NEWSLETTER_SMTP_URL`. Resend takes precedence. Set a single `PRESS_TEST_TO`. Verify mail authentication, limits, the physical sender details required for your audience, the privacy notice and actual inbox delivery before enabling campaigns.

For Resend, configure `/api/hooks/mail` with `RESEND_WEBHOOK_SECRET` and the delivered, bounced, complained and opened email events. Signed bounces and complaints suppress active subscriptions. SMTP alone records acceptance. Reconcile its bounce and complaint reports manually before the next send. Provider acceptance, confirmed delivery, opens and clicks are separate measures.

Generate a worker token with `openssl rand -hex 32`. Set it as `PRESS_WORKER_SECRET` on the server and in an external scheduler's secret store. Use a single scheduler and wait for each run to finish. An example request follows.

```sh
curl --fail-with-body --request POST \
  --header "Authorization: Bearer $PRESS_WORKER_SECRET" \
  "$NEXT_PUBLIC_SITE_URL/api/press/run"
```

- With `PRESS_AUTO_DRAFT=1`, call `/api/press/run?mode=draft` on Wednesday for a draft-only job. The normal worker also prepares Wednesday drafts when enabled.
- Set `PRESS_ENABLE_SENDING=1` only when ready for real delivery. Run the normal request every minute while work is queued. One request processes up to 40 recipients for each of four due editions, plus up to 20 welcomes. At 40 per minute a 15,000-recipient issue takes about 6 hours 15 minutes. Size the schedule against the actual opt-in list and measure throughput before promising a send window.
- Recipients must be active at claim time and subscribed by the scheduled cutoff. The worker skips every previously claimed recipient for the same issue. Ambiguous results pause the issue. Use Newsletter to identify the affected address and compare provider logs. Resume sends only to untouched recipients. A stale worker lease expires after 15 minutes. Uncertain attempts stay excluded until manually reconciled.
- `PRESS_WELCOME=1` queues one welcome for new signups. Each email carries preferences and unsubscribe links. Readers who save preferences count toward verified referrals while active. After three qualifying referrals the operator can record a manually fulfilled reward. Public signups never reactivate suppressed addresses.
- Set `PUBLICATION_STAFF_EMAILS` before signups to flag staff. Test domains and those addresses are excluded from reader metrics. Review historical records before sharing results. The inactive filter requires tracked mail and no tracked click over 90 days. No automatic pruning occurs.
- `PRESS_TRACK_CLICKS=1` enables per-recipient redirects for issue and sponsor links. Leave it off until appropriate disclosures are in place. Basic scanner filtering cannot prove a human clicked. Never share per-reader logs with sponsors.

## Sponsor operations

A public inquiry records a server-priced request. In Sponsors, review the lead, add a follow-up date and record notes. Outreach drafts stay on screen. Reserve one or four Fridays after checking competitors. Exclusive bookings claim both slots. A reservation does not collect payment. Check payment status before scheduling. Dates tied to scheduled editions or existing checkouts are protected from release.

Configure `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` in test mode first. Register `/api/hooks/stripe` for `checkout.session.completed`, `checkout.session.async_payment_succeeded` and `charge.refunded`. Create a link for a reserved campaign and share it directly with the buyer. Verify checkout, invoice creation and refunds in test mode before switching both keys to live. Never use the success page as proof of payment.

Set `PRESS_GOAL_CENTS` to the monthly sponsorship target in USD cents. The private goal tracks live USD payments received this UTC month less recorded refunds on those same orders, before fees and taxes. Test transactions and unpaid bookings contribute zero. Placement reports show distinct recipients per ad. Avoid summing the two placements of an exclusive issue as unique reach. Send aggregate results and discuss renewal before the final booked Friday.

## Checks

Run `npm run typecheck && npm test && npm run build`. Tests exercise SQLite and disposable PostgreSQL, mock email transport and payment events, and require no live credentials. Production activation still needs provider-side verification and a scheduler.
