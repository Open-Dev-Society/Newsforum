import type { Edition } from "@/lib/editions";
import { publicOrigin } from "./launch";
import { escapeHtml } from "./letter";
import { renderIssue } from "./message";

// Produce campaign HTML only. Sender must generate its own per-recipient opt-out.
export function senderDraft(issue: Edition, origin: string, address?: string) {
  if (!publicOrigin(origin)) throw Error("The campaign needs a public HTTPS origin.");
  if (issue.sample || issue.sponsorPreview || issue.slug === "_welcome")
    throw Error("Only a reader edition can be exported.");
  const { html, subject } = renderIssue(issue, origin, "sender-template");
  const marker = 'href="' + new URL("/unsubscribe?token=sender-template", origin).href + '"';
  if (html.split(marker).length !== 2)
    throw Error("Expected exactly one unsubscribe link in the edition.");
  const postal = address?.trim() || "[DRAFT — add the publisher’s postal address before sending]";
  const footer = '<p style="text-align:center;color:#686868;font:13px Arial,sans-serif">' +
    escapeHtml(postal) + "</p>";
  return {
    subject,
    html: html.replace(marker, 'href="{{unsubscribe_link}}"').replace("</body>", () => footer + "</body>"),
  };
}
