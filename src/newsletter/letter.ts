import { SITE_CONFIG } from "@/lib/constants";
import { issueDate, issueNumber, issuePath, type Edition, type Placement } from "@/lib/editions";

export const escapeHtml = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

type Options = {
  online?: boolean;
  answer?: string;
  feedback?: string;
  unsubscribe?: string;
  manage?: string;
};

// The same markup goes into the web archive and the email. Use inline styles and
// ordinary links so the letter also works in clients without JavaScript or CSS files.
export function letter(issue: Edition, origin: string, options: Options = {}) {
  const e = escapeHtml;
  const absolute = (path: string) => {
    const url = new URL(path, origin);
    if (!["https:", "http:"].includes(url.protocol)) throw new Error("Invalid newsletter link");
    return url.href;
  };
  const demo = issue.sponsorPreview;
  const canonical = absolute(issuePath(issue));
  const web =
    canonical +
    (demo
      ? "?sponsors=" + demo
      : options.online && process.env.NODE_ENV === "development"
        ? "?sponsors=off"
        : "");
  const action = (key: string, value: string, hash: string) => {
    const target = new URL(web);
    target.searchParams.set(key, value);
    return target.href + "#" + hash;
  };
  type Icon = "arrow-right" | "arrow-up-right" | "heart" | "discussion";
  // Gmail can replace arrow characters with emoji. High-density transparent
  // images keep the same stroke and baseline as the site's Lucide icons.
  const icon = (name: Icon) =>
    `<img src="${e(absolute("/dispatch/" + name + ".png"))}" width="15" height="15" alt="" aria-hidden="true" style="width:15px;height:15px;display:inline-block;vertical-align:-3px;border:0">`;
  const link = (path: string, title: string, style = "", sponsored = false, mark?: Icon) => {
    const label = e(title);
    let content = label;
    if (mark === "heart" || mark === "discussion") content = icon(mark) + "&nbsp;" + label;
    else if (mark) {
      const split = label.lastIndexOf(" ") + 1;
      content =
        label.slice(0, split) +
        '<span style="white-space:nowrap">' +
        label.slice(split) +
        "&nbsp;" +
        icon(mark) +
        "</span>";
    }
    return `<a href="${e(absolute(path))}"${sponsored ? ' rel="sponsored"' : ""} style="color:#b13c0a;text-decoration:none;${style}">${content}</a>`;
  };
  const image = (path: string, alt: string, width = 632) =>
    `<img width="${width}" src="${e(absolute(path))}" alt="${e(alt)}" style="display:block;border:0;margin:0 auto;width:100%;max-width:${width}px;height:auto;border-radius:12px">`;
  const subject =
    (demo ? "[Sponsor preview] " : "") +
    issue.title +
    " — " +
    SITE_CONFIG.newsletterName +
    " № " +
    issueNumber(issue);
  const text = [subject, "From " + SITE_CONFIG.name, web, issueDate(issue), issue.intro];
  const box =
    "border:1px solid #eadfcb;background:#fff9ee;border-radius:14px;padding:26px 5%;margin:32px 0";
  const para = "margin:0 0 22px";
  const heading =
    "font:600 30px/1.13 Newsreader,Georgia,serif;letter-spacing:-0.8px;color:#21201d;margin:40px 0 20px";
  const option =
    "display:block;border:1px solid #e0dcd2;background:white;padding:14px 16px;margin:8px 0;border-radius:10px;font:15px/1.45 Inter,Arial,sans-serif;text-align:left";
  const sponsor = issue.titleSponsor;
  const example = demo ? "Example · " : "";
  const credit = example + "Presented by";
  if (sponsor) text.push(credit + " " + sponsor.company + " — " + absolute(sponsor.url));
  const welcome =
    "Each Friday we unpack one engineering decision behind the week’s news and show you how to test it yourself.";
  text.push("Welcome to The Friday Merge. " + welcome);
  const share = encodeURIComponent(canonical);
  const shareLinks = [
    link(
      "https://twitter.com/intent/tweet?url=" + share,
      "X",
      "font-weight:bold",
      false,
      "arrow-up-right",
    ),
    link(
      "https://www.linkedin.com/sharing/share-offsite/?url=" + share,
      "LinkedIn",
      "font-weight:bold",
      false,
      "arrow-up-right",
    ),
  ].join(" &nbsp; · &nbsp; ");
  const partner = sponsor
    ? `<div style="text-align:center;margin:42px 0">
    <div style="font:600 11px/1.45 Inter,Arial,sans-serif;letter-spacing:1.4px;text-transform:uppercase;color:#756e64;margin-bottom:12px">${e(example)}In partnership with</div>
    <a href="${e(absolute(sponsor.url))}" rel="sponsored" aria-label="${e(credit + " " + sponsor.company)}" style="font:bold 28px Arial,sans-serif;color:#111;text-decoration:none">${sponsor.logo ? image(sponsor.logo, sponsor.company, 254) : e(sponsor.company)}</a></div>`
    : "";
  function ad(item: Placement, top: boolean) {
    const label = example + (top ? "In partnership with" : "Sponsored");
    text.push(label + " — " + item.company);
    if (item.headline) text.push(item.headline);
    text.push(
      item.copy,
      ...(item.bullets ?? []).map((b) => "• " + b),
      item.label + " — " + absolute(item.url),
    );
    return `<aside id="${top ? "title-sponsorship" : "sponsorship"}" class="sponsor-slot" style="padding:0;background:white;border:0;margin:32px 0 48px;scroll-margin-top:110px">
      ${top ? "" : `<div style="font:bold 12px Arial,sans-serif;color:#555;margin-bottom:10px;text-transform:uppercase">${e(label)}</div>`}
      ${item.headline ? `<h3 style="font:600 26px/1.18 Newsreader,Georgia,serif;letter-spacing:-0.5px;margin:0 0 18px">${e(item.headline)}</h3>` : ""}
      ${item.banner ? `<a href="${e(absolute(item.url))}" rel="sponsored" style="display:block;margin:0 0 28px">${image(item.banner, item.company + " — " + (item.headline ?? item.label))}</a>` : ""}
      <p style="font:16px/1.55 Inter,Arial,sans-serif;color:#33312d;${para}">${link(item.url, item.company, "", true)} — ${e(item.copy)}</p>
      ${item.bullets ? `<ul style="list-style:disc;padding-left:22px;margin:0 0 24px">${item.bullets.map((b) => `<li style="margin:9px 0">${e(b)}</li>`).join("")}</ul>` : ""}
      ${link(item.url, item.label, "font:600 15px Inter,Arial,sans-serif;margin:0;text-decoration:underline;text-underline-offset:4px", true)}
    </aside>`;
  }
  const opening = sponsor ? ad(sponsor, true) : "";
  const jobs = issue.jobs?.length
    ? `<div style="${box};margin:42px 0 50px"><h3 style="font:600 26px/1.15 Newsreader,Georgia,serif;letter-spacing:-0.6px;margin:0 0 16px">Job openings</h3><ul style="list-style:none;padding:0;margin:0">${issue.jobs
        .map((j) => {
          text.push(j.role + " at " + j.company + " — " + absolute(j.url));
          return `<li style="border-top:1px solid #eadfcb;padding:12px 0 4px;line-height:1.4"><b style="font:600 13px Inter,Arial,sans-serif;color:#615c53">${e(j.company)}</b><br>${link(j.url, j.role, "font:600 15px/1.4 Inter,Arial,sans-serif", false, "arrow-up-right")}</li>`;
        })
        .join("")}</ul></div>`
    : "";
  const articles = issue.sections
    .map((s, i) => {
      text.push(s.title, ...s.paragraphs);
      if (s.example) text.push(s.example.code, s.example.caption);
      text.push(s.link + " — " + absolute(s.href));
      const introCount = i === 0 && s.paragraphs.length >= 4 ? 2 : 0;
      const paragraphs = s.paragraphs.map(
        (p, n) =>
          `<p style="${para}">${e(p)}</p>${!i && issue.cover && n === Math.min(4, s.paragraphs.length - 1) ? `<div style="margin:28px 0">${image(issue.cover.src, issue.cover.alt)}</div>` : ""}`,
      );
      return `<section id="${e(s.id)}" style="margin:0 5px 32px;scroll-margin-top:110px">
      ${paragraphs.slice(0, introCount).join("")}
      <h2 style="${heading}">${e(s.title)}</h2>
      ${paragraphs.slice(introCount).join("")}
      ${s.example ? `<pre style="margin:26px 0 8px;white-space:pre-wrap;overflow-wrap:anywhere;padding:18px;border-radius:10px;background:#28251f;color:#fff5de;font:14px/1.6 'Courier New',monospace">${e(s.example.code)}</pre><p style="margin:0 0 22px;color:#555">${e(s.example.caption)}</p>` : ""}
      ${link(s.href, s.link)}
      ${!i && issue.sponsor ? ad(issue.sponsor, false) : ""}
    </section>`;
    })
    .join("");
  const quiz = issue.quiz;
  const check = quiz
    ? `<div id="quick-check" style="margin:80px 5px;scroll-margin-top:110px">
    <h3 style="font:600 21px/1.36 Newsreader,Georgia,serif;margin:0 0 24px">Quick check · ${e(quiz.question)}</h3>
    ${quiz.answers.map((a, i) => link(action("answer", String(i), "quick-check"), a, option)).join("")}
    ${quiz.answers.some((_, i) => String(i) === options.answer) ? `<p role="status" style="margin:18px 0"><b>${String(quiz.correct) === options.answer ? "Correct." : "Try again."}</b> ${e(quiz.explanation)}</p>` : ""}
    </div>`
    : "";
  if (quiz) text.push(quiz.question, ...quiz.answers, web + "#quick-check");
  const takeaways = issue.sections.filter((s) => s.summary);
  const recap = takeaways.length
    ? `<div style="margin:0 5px"><h2 style="${heading}">Key takeaways</h2>
    <ul style="list-style:disc;padding-left:22px;margin:30px 0">${takeaways.map((s) => `<li style="margin:10px 0">${e(s.summary!)}</li>`).join("")}</ul>
    <div style="${box};text-align:center;padding:18px;border-radius:9px">Original source · ${link(issue.sections[0].href, issue.sections[0].link)}</div></div>`
    : "";
  if (takeaways.length) text.push("Key takeaways", ...takeaways.map((s) => s.summary!));
  if (issue.closing) text.push(issue.closing);
  const responses = [
    ["yes", "Yes, it helped 🔥"],
    ["no", "I’m still curious 🤔"],
  ];
  const prompt = "Did this week’s explanation make sense?";
  const feedback = `<div id="feedback" style="${box};padding:36px 4.5%;scroll-margin-top:110px">
    <h3 style="font:600 24px/1.25 Newsreader,Georgia,serif;margin:0 0 12px">${prompt}</h3>
    <p style="${para}">Could you explain the main idea to a teammate?</p>
    ${
      options.online
        ? `<form method="post" action="/api/newsletter/feedback"><input type="hidden" name="issue" value="${e(issue.slug)}">
      ${responses.map(([value, label]) => `<button type="submit" name="vote" value="${value}" style="${option};width:100%;max-width:290px;background:${value === options.feedback ? "#ffefdb" : "white"};color:#b13c0a;cursor:pointer">${label}</button>`).join("")}</form>
      ${options.feedback === "saved" ? '<p role="status" style="margin-top:15px">Thanks for your feedback.</p>' : responses.some(([v]) => v === options.feedback) ? '<p style="margin-top:15px">Select an answer to confirm your feedback.</p>' : ""}`
        : responses
            .map(([value, label]) =>
              link(action("feedback", value, "feedback"), label, option + ";max-width:265px"),
            )
            .join("")
    }
    </div>`;
  text.push(prompt, web + "#feedback");
  if (options.manage) text.push("Preferences and referrals — " + options.manage);
  if (options.unsubscribe) text.push("Open Dev Society", "Unsubscribe — " + options.unsubscribe);
  const html = `<div style="max-width:632px;margin:0 auto;color:#25231e;background:#fff;font:16px/1.65 Inter,Arial,sans-serif;overflow-wrap:anywhere;text-align:left">
    <div style="font:13px/1.5 Inter,Arial,sans-serif;text-align:right;color:#635c53;margin-bottom:18px">${e(issueDate(issue) || "№ " + issueNumber(issue))} &nbsp; | &nbsp; ${link(web, "Read online")}</div>
    ${image("/dispatch/merge-masthead.png", "The Friday Merge")}
    <h1 style="text-align:center;font:600 46px/1.04 Newsreader,Georgia,serif;letter-spacing:-1.7px;color:#21201d;text-wrap:balance;margin:40px 4px 16px">${e(issue.title)}</h1>
    <p style="text-align:center;color:#53524d;margin:0 5px 28px;font:18px/1.52 Inter,Arial,sans-serif;text-wrap:pretty">${e(issue.intro)}</p>
    <table role="presentation" width="100%" style="width:100%;font:13px/1.6 Inter,Arial,sans-serif;border-collapse:collapse;border-top:1px solid #e6e4dd;border-bottom:1px solid #e6e4dd"><tbody><tr>
      <td style="padding:14px 0">${link(web + "#feedback", "Rate", "font-weight:bold;white-space:nowrap", false, "heart")} &nbsp; ${link("/forum", "Discuss", "font-weight:bold;white-space:nowrap", false, "discussion")}</td>
      <td align="right" style="text-align:right">${shareLinks}</td>
    </tr></tbody></table>
    ${partner}
    <div style="${box};font:19px/1.45 Newsreader,Georgia,serif">
      <p style="margin:0 0 10px">Welcome to <b>The Friday Merge</b>. ${e(welcome)}</p>
      <p style="margin:0">${link("/newsletter", "Explore the archive", "font:600 14px Inter,Arial,sans-serif", false, "arrow-right")}</p>
    </div>
    ${opening}${jobs}${articles}${check}${recap}
    ${issue.closing ? `<p style="margin:24px 5px">${e(issue.closing)}</p>` : ""}
    <p style="margin:24px 5px"><strong>See you next Friday.</strong> The team at Dear Localhost</p>
    ${feedback}
    <div style="border-top:1px solid #e6e4dd;margin-top:54px;padding-top:14px;text-align:center;color:#686868;font:13px/1.8 Inter,Arial,sans-serif">
      ${shareLinks}<div style="margin-top:38px">
      ${options.manage ? link(options.manage, "Update your email preferences") + " · " : ""}${options.unsubscribe ? link(options.unsubscribe, "Unsubscribe") : link("/newsletter", "All issues") + " · " + link("/sponsor#placements", "Sponsor this newsletter")}<br>
      © ${e((issue.date || String(new Date().getUTCFullYear())).slice(0, 4))} The Friday Merge<br>
      ${link("/", "Published by Open Dev Society")}</div>
    </div>
  </div>`;
  return { subject, text: text.join("\n\n"), html };
}
