import { rows, one } from "@/lib/press/store";
export async function sponsorReport(id?: string) {
  if (id !== undefined) {
    if (!/^[1-9]\d*$/.test(id)) throw new Error("Enter a numeric inquiry ID.");
    const record = await one(
      "SELECT id, company,email,brief,created_at,stage,notes FROM press.sponsor_inquiries WHERE id=?",
      [Number(id)],
    );
    if (!record) throw new Error("No inquiry with that ID.");
    return JSON.stringify(record, null, 2);
  }
  const count = await one("SELECT COUNT(*) AS n FROM press.subscribers WHERE status='active'");
  const recent = await rows(
    "SELECT issue,CAST(COUNT(*) AS INTEGER) AS accepted FROM press.newsletter_deliveries WHERE status='accepted' AND issue!='_welcome' GROUP BY issue ORDER BY MAX(created_at) DESC LIMIT 4",
  );
  const leads = await rows(
    "SELECT id,company,created_at,stage FROM press.sponsor_inquiries ORDER BY id DESC LIMIT 25",
  );
  return [
    "Active newsletter subscriptions — " + count?.n,
    "Recent SMTP acceptances including tests",
    JSON.stringify(recent, null, 2),
    "Latest inquiries",
    JSON.stringify(leads, null, 2),
    "View a private brief with npm run newsletter -- sponsors <id>",
  ].join("\n");
}
