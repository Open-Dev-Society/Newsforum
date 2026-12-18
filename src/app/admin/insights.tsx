import Link from "next/link";
import { community } from "@/db/community";
import { overview } from "@/lib/press/metrics";
import { money } from "@/lib/press/campaigns";
import { rows, utc, postgresEnabled } from "@/lib/press/store";
import { Action, DataTable, Empty, List, Title } from "./ui";
import { CATEGORIES } from "@/lib/constants";
import { getForumThreads } from "@/db/queries";

export async function Overview() {
  const { stats, sources, days, subjects, followups } = await overview();
  const peak = Math.max(1, ...days.map((d) => d.n));
  const target = Number(process.env.PRESS_GOAL_CENTS);
  const goal = Number.isSafeInteger(target) && target > 0 ? target : 100000;
  return (
    <>
      <Title
        title="Publication overview"
        description={
          new Date().toLocaleDateString("en-US", {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          }) + " to date · UTC · Reader metrics exclude flagged staff and tests."
        }
      >
        <Link className="desk-primary" href="/admin/editor">
          Write an issue ↗
        </Link>
      </Title>
      <div className="desk-metrics">
        <div>
          <small>Active subscribers</small>
          <strong>{Number(stats.active).toLocaleString("en-US")}</strong>
          <small>{stats.added} new subscriptions this month</small>
        </div>
        <div>
          <small>Provider accepted</small>
          <strong>{stats.accepted}</strong>
          <small>
            {Number(stats.delivered)
              ? stats.delivered + " confirmed delivered"
              : "Delivery unconfirmed"}
          </small>
        </div>
        <div>
          <small>New inquiries</small>
          <strong>{stats.leads}</strong>
          <Link href="/admin/sponsors">View pipeline →</Link>
        </div>
        <div className="desk-goal">
          <small>Net payments · USD</small>
          <strong>{money(stats.net)}</strong>
          <progress value={Math.min(goal, stats.net)} max={goal} />
          <small>Monthly goal {money(goal)}</small>
        </div>
      </div>
      <p className="desk-note">
        Payments received this month less recorded refunds on those payments. Scheduled editions ·{" "}
        {stats.queued}. Sends awaiting review · {stats.review}.
      </p>
      <div className="desk-split">
        <section className="desk-card">
          <h2>New subscriptions</h2>
          {Number(stats.added) === 0 ? (
            <Empty>
              New subscriptions will appear here after the first reader joins this month.
            </Empty>
          ) : (
            <>
              <div className="desk-bars">
                {days.map((d) => (
                  <div
                    key={d.day}
                    title={d.day + " · " + d.n}
                    aria-label={d.day + " · " + d.n}
                    style={{ height: Math.max(1, (d.n / peak) * 100) + "%" }}
                  />
                ))}
              </div>
              <p className="desk-range">
                <span>{days[0].day}</span>
                <span>{days.at(-1)?.day}</span>
              </p>
              <DataTable
                labels={["First signup source", "Readers"]}
                data={sources.map((s) => [s.source, s.n])}
              />
            </>
          )}
        </section>
        <section className="desk-card">
          <h2>Follow-ups due</h2>
          {followups.length ? (
            <List
              items={followups.map((l) => ({
                title: l.company,
                note: l.next_contact,
                status: "Review",
                href: "/admin/sponsors/" + l.id,
              }))}
            />
          ) : (
            <Empty>No follow-ups due. Set the next contact date on a campaign.</Empty>
          )}
          <Link href="/admin/sponsors">Open sponsor calendar →</Link>
        </section>
      </div>
      <section className="desk-card">
        <h2>Issue performance</h2>
        <p>
          Accepted sends by subject variant this month. Clicks count distinct recipients per issue,
          including possible automated traffic. A dash means tracking is unavailable or unconfirmed.
        </p>
        {subjects.length ? (
          <DataTable
            labels={["Issue", "Subject", "Accepted", "Delivered", "Opens", "Clicked"]}
            data={subjects.map((s) => [
              s.issue,
              s.variant,
              s.accepted,
              Number(s.delivered) || "—",
              Number(s.opened) || "—",
              Number(s.clicked) || "—",
            ])}
          />
        ) : (
          <Empty>Send an approved issue to start measuring engagement.</Empty>
        )}
      </section>
    </>
  );
}
type Reader = {
  id: number;
  email: string;
  status: string;
  source: string;
  created_at: string;
  topics_json: string;
  referrals: number;
  granted: string | null;
  internal: number;
  feedback: string | null;
};
export async function Audience({ filter, q, page }: { filter: string; q: string; page: number }) {
  const inactive = new Date(Date.now() - 90 * 86400000).toISOString();
  const conditions: string[] = ["lower(s.email) LIKE ?"];
  const params: (string | number)[] = ["%" + q.toLowerCase() + "%"];
  if (filter === "inactive") {
    conditions.push(
      "s.status='active' AND s.created_at<? AND EXISTS(SELECT 1 FROM press.newsletter_deliveries d WHERE d.subscriber_id=s.id AND d.status='accepted' AND d.tracking IS NOT NULL AND d.created_at>=? AND d.destinations!='{}') AND NOT EXISTS(SELECT 1 FROM press.newsletter_deliveries d WHERE d.subscriber_id=s.id AND d.clicked_at>=?)",
    );
    params.push(inactive, inactive, inactive);
  } else if (CATEGORIES.some((c) => c === filter)) {
    conditions.push("topics_json LIKE ?");
    params.push('%"' + filter + '"%');
  } else if (filter === "referrals")
    conditions.push("EXISTS(SELECT 1 FROM press.subscribers b WHERE b.referred_by=s.referral)");
  else if (filter) {
    conditions.push("s.status=?");
    params.push(filter);
  }
  const result = await rows<Reader>(
    `SELECT s.id,s.email,s.created_at,s.source,s.status,s.topics_json,s.feedback,s.internal,r.granted,
 (SELECT COUNT(*) FROM press.subscribers b WHERE b.referred_by=s.referral AND b.status='active' AND b.verified_at IS NOT NULL AND b.internal=0) AS referrals
 FROM press.subscribers s LEFT JOIN press.desk_rewards r ON r.subscriber_id=s.id WHERE ${conditions.join(" AND ")} ORDER BY s.id DESC LIMIT 41 OFFSET ?`,
    [...params, page * 40],
  );
  const href = (n: number) =>
    "/admin/subscribers?" + new URLSearchParams({ q, filter, page: String(n) });
  return (
    <>
      <Title
        title="Subscribers"
        description="All accounts including test addresses. Referrals count active readers who saved their preferences."
      />
      <form className="desk-inline">
        <input
          aria-label="Find by email"
          name="q"
          type="search"
          placeholder="Find by email"
          defaultValue={q}
        />
        <select name="filter" aria-label="Filter audience" defaultValue={filter}>
          <option value="">All readers</option>
          {["active", "unsubscribed", "bounced", "complained", "referrals", ...CATEGORIES].map(
            (v) => (
              <option key={v}>{v}</option>
            ),
          )}
          <option value="inactive">No tracked clicks in 90 days</option>
        </select>
        <button>Filter</button>
      </form>
      <div className="desk-card">
        {result.length ? (
          <DataTable
            labels={["Email", "Status", "Source", "Topics", "Referrals", "Actions"]}
            data={result.slice(0, 40).map((s) => [
              <div key="reader">
                {s.email}
                {s.internal ? " · internal" : ""}
                <small>{s.created_at.slice(0, 10)}</small>
                {s.feedback && <p>{s.feedback}</p>}
              </div>,
              s.status,
              s.source,
              JSON.parse(s.topics_json).join(", ") || "Weekly only",
              s.granted ? "Reward recorded" : s.referrals,
              s.status === "active" ? (
                <details key="actions">
                  <summary>Manage</summary>
                  {Number(s.referrals) >= 3 && !s.granted && (
                    <Action name="reward" id={s.id} back="/admin/subscribers">
                      <button>Mark reward granted</button>
                    </Action>
                  )}
                  <Action name="suppress" id={s.id} back="/admin/subscribers">
                    <label>
                      <input type="checkbox" required name="confirm" value="yes" /> Confirm
                    </label>
                    <button>Unsubscribe</button>
                  </Action>
                </details>
              ) : (
                "—"
              ),
            ])}
          />
        ) : (
          <Empty>No readers match these filters.</Empty>
        )}
      </div>
      <div className="desk-inline">
        {page > 0 && <Link href={href(page - 1)}>← Previous</Link>}
        {result.length > 40 && <Link href={href(page + 1)}>Next →</Link>}
      </div>
    </>
  );
}
export async function Community() {
  const threads = await getForumThreads(false, 12);
  const api = await community()
    .selectFrom("agentKeys")
    .select((eb) => [
      eb.fn.countAll().as("keys"),
      eb.fn.count("owner").distinct().as("members"),
      eb.fn.max("lastUsed").as("latest"),
    ])
    .executeTakeFirstOrThrow();
  return (
    <>
      <Title
        title="Community & agents"
        description="Community activity and active read-only API credentials. Seed content may appear in the discussion list."
      />
      <section className="desk-card">
        <h2>Agent access</h2>
        <p>
          {api.keys} active keys across {api.members} accounts. Last use{" "}
          {api.latest?.slice(0, 10) || "unavailable"}.
        </p>
      </section>
      <section className="desk-card">
        <h2>Recent discussions</h2>
        <List
          items={threads.map((t) => ({
            title: t.title,
            note: t.category + " · " + t.activity.slice(0, 10),
            status: t.count + " replies",
            href: "/story/" + t.slug + "#forum",
          }))}
        />
      </section>
    </>
  );
}
export function Settings() {
  const env = process.env;
  const features = [
    ["Publication database", postgresEnabled() ? "PostgreSQL" : "SQLite"],
    [
      "Newsletter delivery",
      env.NEWSLETTER_FROM && (env.RESEND_API_KEY || env.NEWSLETTER_SMTP_URL)
        ? "Configured"
        : "Missing sender or provider",
    ],
    [
      "Scheduled sends",
      env.PRESS_ENABLE_SENDING === "1" && Number(env.PRESS_WORKER_SECRET?.length) >= 32
        ? "Enabled · requires external scheduler"
        : "Disabled",
    ],
    ["Welcome emails", env.PRESS_WELCOME === "1" ? "Queued for new readers" : "Off"],
    ["Weekly drafts", env.PRESS_AUTO_DRAFT === "1" ? "Wednesdays · UTC" : "Off"],
    ["Link measurement", env.PRESS_TRACK_CLICKS === "1" ? "Enabled" : "Off"],
    ["Mail events", env.RESEND_WEBHOOK_SECRET ? "Signing key set" : "Off"],
    [
      "Stripe checkout",
      env.STRIPE_SECRET_KEY && env.STRIPE_WEBHOOK_SECRET ? "Keys configured" : "Off",
    ],
    [
      "AI suggestions",
      env.PRESS_AI_ENDPOINT && env.PRESS_AI_MODEL && env.PRESS_AI_KEY ? "Configured" : "Off",
    ],
  ];
  return (
    <>
      <Title
        title="Settings"
        description="Server configuration as of this request. No credentials are displayed or tested."
      />
      <div className="desk-card">
        <DataTable labels={["Service", "Configuration"]} data={features} />
      </div>
      <p className="desk-note">
        Manage access and provider keys in the server environment. See docs/publisher.md for setup.
      </p>
    </>
  );
}
