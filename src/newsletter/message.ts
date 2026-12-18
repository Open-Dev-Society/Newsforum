import { SITE_CONFIG } from "@/lib/constants";
import type { Edition } from "@/lib/editions";
import { escapeHtml as esc, letter } from "./letter";

function welcome(issue: Edition, origin: string, manage: string, unsubscribe: string) {
  const web = new URL("/newsletter", origin).href;
  const text = [issue.title, "From " + SITE_CONFIG.name, web, issue.intro];
  const link = (url: string, label: string) =>
    `<a style="color:#1155cc" href="${esc(url)}">${esc(label)}</a>`;
  const blocks = issue.sections.map((s) => {
    const url = new URL(s.href, origin);
    if (!["https:", "http:"].includes(url.protocol)) throw new Error("Invalid newsletter link");
    text.push(s.title, ...s.paragraphs, s.link + " — " + url.href);
    return `<h2>${esc(s.title)}</h2>${s.paragraphs.map((p) => "<p>" + esc(p) + "</p>").join("")}${link(url.href, s.link)}`;
  });
  if (manage) text.push("Preferences and referrals — " + manage);
  text.push("Open Dev Society", "Unsubscribe — " + unsubscribe);
  return {
    subject: issue.title,
    text: text.join("\n\n"),
    html: `<div style="max-width:600px;margin:auto;font:16px/1.5 Arial,sans-serif">
    ${link(web, SITE_CONFIG.name)}<h1>${esc(issue.title)}</h1><p>${esc(issue.intro)}</p>${blocks.join("")}
    <p>Open Dev Society · ${manage ? link(manage, "Preferences and referrals") + " · " : ""}${link(unsubscribe, "Unsubscribe")}</p></div>`,
  };
}

export function renderIssue(issue: Edition, origin: string, token: string, preferences?: string) {
  const url = (path: string) => new URL(path, origin).href;
  const manage = preferences ? url("/preferences?token=" + encodeURIComponent(preferences)) : "";
  const unsubscribe = url("/unsubscribe?token=" + encodeURIComponent(token));
  const message =
    issue.slug === "_welcome"
      ? welcome(issue, origin, manage, unsubscribe)
      : letter(issue, origin, { manage, unsubscribe });
  return {
    ...message,
    html: `<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1"><meta charset="utf-8"><style>@media only screen and (max-width:500px){h1{font-size:36px!important;margin-top:28px!important}}</style></head>
<body style="margin:0;padding:26px 16px 54px;background:white;color:#111">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all">${esc(issue.intro)}</div>
${message.html}</body></html>`,
    list: { unsubscribe: url("/api/unsubscribe?token=" + encodeURIComponent(token)) },
    headers: { "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
  };
}
