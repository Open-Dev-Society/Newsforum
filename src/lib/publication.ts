import { SITE_CONFIG } from "@/lib/constants";
// First-party articles are maintained here, separately from imported and user-submitted stories.
// The first item leads the homepage. Keep the slug stable when editing a published post.
export const posts = [
  {
    slug: "introducing-dear-localhost",
    title: `Introducing ${SITE_CONFIG.name}, a publication for developers`,
    category: "Announcements",
    cover: "hello",
    date: "2026-12-15",
    summary:
      "A home for our engineering blog, the projects we follow, and the people building them.",
    sections: [
      {
        heading: "The work behind OpenStock",
        paragraphs: [
          "More than 15,000 people use OpenStock. When we release a change, those people see the result. A release note rarely has room for the experiments that failed, the decisions we debated, or the things we’d do differently next time.",
          `${SITE_CONFIG.name} gives us room to tell those stories. This is the official Open Dev Society blog, where we’ll write about our projects and the engineering decisions behind them.`,
        ],
      },
      {
        heading: "A feed you can talk back to",
        paragraphs: [
          "Some of the best technical conversations start with a link. A new repository shows up on GitHub. A paper makes a surprising claim. Someone on Hacker News has already tried it in production.",
          "The live feed brings those links together. Follow a topic, save a story for later, or share what happened when you tried it. The forum keeps the conversation attached to the story that started it.",
        ],
      },
      {
        heading: "For your inbox",
        paragraphs: [
          `${SITE_CONFIG.newsletterName} is our weekly newsletter. Every Friday we’ll break down a major tech story and explain what the week’s releases mean for developers. If you use OpenStock, you can sign up here with the email address you prefer.`,
        ],
      },
    ],
  },
  {
    slug: "building-the-live-feed",
    title: "How we built a live tech feed from six sources",
    category: "Engineering",
    cover: "feeds",
    date: "2026-12-15",
    summary:
      "A look at how we collect links, handle a slow source, and keep new stories from interrupting your reading.",
    sections: [
      {
        heading: "Different signals, one story format",
        paragraphs: [
          "A repository has stars and forks. A paper has authors and an abstract. A Hacker News submission has a score and a discussion. Treating them as identical would throw away the information that makes each useful.",
          `${SITE_CONFIG.name} fetches stories from Hacker News, GitHub, Lobsters, Hugging Face Papers, Spaceflight News, and DEV Community. Each source gets its own adapter. The adapter fills in a shared set of fields, including a title, a link, and a publication time, and preserves source-specific details alongside them.`,
        ],
      },
      {
        heading: "A slow source can sit out a round",
        paragraphs: [
          "The six requests run in parallel. If one service is unavailable, the other results can still reach readers. We use the source URL to recognize links we’ve already seen, so a popular project can appear in several refreshes without getting a new discussion every time.",
          "That choice has a limit. Two URLs can point to the same article. Matching by title instead would create a different problem, especially for projects that use the same headline for every release.",
        ],
      },
      {
        heading: "Let readers choose when to refresh",
        paragraphs: [
          "A visible feed checks for updates every minute. The server checks the age of the most recent sync before it contacts the sources again. With a two-minute freshness window, two readers opening the page a few seconds apart can usually share one result.",
          "When new links arrive, the feed offers a button to load them. That keeps the story under your cursor in place while you finish reading.",
        ],
      },
    ],
  },
  {
    slug: "reading-a-trending-repository",
    title: "Three things to check before you adopt a GitHub project",
    category: "Open source",
    cover: "stars",
    date: "2026-12-15",
    summary:
      "Before adopting a new dependency, take a few minutes to look at its releases, issues, and tests.",
    sections: [
      {
        heading: "Start at the last release",
        paragraphs: [
          "A star tells you someone found a project interesting. To find out what you can actually install, open the latest release and compare its examples with the default branch. A feature in the README might still be waiting for a release.",
        ],
      },
      {
        heading: "Read one closed bug report",
        paragraphs: [
          "Choose an issue that resembles a problem your team might encounter. Can you follow the report to a fix? Look for a small reproduction, a linked change, and a release containing the patch. That trail gives you a practical picture of what happens when something breaks.",
        ],
      },
      {
        heading: "Look for your edge case",
        paragraphs: [
          "If you need a parser to handle partial input, search the tests for incomplete files. If you rely on a specific runtime, check the versions in the continuous integration workflow. A five-minute check can uncover an assumption that a polished demo leaves out.",
          "Found something unexpected? Share the repository and the smallest example you can reproduce in the forum.",
        ],
      },
    ],
  },
];

export type Post = (typeof posts)[number];

export function postDate(post: Post) {
  return new Date(post.date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function readingTime(post: { sections: { paragraphs: string[] }[] }) {
  const words = post.sections
    .flatMap((section) => section.paragraphs)
    .join(" ")
    .split(/\s+/).length;
  return Math.max(1, Math.ceil(words / 200)) + " min read";
}
