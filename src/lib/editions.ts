import { SITE_CONFIG } from "@/lib/constants";
// Newest first. The web edition, archive, preview and email share this copy.
export type Placement = {
  headline?: string;
  logo?: string;
  banner?: string;
  bullets?: string[];
  company: string;
  copy: string;
  label: string;
  url: string;
};
export type Edition = {
  number: number;
  slug: string;
  sample?: boolean;
  sponsorPreview?: "title" | "featured" | "exclusive" | "all";
  date?: string;
  jobs?: { company: string; role: string; url: string }[];
  quiz?: { question: string; answers: string[]; correct: number; explanation: string };
  closing?: string;
  cover?: { src: string; alt: string };
  title: string;
  intro: string;
  // Approved copy only. An exclusive campaign takes both positions.
  titleSponsor?: Placement;
  sponsor?: Placement; // After the lead story
  sections: {
    id: string;
    label: string;
    title: string;
    paragraphs: string[];
    summary?: string;
    example?: { code: string; caption: string };
    link: string;
    href: string;
  }[];
};

export const editions: Edition[] = [
  {
    number: 0,
    slug: "a-quieter-live-feed",
    sample: true,
    title: "A live feed that lets you finish reading",
    intro:
      "A new headline shouldn’t move the bookmark button under your cursor. Here’s how we keep the feed live while you read, plus two ways to explore a local copy of the feed with SQLite.",
    sections: [
      {
        id: "inside",
        label: "Inside Open Dev Society",
        title: "When should a new story appear?",
        paragraphs: [
          "You’re halfway through a headline. You reach for the bookmark button. Three new stories slide in and you save a completely different article. That tiny failure starts with a perfectly reasonable idea. A live feed should always show the latest data.",
          "We split that decision in two. While the page is visible, it checks for updates once a minute. If the last sync was recent, the server can skip calling all six sources again. When new links do arrive, the page offers you a button to bring them in.",
          "The difference is who gets to choose the moment the page moves. The server can keep working while you finish reading. Try the same split the next time you build a queue, an inbox or a dashboard that people leave open all day.",
        ],
        link: "Read the engineering notes",
        href: "/blog/building-the-live-feed",
      },
      {
        id: "repo",
        label: "Repo of the week",
        title: "Explore a SQLite file with Datasette",
        paragraphs: [
          "When you’re bringing together six sources, an empty category can mean two things. Nobody published a relevant story, or one of your importers stopped working. You need to see what actually landed in the database.",
          "Datasette gives you a browser interface for exploring tables and running queries. Start with a copy of public story data, group the rows by source, then compare the newest timestamp for each one. A quiet source is easy to spot when the other five have moved on.",
          "For a quick experiment, try Datasette Lite with a public CSV in your browser. Keep private subscriber records out of any data you share.",
        ],
        link: "Explore the Datasette project",
        href: "https://github.com/simonw/datasette",
      },
      {
        id: "tool",
        label: "Developer tip",
        title: "See how SQLite finds the newest stories",
        paragraphs: [
          "Open a SQLite shell on a test database. Put EXPLAIN QUERY PLAN before the query that selects your latest stories, including its sorting and limit. Now check whether the plan mentions a temporary B-tree for sorting.",
          "If it does, try an index that matches the way you filter and sort, inspect the plan again, and time both versions with realistic data. An index also adds work to every insert. For a tiny table, the original query might already be fast enough.",
        ],
        link: "Read SQLite’s query plan guide",
        href: "https://sqlite.org/eqp.html",
      },
      {
        id: "community",
        label: "Community question",
        title: "What should happen to a story you’ve already read?",
        paragraphs: [
          "A project you bookmarked yesterday just shipped a major update. Would you want it back at the top of your feed, a small update beside your bookmark, or a mention in Friday’s email? Share an example of an app that handles this well in the forum.",
        ],
        link: "Join the forum",
        href: "/forum",
      },
    ],
  },
];

export const issueDate = (issue: Edition) =>
  issue.date
    ? new Date(issue.date + "T12:00:00Z").toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
      })
    : "";
export const issuePath = (issue: Edition) => "/newsletter/" + issue.slug;
export const issueNumber = (issue: Edition) => String(issue.number).padStart(3, "0");
export function issueMatches(issue: Edition, query: string) {
  return [
    SITE_CONFIG.newsletterName,
    issue.title,
    issue.intro,
    issueNumber(issue),
    "newsletter",
    ...issue.sections.flatMap((s) => [s.label, s.title]),
  ]
    .join(" ")
    .toLowerCase()
    .includes(query.toLowerCase().trim());
}
