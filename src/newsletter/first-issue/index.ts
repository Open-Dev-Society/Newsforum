import type { Edition } from "@/lib/editions";

// A private first-issue.ts can supply the publisher's edition in a local checkout.
// This fixture exercises the same reader and sponsor layouts without allowing sends.
export const firstIssue: Edition = {
  number: 1,
  sample: true,
  slug: "a-feed-that-keeps-your-place",
  title: "A live feed that keeps your place",
  intro:
    "You reach for a bookmark and the page moves. A new headline has pushed the story you wanted out from under your cursor. This sample issue explores how to keep a feed current without interrupting the reader.",
  jobs: [
    { company: "Open source", role: "Explore projects looking for contributors", url: "https://github.com/topics/good-first-issue" },
  ],
  cover: { src: "/dispatch/feeds.svg", alt: "Two browser windows showing different views of a feed" },
  sections: [
    {
      id: "reading",
      label: "Engineering",
      title: "Separate fetching from showing",
      paragraphs: [
        "Imagine you’re halfway down a list of ten stories. Three new stories arrive while you’re reading the fourth.",
        "If the page puts all three at the top immediately, the story you were reading becomes number seven. Your eyes have to find it again.",
        "Keep the current list in place. Collect incoming stories in a second list, keyed by their stable IDs. A small button can tell you how many stories are waiting.",
        "When you choose to load them, merge the two lists and clear the count. If the same story arrived twice, keep one copy.",
      ],
      summary: "A background refresh can finish before the reader chooses to see it.",
      link: "Read the React guide to list keys",
      href: "https://react.dev/learn/rendering-lists",
    },
    {
      id: "visibility",
      label: "Browser APIs",
      title: "Give hidden tabs a break",
      paragraphs: [
        "A feed open behind a video call can spend an hour fetching headlines nobody sees. Listen for visibility changes, pause the timer while the tab is hidden and check the age of the last refresh when the reader returns.",
      ],
      summary: "Refresh a returning tab only when its last snapshot is stale.",
      link: "Explore the Page Visibility API",
      href: "https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API",
    },
    {
      id: "query",
      label: "Storage",
      title: "Make a tie predictable",
      paragraphs: [
        "Two stories can share a timestamp. Add a unique ID as the second sort key so that the database can always choose which story comes first.",
      ],
      example: {
        code: "SELECT id, title FROM stories\nORDER BY published_at DESC, id DESC\nLIMIT 10",
        caption: "Run this against the local SQLite database after seeding it.",
      },
      summary: "Use a unique second sort key when timestamps can tie.",
      link: "Read about ordering in SQLite",
      href: "https://www.sqlite.org/lang_select.html#orderby",
    },
    {
      id: "lab",
      label: "Developer tools",
      title: "Runtime Lab",
      paragraphs: [
        "Slow the network in your browser’s developer tools. Switch topics twice before the first response arrives. If the old topic takes over the screen, cancel its pending request or discard its result.",
      ],
      link: "Explore AbortController",
      href: "https://developer.mozilla.org/en-US/docs/Web/API/AbortController",
    },
    {
      id: "accessibility",
      label: "Accessibility",
      title: "Announce the count without moving focus",
      paragraphs: [
        "Try the feed with a keyboard. When a new story arrives, focus should stay on the link you selected. A polite status message can announce the update without taking over the keyboard.",
      ],
      link: "Read about the status role",
      href: "https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/status_role",
    },
  ],
  quiz: {
    question: "Three new stories arrive. One is already on screen. How many new items should the button announce?",
    answers: ["None", "One", "Two", "Three"],
    correct: 2,
    explanation: "Only two IDs are new to the reader.",
  },
};

export function launchVisible() {
  return (
    process.env.FRIDAY_MERGE_001 === "1" ||
    (process.env.NODE_ENV === "development" && process.env.FRIDAY_MERGE_001 !== "0")
  );
}
