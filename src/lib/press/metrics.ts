import { one, rows, utc } from "./store";
// UTC month-to-date. Net = paid campaign amounts less recorded refunds for that payment cohort.
// Accepted, delivered, opened and clicked count distinct issue/recipient ledger rows. Ignore staff and test readers.
export async function overview(now = utc()) {
  const start = now.slice(0, 7) + "-01T00:00:00.000Z";
  const [stats, sources, activity, subjects, followups] = await Promise.all([
    one<{
      active: number;
      added: number;
      net: number;
      leads: number;
      queued: number;
      accepted: number;
      delivered: number;
      clicked: number;
      review: number;
    }>(
      `SELECT
 (SELECT COUNT(*) FROM press.subscribers WHERE status='active' AND internal=0) AS active,
 (SELECT COUNT(*) FROM press.subscribers WHERE internal=0 AND created_at>=?) AS added,
 (SELECT COALESCE(SUM(amount-refunded),0) FROM press.desk_orders WHERE live=1 AND paid>=?) AS net,
 (SELECT COUNT(*) FROM press.sponsor_inquiries WHERE stage='new') AS leads,
 (SELECT COUNT(*) FROM press.desk_editions WHERE state='scheduled') AS queued,
 COUNT(*) AS accepted, COUNT(d.delivered_at) AS delivered,COUNT(d.clicked_at) AS clicked,
 (SELECT COUNT(*) FROM press.newsletter_deliveries WHERE status='review' OR (status='sending' AND created_at<?)) AS review
 FROM press.newsletter_deliveries d JOIN press.subscribers s ON s.id=d.subscriber_id
 WHERE d.status='accepted' AND d.issue!='_welcome' AND s.internal=0 AND d.created_at>=?`,
      [start, start, new Date(Date.parse(now) - 900000).toISOString(), start],
    ),
    rows<{ source: string; n: number }>(
      "SELECT source,COUNT(*) AS n FROM press.subscribers WHERE internal=0 AND created_at>=? GROUP BY source ORDER BY n DESC",
      [start],
    ),
    rows<{ day: string; n: number }>(
      "SELECT substr(created_at,1,10) AS day,COUNT(*) AS n FROM press.subscribers WHERE internal=0 AND created_at>=? GROUP BY substr(created_at,1,10) ORDER BY day",
      [start],
    ),
    rows<{
      issue: string;
      variant: string;
      accepted: number;
      delivered: number;
      opened: number;
      clicked: number;
    }>(
      `SELECT issue,variant,COUNT(*) AS accepted,COUNT(delivered_at) AS delivered,COUNT(opened_at) AS opened,COUNT(clicked_at) AS clicked FROM press.newsletter_deliveries d JOIN press.subscribers s ON s.id=d.subscriber_id WHERE s.internal=0 AND d.status='accepted' AND d.issue!='_welcome' AND d.created_at>=? GROUP BY issue,variant ORDER BY MAX(d.created_at) DESC LIMIT 40`,
      [start],
    ),
    rows<{ id: number; company: string; next_contact: string }>(
      "SELECT id,company,next_contact FROM press.sponsor_inquiries WHERE next_contact<=? AND stage!='closed' ORDER BY next_contact LIMIT 12",
      [now.slice(0, 10)],
    ),
  ]);
  const byDay = new Map(activity.map((d) => [d.day, Number(d.n)]));
  const days = Array.from({ length: Number(now.slice(8, 10)) }, (_, i) => {
    const day = now.slice(0, 8) + String(i + 1).padStart(2, "0");
    return { day, n: byDay.get(day) || 0 };
  });
  return { stats: stats!, sources, days, subjects, followups };
}
