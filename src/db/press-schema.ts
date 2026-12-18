// Operational tables use the same SQL in SQLite and the private PostgreSQL schema.
// Store timestamps as UTC ISO strings and money as integer USD cents.
export const pressTables = `
CREATE TABLE IF NOT EXISTS desk_editions (
 id INTEGER PRIMARY KEY AUTOINCREMENT, slug TEXT NOT NULL UNIQUE, kind TEXT NOT NULL,
 title TEXT NOT NULL, document TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'draft',
 segment TEXT NOT NULL DEFAULT '', subject_b TEXT NOT NULL DEFAULT '', scheduled TEXT,
 updated TEXT NOT NULL, published TEXT, owner TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS desk_slots (
 day TEXT NOT NULL, position TEXT NOT NULL, inquiry INTEGER NOT NULL REFERENCES sponsor_inquiries(id),
 PRIMARY KEY(day,position), UNIQUE(inquiry,day,position)
);
CREATE TABLE IF NOT EXISTS desk_orders (
 inquiry INTEGER PRIMARY KEY REFERENCES sponsor_inquiries(id), amount INTEGER NOT NULL,
 session_id TEXT UNIQUE, checkout_url TEXT, intent TEXT UNIQUE, invoice_url TEXT, paid TEXT,
 live INTEGER NOT NULL DEFAULT 0, refunded INTEGER NOT NULL DEFAULT 0, updated TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS desk_clicks (
 issue TEXT NOT NULL, subscriber_id INTEGER NOT NULL REFERENCES subscribers(id), item TEXT NOT NULL,
 clicked TEXT NOT NULL, PRIMARY KEY(issue,subscriber_id,item)
);
CREATE TABLE IF NOT EXISTS desk_feedback (
 issue TEXT NOT NULL, reader TEXT NOT NULL, vote TEXT NOT NULL, updated TEXT NOT NULL,
 PRIMARY KEY(issue, reader)
);
CREATE TABLE IF NOT EXISTS desk_settings (
 name TEXT PRIMARY KEY, value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS desk_rewards (
 subscriber_id INTEGER PRIMARY KEY REFERENCES subscribers(id), granted TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS desk_issue_day ON desk_editions(substr(scheduled,1,10)) WHERE kind='issue' AND scheduled IS NOT NULL;
CREATE INDEX IF NOT EXISTS desk_queue ON desk_editions(state, scheduled);
CREATE INDEX IF NOT EXISTS desk_active ON subscribers(status, id);
CREATE INDEX IF NOT EXISTS desk_leads ON sponsor_inquiries(created_at);
CREATE INDEX IF NOT EXISTS desk_click_dates ON desk_clicks(clicked);
`;
export const extraColumns = {
  subscribers: {
    referral: "TEXT",
    referred_by: "TEXT",
    preferences_token: "TEXT",
    welcome_due: "TEXT",
    feedback: "TEXT",
    suppressed_at: "TEXT",
    verified_at: "TEXT",
    internal: "INTEGER NOT NULL DEFAULT 0",
  },
  newsletter_deliveries: {
    provider_id: "TEXT",
    variant: "TEXT NOT NULL DEFAULT 'A'",
    delivered_at: "TEXT",
    clicked_at: "TEXT",
    tracking: "TEXT",
    destinations: "TEXT",
    opened_at: "TEXT",
  },
  sponsor_inquiries: {
    placement: "TEXT",
    run: "TEXT",
    amount: "INTEGER",
    stage: "TEXT NOT NULL DEFAULT 'new'",
    next_contact: "TEXT",
    notes: "TEXT NOT NULL DEFAULT ''",
    creative: "TEXT",
    approved: "INTEGER NOT NULL DEFAULT 0",
  },
} as const;
export const pressIndexes = `
CREATE UNIQUE INDEX IF NOT EXISTS desk_links ON newsletter_deliveries(tracking);
CREATE UNIQUE INDEX IF NOT EXISTS desk_referrals ON subscribers(referral);
CREATE UNIQUE INDEX IF NOT EXISTS desk_preferences ON subscribers(preferences_token);
CREATE INDEX IF NOT EXISTS desk_referrers ON subscribers(referred_by);
CREATE INDEX IF NOT EXISTS desk_delivery_provider ON newsletter_deliveries(provider_id);
`;
export const pressMigration = `
CREATE SCHEMA IF NOT EXISTS press;
REVOKE ALL ON SCHEMA press FROM PUBLIC;
SET LOCAL search_path = press;
CREATE TABLE IF NOT EXISTS subscribers (
 id SERIAL PRIMARY KEY, email TEXT NOT NULL UNIQUE, topics_json TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'active',
 source TEXT NOT NULL DEFAULT 'website', created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS newsletter_deliveries (
 issue TEXT NOT NULL, subscriber_id INTEGER NOT NULL REFERENCES subscribers(id), token TEXT NOT NULL UNIQUE,
 status TEXT NOT NULL, created_at TEXT NOT NULL, PRIMARY KEY(issue,subscriber_id)
);
CREATE TABLE IF NOT EXISTS sponsor_inquiries (
 id SERIAL PRIMARY KEY, company TEXT NOT NULL, email TEXT NOT NULL, brief TEXT NOT NULL, created_at TEXT NOT NULL
);
${Object.entries(extraColumns)
  .flatMap(([table, fields]) =>
    Object.entries(fields).map(
      ([name, definition]) =>
        `ALTER TABLE ${table} ADD COLUMN IF NOT EXISTS ${name} ${definition};`,
    ),
  )
  .join("\n")}
${pressTables.replaceAll("INTEGER PRIMARY KEY AUTOINCREMENT", "SERIAL PRIMARY KEY")}
ALTER TABLE desk_orders ADD COLUMN IF NOT EXISTS live INTEGER NOT NULL DEFAULT 0;
${pressIndexes}
REVOKE ALL ON ALL TABLES IN SCHEMA press FROM PUBLIC;
`;
