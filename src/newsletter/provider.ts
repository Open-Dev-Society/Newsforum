import nodemailer from "nodemailer";
import type { Send } from "./deliver";
import { check, rows, one, utc } from "@/lib/press/store";

export function mailer(): Send {
  const { NEWSLETTER_FROM: from, NEWSLETTER_SMTP_URL: smtp, RESEND_API_KEY: key } = process.env;
  check(
    from && (key || (smtp && /^smtps?:\/\//.test(smtp))),
    "Set a verified sender and configure Resend or authenticated SMTP.",
  );
  // A worker reuses this sender for its entire batch. Keep requests sequential.
  let nextRequest = 0;
  if (key)
    return async (to, m) => {
      const wait = nextRequest - Date.now();
      if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
      nextRequest = Date.now() + 550;
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
        body: JSON.stringify({
          from,
          to,
          html: m.html,
          text: m.text,
          subject: m.subject,
          headers: { ...m.headers, "List-Unsubscribe": "<" + m.list.unsubscribe + ">" },
        }),
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) throw new Error("Mail provider rejected request");
      const result = await res.json();
      if (!result.id) throw new Error("Missing provider receipt");
      return result.id;
    };
  const transport = nodemailer.createTransport({
    url: smtp!,
    requireTLS: true,
    disableFileAccess: true,
    disableUrlAccess: true,
  });
  return async (to, message) => {
    const result = await transport.sendMail({ ...message, from, to: { name: "", address: to } });
    if (!result.accepted.length) throw new Error("No accepted recipients");
    return result.messageId;
  };
}

export async function mailEvent(type: string, id: string) {
  const row = await one<{ subscriber_id: number }>(
    "SELECT subscriber_id FROM press.newsletter_deliveries WHERE provider_id=?",
    [id],
  );
  if (!row) return false;
  if (type === "email.bounced" || type === "email.complained") {
    await rows(
      `UPDATE press.subscribers SET status=?, suppressed_at=COALESCE(suppressed_at,?) WHERE id=? AND status='active'`,
      [type.split(".")[1], utc(), row.subscriber_id],
    );
  } else if (type === "email.delivered" || type === "email.opened") {
    const field = type === "email.delivered" ? "delivered_at" : "opened_at";
    await rows(
      `UPDATE press.newsletter_deliveries SET ${field}=COALESCE(${field},?) WHERE provider_id=?`,
      [utc(), id],
    );
  }
  return true;
}
