import { renderIssue } from "./message";
import { type Edition } from "@/lib/editions";
import { one, rows, secret, utc } from "@/lib/press/store";

export type Send = (
  recipient: string,
  message: ReturnType<typeof renderIssue>,
) => Promise<void | string>;
type Options = {
  segment?: string;
  subjectB?: string;
  batch?: number;
  until?: string;
  welcome?: boolean;
  excludeInternal?: boolean;
  tracking?: boolean;
};
function topicFilter(segment?: string) {
  return segment ? ["%" + JSON.stringify(segment) + "%"] : [];
}
export async function hasRecipients(slug: string, until: string, segment: string) {
  return !!(await one(
    `SELECT s.id FROM press.subscribers s WHERE s.status='active' AND s.created_at<=?
 AND NOT EXISTS (SELECT 1 FROM press.newsletter_deliveries d WHERE d.subscriber_id=s.id AND d.issue=?)
 ${segment ? "AND s.topics_json LIKE ?" : ""} LIMIT 1`,
    [until, slug, ...topicFilter(segment)],
  ));
}
type Reader = { id: number; email: string; preferences_token: string | null };

// A schedule captures an audience cutoff. Re-check active status when claiming each recipient.
export async function deliver(issue: Edition, origin: string, send: Send, opts: Options = {}) {
  if (issue.sample) throw new Error("Sample issues cannot be sent.");
  if (new URL(origin).protocol !== "https:") throw new Error("Set a public HTTPS site URL first.");
  renderIssue(issue, origin, "preview");
  const readers = await rows<Reader>(
    `SELECT id,email,preferences_token FROM press.subscribers s
 WHERE status='active' AND created_at<=? AND NOT EXISTS(SELECT 1 FROM press.newsletter_deliveries d WHERE d.issue=? AND d.subscriber_id=s.id)
 ${opts.welcome ? "AND welcome_due IS NOT NULL" : ""}
 ${opts.excludeInternal ? "AND internal=0" : ""}
 ${opts.segment ? "AND topics_json LIKE ?" : ""}
 ORDER BY id LIMIT ?`,
    [opts.until || utc(), issue.slug, ...topicFilter(opts.segment), opts.batch || 2147483647],
  );
  let accepted = 0;
  for (const reader of readers) {
    const token = secret(),
      tracking = secret();
    const variant = opts.subjectB && reader.id % 2 === 0 ? "B" : "A";
    const destinations: Record<string, string> = {};
    const tracked = (key: string, url: string) => {
      const target = new URL(url, origin);
      if (!["https:", "http:"].includes(target.protocol)) throw new Error("Invalid destination");
      if (!opts.tracking) return target.href;
      destinations[key] = target.href;
      return new URL("/api/press/click?t=" + tracking + "&k=" + key, origin).href;
    };
    const custom: Edition = {
      ...issue,
      sections: issue.sections.map((s, i) => ({ ...s, href: tracked("section" + i, s.href) })),
      titleSponsor: issue.titleSponsor && {
        ...issue.titleSponsor,
        url: tracked("title", issue.titleSponsor.url),
      },
      sponsor: issue.sponsor && { ...issue.sponsor, url: tracked("featured", issue.sponsor.url) },
    };
    const account =
      reader.preferences_token ||
      (
        await one<{ preferences_token: string }>(
          `UPDATE press.subscribers SET preferences_token=COALESCE(preferences_token,?),referral=COALESCE(referral,?) WHERE id=? RETURNING preferences_token`,
          [secret(), secret().slice(0, 24), reader.id],
        )
      )?.preferences_token;
    const msg = renderIssue(custom, origin, token, account);
    if (variant === "B") msg.subject = opts.subjectB!;
    const claimed = await one(
      `INSERT INTO press.newsletter_deliveries(issue,subscriber_id,token,status,created_at,variant,tracking,destinations)
    SELECT ?,id,?,'sending',?,?,?,? FROM press.subscribers WHERE id=? AND status='active'
    ${opts.segment ? "AND topics_json LIKE ?" : ""}
    ${opts.excludeInternal ? "AND internal=0" : ""}
    ON CONFLICT(issue,subscriber_id) DO NOTHING RETURNING subscriber_id`,
      [
        issue.slug,
        token,
        utc(),
        variant,
        tracking,
        JSON.stringify(destinations),
        reader.id,
        ...topicFilter(opts.segment),
      ],
    );
    if (!claimed) continue;
    try {
      const provider = await send(reader.email, msg);
      await rows(
        "UPDATE press.newsletter_deliveries SET status='accepted',provider_id=? WHERE token=?",
        [provider || null, token],
      );
      accepted++;
    } catch {
      await rows("UPDATE press.newsletter_deliveries SET status='review' WHERE token=?", [token]);
      throw new Error(
        "Delivery stopped. Check the provider status for subscriber " +
          reader.id +
          " before resuming.",
      );
    }
  }
  return accepted;
}
