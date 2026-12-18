import { firstIssue, launchVisible } from "@/newsletter/first-issue";
import { getStories } from "@/db/queries";
import { editions, type Edition, type Placement } from "@/lib/editions";
import { posts, type Post } from "@/lib/publication";
import { CATEGORIES } from "@/lib/constants";
import { check, one, rows, utc } from "./store";

export type Draft = {
  id: number;
  slug: string;
  kind: "issue" | "post";
  title: string;
  document: string;
  state: string;
  scheduled: string | null;
  published: string | null;
  segment: string;
  subject_b: string;
  updated: string;
  revision: number;
};
export type Article = {
  intro: string;
  body: string;
  titleSponsor?: Placement;
  sponsor?: Placement;
};
export function article(d: Draft): Article {
  return JSON.parse(d.document);
}
export function asIssue(d: Draft): Edition {
  const data = article(d);
  const sections = data.body
    .split(/^##\s+/m)
    .filter((s) => s.trim())
    .map((part, i) => {
      const [heading, ...lines] = part.trim().split("\n");
      const last = lines.at(-1)?.trim() || "";
      const href =
        d.kind === "issue" &&
        /^(https?:\/\/|\/(?!\/))\S+$/.test(last) &&
        !last.includes("\\") &&
        URL.canParse(last, "https://localhost")
          ? lines.pop()!.trim()
          : "";
      return {
        id: "section-" + (i + 1),
        label: "The Friday Merge",
        title: heading.trim(),
        paragraphs: lines.map((l) => l.trim()).filter(Boolean),
        link: href ? "Read the source" : "Join the discussion",
        href: href || "/forum",
      };
    });
  return {
    slug: d.slug,
    number: d.id + editions.length,
    date: (d.published || d.scheduled)?.slice(0, 10),
    title: d.title,
    intro: data.intro,
    sections,
    titleSponsor: data.titleSponsor,
    sponsor: data.sponsor,
  };
}
function asPost(d: Draft): Post {
  const issue = asIssue(d);
  return {
    slug: d.slug,
    title: d.title,
    category: "Engineering",
    date: (d.published || d.updated).slice(0, 10),
    cover: "feeds",
    summary: issue.intro,
    sections: issue.sections.map((s) => ({ heading: s.title, paragraphs: s.paragraphs })),
  };
}
export async function published() {
  const all = await rows<Draft>(
    "SELECT * FROM press.desk_editions WHERE published IS NOT NULL ORDER BY published DESC",
  );
  return {
    editions: [
      ...all.filter((d) => d.kind === "issue").map(asIssue),
      ...(launchVisible() ? [firstIssue] : []),
      ...editions,
    ],
    posts: [...all.filter((d) => d.kind === "post").map(asPost), ...posts],
  };
}
export function draftById(id: number) {
  return one<Draft>("SELECT * FROM press.desk_editions WHERE id=?", [id]);
}
export function nextFriday(now = new Date()) {
  const d = new Date(now);
  d.setUTCHours(16, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + ((5 - d.getUTCDay() + 7) % 7));
  if (d <= now) d.setUTCDate(d.getUTCDate() + 7);
  return d.toISOString();
}
export async function saveDraft(
  data: {
    id?: number;
    revision?: number;
    title: string;
    intro: string;
    body: string;
    kind: string;
    subjectB: string;
    segment: string;
    slug?: string;
  },
  owner: string,
) {
  const { title, intro, body, kind, subjectB, segment } = data;
  check(
    ["issue", "post"].includes(kind) &&
      title &&
      title.length <= 160 &&
      intro &&
      intro.length <= 1500 &&
      body &&
      body.length <= 50000,
    "Add a title, introduction and article body within the limits.",
  );
  check(
    subjectB.length <= 160 &&
      !/[\r\n]/.test(title + subjectB) &&
      (!segment || CATEGORIES.some((c) => c === segment)),
    "Check the subject and topic.",
  );
  const doc = JSON.stringify({ intro, body: body.replace(/\r\n?/g, "\n") });
  if (data.id) {
    const saved = await one<{ id: number }>(
      `UPDATE press.desk_editions SET title=?,document=?,subject_b=?,segment=?,updated=?,revision=revision+1 WHERE id=? AND revision=? AND state='draft' AND kind=? RETURNING id`,
      [title, doc, subjectB, segment, utc(), data.id, data.revision || 0, kind],
    );
    check(saved, "Draft changed or is locked. Reload before editing.");
    return saved.id;
  }
  const slug =
    data.slug ||
    (title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 65) || "edition") +
      "-" +
      Date.now().toString(36);
  const saved = await one<{ id: number }>(
    `INSERT INTO press.desk_editions(slug,kind,title,document,subject_b,segment,updated,owner) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(slug) DO NOTHING RETURNING id`,
    [slug, kind, title, doc, subjectB, segment, utc(), owner],
  );
  return saved?.id;
}
export async function weeklyDraft(owner: string, day = nextFriday().slice(0, 10)) {
  // Feed items are research leads. Never ship a scraped description as editorial copy.
  const recent = await getStories({ sort: "latest", limit: 120 });
  const seen = new Set<string>();
  const now = Date.now();
  const candidates = recent
    .filter((story) => {
      const age = now - Date.parse(story.publishedAt);
      if (
        !Number.isFinite(age) ||
        age < 0 ||
        age > 7 * 86400000 ||
        story.sourceName === "Community" ||
        !/^https:\/\//i.test(story.sourceUrl) ||
        seen.has(story.domain)
      )
        return false;
      seen.add(story.domain);
      return true;
    })
    .slice(0, 5);
  check(candidates.length, "Refresh the feed to find stories published in the last seven days.");
  const body = candidates
    .map((story, i) =>
      [
        "## " + story.title.replace(/[\r\n]+/g, " "),
        i === 0
          ? "[Editor] Check the announcement date and primary source. Explain the mechanism, test a concrete example and spell out the limits of the claim."
          : "[Editor] Verify the date and original source. Explain what changed, who it affects and one decision a reader can make.",
        story.sourceUrl,
      ].join("\n"),
    )
    .join("\n\n");
  return saveDraft(
    {
      title: "The Friday Merge · " + day,
      intro:
        "[Editor] Lead with this week’s most consequential tech story. Replace the working title and review every source.",
      body,
      kind: "issue",
      subjectB: "",
      segment: "",
      slug: "friday-" + day,
    },
    owner,
  );
}
export async function placements(day: string) {
  const slots = await rows<{ position: string; creative: string; approved: number }>(
    `SELECT s.position,l.creative,l.approved FROM press.desk_slots s JOIN press.sponsor_inquiries l ON l.id=s.inquiry WHERE s.day=?`,
    [day],
  );
  const result: Pick<Article, "sponsor" | "titleSponsor"> = {};
  for (const slot of slots) {
    check(slot.approved, "Approve all booked sponsor copy before scheduling.");
    const ad = JSON.parse(slot.creative);
    if (slot.position === "title") result.titleSponsor = ad;
    else result.sponsor = ad.second ? { ...ad, copy: ad.second } : ad;
  }
  return result;
}
export async function schedule(d: Draft, when: string) {
  const date = new Date(when);
  check(
    d.state === "draft" && Number.isFinite(date.getTime()) && date.getTime() > Date.now(),
    "Choose a future date in UTC.",
  );
  check(
    d.kind === "post" || date.getUTCDay() === 5,
    "Schedule newsletter sends for a Friday in UTC.",
  );
  const scheduled = date.toISOString();
  if (d.kind === "issue")
    check(
      !(await one(
        "SELECT id FROM press.desk_editions WHERE kind='issue' AND substr(scheduled,1,10)=?",
        [scheduled.slice(0, 10)],
      )),
      "An issue is already scheduled for this Friday.",
    );
  if (d.kind === "issue") {
    const { intro, body } = article(d);
    check(
      ![d.title, intro, body].some((value) => value.includes("[Editor]")),
      "Finish the editorial notes and verify each source before scheduling.",
    );
  }
  const issue = asIssue(d);
  check(
    issue.sections.length && issue.sections.every((s) => s.paragraphs.length),
    "Each section needs a heading and a paragraph.",
  );
  const sponsors = d.kind === "issue" ? await placements(scheduled.slice(0, 10)) : {};
  const doc = JSON.stringify({ intro: issue.intro, body: article(d).body, ...sponsors });
  const saved = await one(
    "UPDATE press.desk_editions SET document=?,scheduled=?,state='scheduled',revision=revision+1,updated=? WHERE id=? AND revision=? AND state='draft' RETURNING id",
    [doc, scheduled, utc(), d.id, d.revision],
  );
  check(saved, "Draft changed. Reload and review.");
}
