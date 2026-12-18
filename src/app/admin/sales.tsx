import Link from "next/link";
import { notFound } from "next/navigation";
import { rows, utc } from "@/lib/press/store";
import { leadById, orderById, money, stages, type Lead } from "@/lib/press/campaigns";
import { nextFriday } from "@/lib/press/editorial";
import { packages } from "@/lib/sponsorship";
import { Action, Title, Empty, DataTable } from "./ui";
import { SITE_CONFIG } from "@/lib/constants";

function Plan() {
  return (
    <div className="desk-pair">
      <label>
        Placement
        <select name="placement">
          {packages.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Campaign
        <select name="run">
          <option value="single">One Friday</option>
          <option value="four">Four Fridays · 10% off</option>
        </select>
      </label>
    </div>
  );
}
function proposal(l: Lead) {
  return l.amount
    ? l.placement + " · " + (l.run === "four" ? "4 issues" : "1 issue") + " · " + money(l.amount)
    : "Quote pending";
}
export async function Sales({ page }: { page: number }) {
  const days = Array.from({ length: 8 }, (_, i) =>
    new Date(Date.parse(nextFriday()) + 604800000 * i).toISOString().slice(0, 10),
  );
  const [leads, slots, issues] = await Promise.all([
    rows<Lead>("SELECT * FROM press.sponsor_inquiries ORDER BY id DESC LIMIT 41 OFFSET ?", [
      page * 40,
    ]),
    rows<{ day: string; position: string; company: string; inquiry: number }>(
      `SELECT day,position,company,inquiry FROM press.desk_slots s JOIN press.sponsor_inquiries l ON s.inquiry=l.id WHERE day BETWEEN ? AND ?`,
      [days[0], days[7]],
    ),
    rows<{ day: string }>(
      "SELECT substr(scheduled,1,10) AS day FROM press.desk_editions WHERE kind='issue' AND state!='draft' AND scheduled IS NOT NULL AND substr(scheduled,1,10) BETWEEN ? AND ?",
      [days[0], days[7]],
    ),
  ]);
  return (
    <>
      <Title
        title="Sponsorships"
        description="Manage inquiries, reserve placements and review sponsor results."
      >
        <Link href="/sponsor">View rate card ↗</Link>
      </Title>
      <div className="desk-split">
        <section className="desk-card">
          <h2>Friday inventory</h2>
          <DataTable
            labels={["Issue date", "Title", "Featured"]}
            data={days.map((day) => [
              day,
              ...["title", "featured"].map((pos) => {
                const slot = slots.find((s) => s.day === day && s.position === pos);
                return slot ? (
                  <Link key={pos} href={"/admin/sponsors/" + slot.inquiry}>
                    {slot.company}
                  </Link>
                ) : issues.some((d) => d.day === day) ? (
                  "Locked"
                ) : (
                  "Open"
                );
              }),
            ])}
          />
        </section>
        <section className="desk-card">
          <h2>Add a prospect</h2>
          <p>Save a lead for personal follow-up. No email will be sent.</p>
          <Action name="lead" back="/admin/sponsors">
            <label>
              Company
              <input name="company" required maxLength={120} />
            </label>
            <label>
              Contact email
              <input type="email" name="email" required maxLength={254} />
            </label>
            <Plan />
            <label>
              Campaign brief
              <textarea rows={3} name="brief" maxLength={2000} />
            </label>
            <button className="desk-primary">Add prospect</button>
          </Action>
        </section>
      </div>
      <section className="desk-card">
        <h2>Pipeline</h2>
        {leads.length ? (
          <DataTable
            labels={["Company", "Proposed campaign", "Stage", "Next contact"]}
            data={leads.slice(0, 40).map((l) => [
              <Link key={l.id} href={"/admin/sponsors/" + l.id}>
                {l.company}
              </Link>,
              proposal(l),
              l.stage,
              l.next_contact || "—",
            ])}
          />
        ) : (
          <Empty>New inquiries and prospects will appear here.</Empty>
        )}
        <div className="desk-inline">
          {page > 0 && <Link href={"/admin/sponsors?page=" + (page - 1)}>← Previous</Link>}
          {leads.length > 40 && <Link href={"/admin/sponsors?page=" + (page + 1)}>Next →</Link>}
        </div>
      </section>
    </>
  );
}

type Result = {
  day: string;
  position: string;
  published: string | null;
  accepted: number;
  delivered: number;
  tracked: number;
  clicks: number;
};
export async function Deal({ id }: { id: number }) {
  const l = await leadById(id);
  if (!l) notFound();
  const order = await orderById(id);
  const results = await rows<Result>(
    `SELECT x.day,x.position,e.published,COUNT(s.id) AS accepted,
 COUNT(CASE WHEN s.id IS NOT NULL THEN d.delivered_at END) AS delivered,
 COUNT(CASE WHEN s.id IS NOT NULL AND d.destinations!='{}' THEN 1 END) AS tracked,
 COUNT(CASE WHEN s.id IS NOT NULL THEN c.clicked END) AS clicks
 FROM press.desk_slots x LEFT JOIN press.desk_editions e ON e.kind='issue' AND substr(e.scheduled,1,10)=x.day
 LEFT JOIN press.newsletter_deliveries d ON d.issue=e.slug AND d.status='accepted'
 LEFT JOIN press.subscribers s ON s.id=d.subscriber_id AND s.internal=0
 LEFT JOIN press.desk_clicks c ON c.issue=d.issue AND c.subscriber_id=d.subscriber_id AND c.item=x.position
 WHERE x.inquiry=? GROUP BY x.day,x.position,e.published ORDER BY x.day,x.position DESC`,
    [id],
  );
  const ad = JSON.parse(l.creative || "{}");
  const props = { id, back: "/admin/sponsors/" + id };
  const booked = results.length > 0;
  return (
    <>
      <Title title={l.company} description={proposal(l) + " · " + l.stage}>
        <Link href="/admin/sponsors">← Sponsorships</Link>
      </Title>
      <div className="desk-split">
        <div className="desk-stack">
          <section className="desk-card">
            <h2>Campaign</h2>
            <strong>{l.email}</strong>
            <p className="desk-copy">{l.brief}</p>
            <Action name="update" {...props}>
              <div className="desk-pair">
                <label>
                  Stage
                  <select name="stage" defaultValue={l.stage}>
                    {stages
                      .filter((s) => s !== "booked" || l.stage === "booked")
                      .map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                  </select>
                </label>
                <label>
                  Next contact
                  <input type="date" name="follow" defaultValue={l.next_contact || ""} />
                </label>
              </div>
              <label>
                Private notes
                <textarea name="notes" maxLength={4000} rows={4} defaultValue={l.notes} />
              </label>
              <button>Save details</button>
            </Action>
            <details>
              <summary>Draft a follow-up</summary>
              <textarea
                aria-label="Follow-up draft"
                rows={6}
                defaultValue={
                  "Hi " +
                  l.company +
                  " team,\n\nWould you be interested in reaching open-source developers through The Friday Merge? " +
                  (l.amount ? "We can offer " + proposal(l) + ". " : "") +
                  "You can preview the placements at " +
                  SITE_CONFIG.url +
                  "/sponsor.\n\nWhich launch date would work best for you?"
                }
              />
            </details>
          </section>
          <section className="desk-card">
            <h2>Booking & payment</h2>
            {!l.amount ? (
              <Action name="quote" {...props}>
                <Plan />
                <button>Set quote</button>
              </Action>
            ) : !booked ? (
              <Action name="book" {...props}>
                <label>
                  First Friday
                  <input
                    type="date"
                    name="start"
                    required
                    min={utc().slice(0, 10)}
                    defaultValue={nextFriday().slice(0, 10)}
                  />
                </label>
                <label>
                  <input type="checkbox" required name="confirm" value="yes" /> I checked for
                  competing sponsors.
                </label>
                <button className="desk-primary">Reserve dates</button>
              </Action>
            ) : (
              <>
                <p>
                  {results[0].day}
                  {l.run === "four" ? " to " + results[results.length - 1].day : ""} ·{" "}
                  {order?.paid
                    ? (order.live ? "Paid" : "Test payment") +
                      " · " +
                      money(order.amount) +
                      " · " +
                      money(order.refunded) +
                      " refunded"
                    : "Payment pending"}
                </p>
                {order?.invoice_url && (
                  <a rel="noreferrer" href={order.invoice_url}>
                    View Stripe invoice ↗
                  </a>
                )}
                {!order?.paid && (
                  <>
                    {order?.checkout_url && (
                      <label>
                        Stripe payment link
                        <input readOnly value={order.checkout_url} />
                      </label>
                    )}
                    <Action name="checkout" {...props}>
                      <button>
                        {order?.checkout_url
                          ? "Replace expired link"
                          : "Create Stripe payment link"}
                      </button>
                    </Action>
                  </>
                )}
                {!order && (
                  <Action name="release" {...props}>
                    <label>
                      <input type="checkbox" name="confirm" required value="yes" /> Release all
                      reserved dates
                    </label>
                    <button>Release campaign</button>
                  </Action>
                )}
              </>
            )}
          </section>
        </div>
        <section className="desk-card">
          <h2>Sponsor copy</h2>
          <p>
            {l.approved
              ? "Approved for future schedules. Saved editions retain their own copy."
              : "Review the copy and destination before approving this placement."}
          </p>
          <Action name="creative" {...props}>
            <label>
              Message
              <textarea name="copy" required maxLength={280} rows={5} defaultValue={ad.copy} />
            </label>
            {l.placement === "exclusive" && (
              <label>
                Featured message
                <textarea
                  required
                  rows={4}
                  maxLength={280}
                  name="second"
                  defaultValue={ad.second}
                />
              </label>
            )}
            <label>
              Link text
              <input name="label" required maxLength={45} defaultValue={ad.label} />
            </label>
            <label>
              HTTPS destination
              <input name="url" required type="url" maxLength={500} defaultValue={ad.url} />
            </label>
            <button className="desk-primary">Approve sponsor copy</button>
          </Action>
        </section>
      </div>
      {booked && (
        <section className="desk-card">
          <h2>Placement report</h2>
          <p>
            Unique readers per placement, excluding flagged tests and staff. Both placements in an
            exclusive issue reach the same audience. Clicks can include automated visits. A dash
            means unconfirmed or unavailable.
          </p>
          <DataTable
            labels={["Friday", "Position", "Accepted", "Delivered", "Clicked", "Click rate¹"]}
            data={results.map((r) => [
              r.day,
              r.position,
              r.published ? r.accepted : "—",
              Number(r.delivered) || "—",
              Number(r.tracked) ? r.clicks : "—",
              Number(r.tracked) ? ((r.clicks / r.tracked) * 100).toFixed(1) + "%" : "—",
            ])}
          />
          <small>¹ Unique clicks divided by accepted messages with link tracking.</small>
        </section>
      )}
    </>
  );
}
